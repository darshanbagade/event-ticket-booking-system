import mongoose from "mongoose";
import env from "./env.js";

const connectDB = async (uri = env.MONGODB_URI) => {
  if (!uri) {
    throw new Error("MongoDB URI is missing");
  }

  await mongoose.connect(uri);
  console.log("MongoDB connected");
};

export default connectDB;