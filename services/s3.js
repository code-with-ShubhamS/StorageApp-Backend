import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export const generateSignedUrl = async (fileName, fileType, expiresIn = 120) => {
  try {
    const command = new PutObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: fileName,
      ContentType: fileType,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn });
    return { url: signedUrl };
  } catch (err) {
    console.error("Error generating signed URL:", err);
    return { error: "Failed to create signed URL" };
  }
};

export const generateSignedGetUrl = async (key,download=false,filename, expiresIn = 120) => {
  try {
    const command = new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key,
      ResponseContentDisposition: `${download ? 'attachment' : 'inline'}; filename="${encodeURIComponent(filename)}"`,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn });

    return { url: signedUrl };
  } catch (err) {
    console.error("Error generating signed GET URL:", err);
    return { error: "Failed to generate URL" };
  }
};

export const getFileMetadata = async ({bucketName, key}) => {
  try {
    const command = new HeadObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key,
    });

    const response = await s3.send(command);
   
    return {
      contentType: response.ContentType,
      size: response.ContentLength,
      lastModified: response.LastModified,
      metadata: response.Metadata, // your custom metadata
    };
  } catch (err) {
    console.error("Error fetching metadata:", err);
    throw err;
  }
};

export const deleteFileFromS3 = async ({bucketName, key}) => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key, // "folder/myfile.png"
    });

    await s3.send(command);
    return { success: true, message: "File deleted successfully" };
  } catch (err) {
    console.error("Error deleting file:", err);
    return { success: false, error: err.message };
  }
};

export async function deleteMultipleFiles(keys = []) {
  if (!keys.length) {
    return {error: "No file keys provided "}
  }

  try {
    const command = new DeleteObjectsCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Delete: {
        Objects: keys.map((key) => ({ Key: key })), // must be array of { Key }
        Quiet: false, // if true, S3 won’t return info about deleted files
      },
    });

    const response = await s3.send(command);
    return response;
  } catch (err) {
    console.error("Error deleting files:", err);
    throw err;
  }
}