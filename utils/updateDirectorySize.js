import Directory from "../models/directoryModel.js";


export async function increaseDirectorySize(parentDirId,  fileSize) {
  let currentDirId = parentDirId;
  while (currentDirId) {
    const dir = await Directory.findOne({ _id: currentDirId });
    if (!dir) break;


    dir.size += fileSize;
    await dir.save();

    currentDirId = dir.parentDirId;
  }
}
export async function decreaseDirectorySize(parentDirId, fileSize) {
  let currentDirId = parentDirId;
  while (currentDirId) {
    const dir = await Directory.findOne({ _id: currentDirId });
    if (!dir) break;


    dir.size -= fileSize;
    await dir.save();

    currentDirId = dir.parentDirId;
  }
}