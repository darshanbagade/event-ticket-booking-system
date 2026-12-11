import AppError from "../utils/AppError.js";

const validateRegister = (req, res, next) => {
  const { name, email, password } = req.body || {};

  // Validate name
  if (typeof name !== "string" || !name.trim()) {
    throw new AppError("Name is required", 400, "VALIDATION_ERROR");
  }

  // Validate email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (typeof email !== "string" || !emailRegex.test(email.trim())) {
    throw new AppError("Invalid email", 400, "VALIDATION_ERROR");
  }

  // Validate password
  if (typeof password !== "string" || password.length < 6) {
    throw new AppError(
      "Password must be at least 6 characters",
      400,
      "VALIDATION_ERROR"
    );
  }

  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};

  // Validate email
  if (typeof email !== "string" || !email.trim()) {
    throw new AppError("Email is required", 400, "VALIDATION_ERROR");
  }

  // Validate password
  if (typeof password !== "string" || !password.trim()) {
    throw new AppError("Password is required", 400, "VALIDATION_ERROR");
  }

  next();
};

export { validateRegister, validateLogin };