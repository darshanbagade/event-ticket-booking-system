import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import env from "../config/env.js";

const normalizeEmail = (email) => email.trim().toLowerCase();

const generateToken = (user) =>
  jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

const buildAuthResponse = (user, token) => ({
  token,
  user: {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  },
});

const register = async ({ name, email, password }) => {
  const normalizedEmail = normalizeEmail(email);

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError("Email already registered", 409, "DUPLICATE_EMAIL");
  }

  const user = new User({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: password,
    role: "user",
  });

  // Sign token before saving so a JWT config failure does not leave an orphan user
  const token = generateToken(user);

  try {
    // Password hashing is handled by the User pre-save hook
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Email already registered", 409, "DUPLICATE_EMAIL");
    }

    throw error;
  }

  return buildAuthResponse(user, token);
};

const login = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);

  const user = await User.findOne({ email: normalizedEmail }).select(
    "+passwordHash"
  );

  // Return the same 401 error for unknown email and wrong password to prevent enumeration
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const token = generateToken(user);

  return buildAuthResponse(user, token);
};

export { register, login };