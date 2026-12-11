import jwt from "jsonwebtoken";
import env from "../config/env.js";
import AppError from "../utils/AppError.js";

// 1. Check if the user is logged in (has a valid JWT token)
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Header must exist and look like: "Bearer <token>"
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
  }

  // Grab the token part after "Bearer "
  const token = authHeader.split(" ")[1];

  if (!token) {
    return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
  }

  try {
    // Verify signature and expiry using our secret key
    const decoded = jwt.verify(token, env.JWT_SECRET);

    // Save user info on req so the next middleware/controller can use it
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    next();
  } catch (error) {
    return next(new AppError("Invalid or expired token", 401, "UNAUTHORIZED"));
  }
};

// 2. Check if the logged-in user is an admin
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return next(new AppError("Admin access required", 403, "FORBIDDEN"));
  }

  next();
};

export { authenticate, requireAdmin };