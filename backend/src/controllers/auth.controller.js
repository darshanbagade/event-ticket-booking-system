import { register, login } from "../services/auth.service.js";

const registerUser = async (req, res, next) => {
  try {
    const result = await register(req.body);

    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const result = await login(req.body);

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export { registerUser, loginUser };