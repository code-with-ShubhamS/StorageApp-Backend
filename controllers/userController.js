import Directory from "../models/directoryModel.js";
import User from "../models/userModel.js";
import mongoose, { Types } from "mongoose";
import OTP from "../models/otpModel.js";
import redisClient from "../config/redis.js";
import {
  userLoginValidator,
  userRegisterValidator,
} from "../validators/userValidator.js";
import { cleanData } from "../services/cleanData_Dompurify.js";

export const register = async (req, res, next) => {
  const result = userRegisterValidator.safeParse(req.body); // prevent from no-sql injection
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }

  let { name, email, password, otp } = result.data;
  console.log(name, email, password, otp);

  name = cleanData(name); // Prevent XSS attacks
  email = cleanData(email);
  password = cleanData(password);

  const otpRecord = await OTP.findOne({ email, otp });
  const existingUser = await User.findOne({ email }).lean();

  if (existingUser) {
    if (existingUser.deleted) {
      // Check if the user account is soft deleted by admin
      return res
        .status(403)
        .json({ error: "User account is deleted. Contact application admin" });
    } else {
      return res.status(409).json({
        error: "This email already exists",
      });
    }
  }
  if (!otpRecord) {
    return res.status(400).json({ error: "Invalid or Expired OTP!" });
  }

  await otpRecord.deleteOne();

  const session = await mongoose.startSession();

  try {
    const rootDirId = new Types.ObjectId();
    const userId = new Types.ObjectId();

    session.startTransaction();

    await Directory.insertOne(
      {
        _id: rootDirId,
        name: `root-${email}`,
        parentDirId: null,
        userId,
      },
      { session }
    );

    await User.insertOne(
      {
        _id: userId,
        name,
        email,
        password,
        rootDirId,
      },
      { session }
    );

    session.commitTransaction();

    res.status(201).json({ message: "User Registered" });
  } catch (err) {
    session.abortTransaction();
    console.log(err);
    if (err.code === 121) {
      res
        .status(400)
        .json({ error: "Invalid input, please enter valid details" });
    } else if (err.code === 11000) {
      if (err.keyValue.email) {
        return res.status(409).json({
          error: "This email already exists",
          message:
            "A user with this email address already exists. Please try logging in or use a different email.",
        });
      }
    } else {
      next(err);
    }
  }
};

export const login = async (req, res, next) => {
  const result = userLoginValidator.safeParse(req.body);
  if (!result.success) {
    const firstError = result.error.errors[0].message;
    return res.status(400).json({
      success: false,
      error: firstError,
    });
  }
  const { email, password } = result.data;
  const user = await User.findOne({ email });

  if (!user) {
    return res.status(404).json({ error: "Invalid Credentials" });
  }
  if (user.deleted) {
    // soft delete check
    return res
      .status(403)
      .json({ error: "User account is deleted. Contact application admin" });
  }
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    return res.status(404).json({ error: "Invalid Credentials" });
  }

  const sessionId = crypto.randomUUID();
  await redisClient.json.set(`session:${sessionId}`, "$", {
    userId: user._id.toString(),
  });
  await redisClient.expire(`session:${sessionId}`, 60 * 60 * 24 * 7); // 7 days

  const allSessions = await redisClient.ft.search(
    "userIdIdX",
    `@userId:{${user._id.toString()}}`
  );
  if (allSessions.total >= 2) {
    const oldestSession = allSessions.documents[0];
    console.log(oldestSession);
    const a = await redisClient.json.del(oldestSession.id);
  }

  res.cookie("sid", sessionId, {
    httpOnly: true,
    signed: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 1000 * 60 * 24 * 7, // 7 days
  });
  res.json({ message: "logged in" });
};

export const getCurrentUser = async (req, res) => {
  if (req.user.deleted) {
    return res
      .status(403)
      .json({ error: "User account is deleted. Contact application admin" });
  }
  const usedSpace = await Directory.findById(req.user.rootDirId).select("size").lean();
  
  return res.status(200).json({
    name: req.user.name,
    email: req.user.email,
    picture: req.user.picture,
    role: req.user.role,
    totalSpace:req.user.totalSpace,
    usedSpace: usedSpace.size || 0,
    isGoogleUser: req.user.password ? false : true,
  });
};

export const logout = async (req, res) => {
  const { sid } = req.signedCookies;
  await redisClient.json.del(`session:${sid}`);
  res.clearCookie("sid");
  return res.status(204).end();
};

export const logoutAll = async (req, res) => {
  const { sid } = req.signedCookies;
  if (!sid) {
    return res.status(400).json({ message: "No session ID provided." });
  }
  try {
    const sessionData = await redisClient.json.get(`session:${sid}`);

    if (!sessionData) {
      return res.status(404).json({ message: "Session not found." });
    }
    const userId = sessionData.userId;
    // Find all sessions with same userId
    const result = await redisClient.ft.search(
      "userIdIdX",
      `@userId:{${userId}}`,
      { RETURN: ["__key"] }
    );

    const sessionsToDelete = result.documents.map((doc) => doc.id);

    // Delete all those sessions
    for (const sessionKey of sessionsToDelete) {
      await redisClient.json.del(sessionKey);
    }
    res.clearCookie("sid");
    res.status(204).end();
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Error logging out all sessions" });
  }
};

export const softDeleteAccount = async (req, res) => {
  try {
    let user = req.user;
    if (user.deleted) {
      return res.status(400).json({ error: "Account already deleted" });
    }
    const userId = user._id.toString();

    console.log(user, "users");
    const a = await User.findByIdAndUpdate(userId, {
      deleted: true, // Soft delete the user
    });

    console.log(a, "a");
    const result = await redisClient.ft.search(
      "userIdIdX",
      `@userId:{${userId}}`,
      { RETURN: ["__key"] }
    );
    console.log(result, "result");
    const sessionsToDelete = result.documents.map((doc) => doc.id);

    console.log(sessionsToDelete, "sessionsToDelete");
    // Delete all those sessions
    for (const sessionKey of sessionsToDelete) {
      await redisClient.json.del(sessionKey);
    }

    return res
      .status(200)
      .json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    console.error("Error logging out user:", error);
   return res.status(500).json({ message: "Error logging out user" });
  }
};
//  admin and manager routes
export const getAllUser = async (req, res) => {
  try {
    // all users and manager except admin
    const allUsers = await User.find({
      deleted: false,
      role: { $ne: "admin" },
    }).lean();
    const allSessionsUserId = [];
    const sessionKeys = await redisClient.keys("session:*");
    for (const key of sessionKeys) {
      const sessionData = await redisClient.json.get(key);
      allSessionsUserId.push(sessionData.userId);
    }

    const allSessionsUserIdSet = new Set(allSessionsUserId);

    const transformedUsers = allUsers.map(({ _id, name, email }) => ({
      id: _id,
      name,
      email,
      isLoggedIn: allSessionsUserIdSet.has(_id.toString()),
    }));
    return res.status(200).json(transformedUsers);
  } catch (error) {
    console.error("Error fetching login users:", error);
    res.status(500).json({ message: "Error fetching" });
  }
};

export const logoutUserByAdminOrManager = async (req, res) => {
  try {
    const { userId } = req.params;
    console.log(userId);
    const result = await redisClient.ft.search(
      "userIdIdX",
      `@userId:{${userId}}`,
      { RETURN: ["__key"] }
    );

    const sessionId = result?.documents[0]?.id || null;
    if (!sessionId) {
      return res.status(404).json({ message: "Session not found" });
    }
    // wrong logic here because we cant delete session using userId write now

    const deletedSession = await redisClient.json.del(sessionId);

    if (!deletedSession) {
      return res.status(404).json({ message: "Session not found" });
    }

    res.status(200).json({ message: "User logged out successfully" });
  } catch (error) {
    console.error("Error logging out user:", error);
    res.status(500).json({ message: "Error logging out user" });
  }
};

export const deleteUserByAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    if (req.user._id.toString() === userId) {
      return res
        .status(403)
        .json({ message: "You cannot delete your own account" });
    }
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const a = await User.findByIdAndUpdate(userId, {
      deleted: true, // Soft delete the user
    });

    const result = await redisClient.ft.search(
      "userIdIdX",
      `@userId:{${userId}}`,
      { RETURN: ["__key"] }
    );

    const sessionsToDelete = result.documents.map((doc) => doc.id);

    // Delete all those sessions
    for (const sessionKey of sessionsToDelete) {
      await redisClient.json.del(sessionKey);
    }

    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Error logging out user:", error);
    res.status(500).json({ message: "Error logging out user" });
  }
};
