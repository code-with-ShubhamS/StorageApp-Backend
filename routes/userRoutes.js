import express from "express";
import checkAuth, {
  authorizeAdmin,
  authorizeAdminOrManager,
} from "../middlewares/authMiddleware.js";
import {
  deleteUserByAdmin,
  getAllUser,
  getCurrentUser,
  login,
  logout,
  logoutAll,
  logoutUserByAdminOrManager,
  register,
  softDeleteAccount,
} from "../controllers/userController.js";

const router = express.Router();

router.post("/user/register", register);

router.post("/user/login", login);

router.get("/user/", checkAuth, getCurrentUser);

router.post("/user/logout", logout);
router.post("/user/logout-all", logoutAll);

router.delete("/user", checkAuth, softDeleteAccount);

router.get("/user/getAllUser", checkAuth, authorizeAdminOrManager, getAllUser);
router.get(
  "/user/:userId/logout",
  checkAuth,
  authorizeAdminOrManager,
  logoutUserByAdminOrManager
);
router.delete("/user/:userId", checkAuth, authorizeAdmin, deleteUserByAdmin);

export default router;
