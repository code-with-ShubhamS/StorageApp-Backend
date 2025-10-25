import express from "express";
import validateIdMiddleware from "../middlewares/validateIdMiddleware.js";
import {
  cancelFileUpload,
  completeUpload,
  deleteFile,
  getFile,
  initiateFileUpload,
  renameFile,
} from "../controllers/fileController.js";

import { checkFileSize } from "../middlewares/checkFileSIze.js";

const router = express.Router();
router.param("parentDirId", validateIdMiddleware);
router.param("id", validateIdMiddleware);

router.get("/:id", getFile);

router.patch("/:id", renameFile);

router.delete("/:id", deleteFile);

router.post(
  "/uploads/initiate",initiateFileUpload);
router.post(
  "/uploads/complete",completeUpload);

router.get("/cancel/:id",cancelFileUpload)
export default router;
