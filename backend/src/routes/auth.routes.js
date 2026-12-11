import express from "express";
import {
  validateRegister,
  validateLogin,
} from "../validators/auth.validator.js";
import {
  registerUser,
  loginUser,
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/register", validateRegister, registerUser);
router.post("/login", validateLogin, loginUser);

export default router;