import express from "express";
import { loginWithGoogle, resetPassword, sendOtp, sendOtpForResetPassword, verifyOtp } from "../controllers/authController.js";
const router = express.Router();

router.post("/send-otp", sendOtp);

router.post("/verify-otp", verifyOtp);

router.post("/google", loginWithGoogle);

router.post("/reset-password", resetPassword);
router.post("/reset", sendOtpForResetPassword);

export default router;
