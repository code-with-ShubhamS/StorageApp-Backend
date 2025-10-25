import redisClient from "../config/redis.js";
import User from "../models/userModel.js";

export default async function checkAuth(req, res, next) {
  const { sid } = req.signedCookies;

  if (!sid) {
    res.clearCookie("sid");
    return res.status(401).json({ error: "1 Not logged in!" });
  }

  const session = await redisClient.json.get(`session:${sid}`);
  
  
  if (!session) {
    res.clearCookie("sid");
    return res.status(401).json({ error: "2 Not logged in!" });
  }

  const user = await User.findOne({ _id: session.userId }).lean();
  if (!user) {
    return res.status(401).json({ error: "3 Not logged in!" });
  }
  if (user.deleted) {
    res.clearCookie("sid");
    return res.status(403).json({ error: "User account is deleted. Contact application admin" });
  }
  req.user = user;
  next();
}

export function authorizeAdminOrManager(req, res, next) {
  if (req.user.role === "admin" || req.user.role === "manager") {
    return next();
  } else {
    return res.status(403).json({ message: "Access denied" });
  }
}

export function authorizeAdmin(req, res, next) {
  if (req.user.role === "admin") {
    return next();
  } else {
    return res.status(403).json({ message: "Access denied" });
  }
}
