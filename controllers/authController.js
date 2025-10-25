import mongoose, { Types } from "mongoose";
import OTP from "../models/otpModel.js";
import User from "../models/userModel.js";
import Directory from "../models/directoryModel.js";
import { verifyIdToken } from "../services/googleAuthService.js";
import { sendOtpService } from "../services/sendOtpService.js";
import redisClient from "../config/redis.js";
import {
  resetPasswordValidator,
  sendOtpValidator,
  verifyOtpValidator,
} from "../validators/userValidator.js";

export const sendOtp = async (req, res, next) => {
  const result = sendOtpValidator.safeParse(req.body);
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }
  const { email } = result.data;

  const resData = await sendOtpService(email);
  res.status(201).json(resData);
};

export const verifyOtp = async (req, res, next) => {
  const result = verifyOtpValidator.safeParse(req.body);
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }
  const { email, otp } = result.data;
  const otpRecord = await OTP.findOne({ email, otp });

  if (!otpRecord) {
    return res.status(400).json({ error: "Invalid or Expired OTP!" });
  }

  return res.json({ message: "OTP Verified!" });
};

export const loginWithGoogle = async (req, res, next) => {
  const { idToken } = req.body;
  const userData = await verifyIdToken(idToken);
  const { name, email, picture, sub } = userData;
  const user = await User.findOne({ email }).select("-__v");
  if (user) {
    // Check if the user account is soft deleted by admin
    if (user.deleted) {
      return res
        .status(403)
        .json({ error: "User account is deleted. Contact application admin" });
    }

    const allSessions = await redisClient.ft.search(
      "userIdIdX",
      `@userId:{${user._id.toString()}}`
    );
    if (allSessions.total >= 2) {
      const oldestSession = allSessions.documents[0];
      await redisClient.json.del(oldestSession.id);
    }

    if (!user.picture.includes("googleusercontent.com")) {
      user.picture = picture;
      await user.save();
    }
    const sessionId = crypto.randomUUID();
    await redisClient.json.set(`session:${sessionId}`, "$", {
      userId: user._id,
    });
    await redisClient.expire(`session:${sessionId}`, 60 * 60 * 24 * 7); // 7 days

    res.cookie("sid", sessionId, {
      httpOnly: true,
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production",
      signed: true,
      maxAge: 60 * 1000 * 60 * 24 * 7,
    });

    return res.json({ message: "logged in" });
  }

  console.log("User does not exist");
  const mongooseSession = await mongoose.startSession();

  try {
    const rootDirId = new Types.ObjectId();
    const userId = new Types.ObjectId();

    mongooseSession.startTransaction();

    await Directory.insertOne(
      {
        _id: rootDirId,
        name: `root-${email}`,
        parentDirId: null,
        userId,
      },
      { mongooseSession }
    );

    await User.insertOne(
      {
        _id: userId,
        name,
        email,
        picture,
        rootDirId,
      },
      { mongooseSession }
    );

    const sessionId = crypto.randomUUID();
    await redisClient.json.set(`session:${sessionId}`, "$", {
      userId: userId.toString(),
    });
    await redisClient.expire(`session:${sessionId}`, 60 * 60 * 24 * 7); // 7 days

    res.cookie("sid", sessionId, {
      httpOnly: true,
      signed: true,
      maxAge: 60 * 1000 * 60 * 24 * 7,
    });

    mongooseSession.commitTransaction();
    res.status(201).json({ message: "account created and logged in" });
  } catch (err) {
    mongooseSession.abortTransaction();
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  const result = resetPasswordValidator.safeParse(req.body);
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }
  const { email, otp, newPassword } = result.data;
  try {
    const otpRecord = await OTP.findOne({ email, otp });
    if (!otpRecord) {
      return res.status(400).json({ error: "Invalid or Expired OTP!" });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: "User not found!" });
    }
    if (user.deleted) {
      return res
        .status(403)
        .json({ error: "User account is deleted. Contact application admin" });
    }
    user.password = newPassword; // Assuming password is hashed in User model
    await user.save();

    res
      .status(201)
      .json({ sucess: true, message: "password reset successfull" });
  } catch (err) {
    mongooseSession.abortTransaction();
    next(err);
  }
};

export const sendOtpForResetPassword = async (req, res, next) => {
  const result = sendOtpValidator.safeParse(req.body);
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }
  const { email } = result.data;
  const existingUser = await User.findOne({ email }).lean();
  if (!existingUser) {
    return res
      .status(404)
      .json({ error: "User not found! Please register your account" });
  }
  console.log(existingUser, "existingUser");
  if (existingUser.deleted) {
    return res.status(403).json({
      error: "User account is deleted. Contact application admin",
    });
  }
  if (!existingUser.password) {
    return res
      .status(400)
      .json({
        error:
          "User account does not have a password set. Please login with Google.",
      });
  }
  const resData = await sendOtpService(email);
  res.status(201).json(resData);
};
