import Directory from "../models/directoryModel.js";

export  function checkFileSize(limitInBytes) {
  return async (req, res, next) => {
    
    const fileSize = req.headers["filesize"];
    let contentLength = req.headers["content-length"];

    if (!fileSize || !contentLength) {
      return res.status(400).json({ error: "Missing file size headers." });
    }
    contentLength = parseInt(contentLength);
    const size = parseInt(fileSize);

    if(contentLength !== size) {
      return res.status(400).json({ error: "File size mismatch!" });
    }
    if (isNaN(size)) {
      return res.status(400).json({ error: "Invalid file size header." });
    }

    if (size > limitInBytes) {
      return res.status(413).json({ error: "File size exceeds 100MB limit." });
    }

    const dirData =  await Directory.findById(req.user.rootDirId).select("size").lean();
    if (!dirData) {
      return res.status(404).json({ error: "Directory not found." });
    }
    const totalSpaceOfUser = req.user.totalSpace;
    const usedSpace = dirData.size + size;

    if(usedSpace > totalSpaceOfUser) {
      return res.status(413).json({ error: "Total space exceeded." });
    }
    req.fileSize = size; // Store the file size in the request object
    
    next(); // All good
  };
}
