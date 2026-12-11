import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import env from "../config/env.js";

const register = async ({ name, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  // Check for existing email
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new AppError("Email already registered", 409, "DUPLICATE_EMAIL");
  }

  // Generate an ID before saving the user
  const user = new User({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: password,
    role: "user",
  });

  // Generate token before saving to avoid saving if signing fails
  const token = jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

  try {
    // Password hashing is handled by the pre-save hook
    await user.save();
  } catch (error) {
    // Handle concurrent duplicate registrations
    if (error.code === 11000) {
      throw new AppError(
        "Email already registered",
        409,
        "DUPLICATE_EMAIL"
      );
    }

    throw error;
  }

  // Return only safe user fields
  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export { register };