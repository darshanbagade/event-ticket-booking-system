import express from "express";
import { validateRegister } from "../validators/auth.validator.js";
import { registerUser } from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/register", validateRegister, registerUser);

export default router;