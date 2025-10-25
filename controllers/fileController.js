import Directory from "../models/directoryModel.js";
import File from "../models/fileModel.js";
import {
  decreaseDirectorySize,
  increaseDirectorySize,
} from "../utils/updateDirectorySize.js";
import {
  deleteFileFromS3,
  generateSignedGetUrl,
  generateSignedUrl,
  getFileMetadata,
} from "../services/s3.js";
import { generateCloudfrontGetUrl } from "../services/cloudFront.js";


export const getFile = async (req, res) => {
  try {
    const { id } = req.params;
    const fileData = await File.findOne({
      _id: id,
      userId: req.user._id,
    }).lean();
    // Check if file exists
    if (!fileData) {
      return res.status(404).json({ error: "File not found!" });
    }
    if (req.query.action === "download") {
      const { url, error } = await generateSignedGetUrl(
        `${fileData._id}.${fileData.extension}`,
        true,
        `${fileData.name}`
      );
      if (error) {
        return res.status(500).json({ error });
      }
      return res.redirect(url);
    }

     const  url = generateCloudfrontGetUrl(
      `${fileData._id}.${fileData.extension}`,
      false,
      `${fileData.name}`
    );
    // if (error) {
    //   return res.status(500).json({ error });
    // }
    return res.redirect(url);
    
    // const { url, error } = await generateSignedGetUrl(
    //   `${fileData._id}.${fileData.extension}`,
    //   false,
    //   `${fileData.name}`
    // );
    // if (error) {
    //   return res.status(500).json({ error });
    // }
    // return res.redirect(url);
  } catch (error) {
    console.error("Get file error:", error);
    return res.status(500).json({ error: "Server error" });
  }
};

export const renameFile = async (req, res, next) => {
  const { id } = req.params;
  const file = await File.findOne({
    _id: id,
    userId: req.user._id,
  });

  // Check if file exists
  if (!file) {
    return res.status(404).json({ error: "File not found!" });
  }

  try {
    file.name = req.body.newFilename;
    await file.save();
    return res.status(200).json({ message: "Renamed" });
  } catch (err) {
    console.log(err);
    err.status = 500;
    next(err);
  }
};

export const deleteFile = async (req, res, next) => {
  const { id } = req.params;
  const file = await File.findOne({
    _id: id,
    userId: req.user._id,
  }).select("extension parentDirId size");

  console.log(file, "file to delete");
  if (!file) {
    return res.status(404).json({ error: "File not found!" });
  }

  try {
    console.log(
      `${file._id.toString()}.${file.extension}`,
      "file key to delete"
    );
    const repsonse = await deleteFileFromS3({
      key: `${file._id.toString()}.${file.extension}`,
    });

    if (repsonse.success) {
      const result = await file.deleteOne();
      await decreaseDirectorySize(file.parentDirId, file.size);
      return res.status(200).json({ message: "File Deleted Successfully" });
    }
    return res
      .status(400)
      .json({ error: res?.error || "Could not delete file from S3" });
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: "Could not delete file from S35" });
  }
};

export const initiateFileUpload = async (req, res, next) => {
  try {
    console.log("initiate upload called");
    const { directoryId, fileType, filesize, filename: name } = req.body;
    const filename = name || "untitled";
    const parentDirId = directoryId || req.user.rootDirId;
    const userId = req.user._id;
    const parentDirData = await Directory.findOne({
      _id: parentDirId,
      userId: userId,
    });

    if (!parentDirData) {
      return res.status(404).json({ error: "Parent directory not found!" });
    }

    if (parentDirData.size + filesize > req.user.totalSpace) {
      return res.status(400).json({ error: "Storage limit exceeded" });
    }
    // Extract file extension
    const extension = filename.split(".").pop().toLowerCase();

    // 2️⃣ Create pending file document in DB
    const pendingFile = await File.create({
      name: filename,
      extension,
      userId,
      size: filesize,
      parentDirId: parentDirId,
    });

    // 3️⃣ Generate signed URL for S3 upload
    const signedResult = await generateSignedUrl(
      `${pendingFile._id}.${extension}`,
      fileType
    );

    if (signedResult.error) {
      // Optional: delete pendingFile if S3 signing fails
      await File.findByIdAndDelete(pendingFile._id);
      return res.status(500).json({ error: signedResult.error });
    }

    // 4️⃣ Return signed URL to frontend
    return res.status(200).json({
      url: signedResult.url,
      fileId: pendingFile._id, // frontend can use this to mark upload as complete later
    });
  } catch (err) {
    console.error("Initiate upload error:", err);
    return res.status(500).json({ error: "Server error" });
  }
};

export const completeUpload = async (req, res) => {
  const { fileId } = req.body;
  try {
    console.log("complete upload called");
    if (!fileId) return res.status(400).json({ error: "fileId required" });

    const file = await File.findById(fileId);
    if (!file) return res.status(404).json({ error: "File not found" });

    try {
      const { size } = await getFileMetadata({
        key: `${file._id}.${file.extension}`,
      });
      if (size !== file.size) {
        const res = await File.deleteOne({ _id: fileId });
        console.log(res, "delete result due to size mismatch");
        const deleteFi = await deleteFileFromS3({
          key: `${file._id}.${file.extension}`,
        });
        console.log(deleteFi, "s3 delete result due to size mismatch");
        return res
          .status(400)
          .json({ error: "File size mismatch. Upload failed." });
      }
    } catch (error) {
      console.log(error);
      return res.status(403).json({ error: "File doesn't Uploaded" });
    }

    file.isUploading = false;
    await file.save();

    await increaseDirectorySize(file.parentDirId, file.size);
    return res.json({ message: "Upload complete" });
  } catch (err) {
    console.error(err);
    const res = await File.deleteOne({ _id: fileId });
    return res.status(500).json({ error: "Server error" });
  }
};

export const cancelFileUpload = async (req, res) => {
  try {
    const fileId = req.params.id;

    if (!fileId) {
      return res.status(400).json({ message: "File ID is required" });
    }

    const file = await File.findOneAndDelete({
      _id: fileId,
      user: req.user.id, 
    });

    console.log(file)
    if (!file) {
      return res.status(404).json({ message: "File not found or not owned by user" });
    }
    return res.status(200).json({ message: "File upload canceled and deleted" });
  } catch (error) {
    console.error("Cancel upload error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

