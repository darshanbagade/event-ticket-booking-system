import mongoose from "mongoose";
import env from "../../src/config/env.js";
import connectDB from "../../src/config/db.js";

// Prevent accidental deletion of non-test data
const ensureTestDB = () => {
  const dbName = mongoose.connection.name;

  if (!dbName || !dbName.endsWith("_test")) {
    throw new Error("Unsafe operation: Not a test database");
  }
};

const connectTestDB = async () => {
  if (!env.MONGODB_TEST_URI) {
    throw new Error("MONGODB_TEST_URI is missing");
  }

  await connectDB(env.MONGODB_TEST_URI);

  try {
    ensureTestDB();
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
};

const clearTestDB = async () => {
  ensureTestDB();

  const collections = mongoose.connection.collections;

  // Clear documents while preserving indexes
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
};

const disconnectTestDB = async () => {
  await mongoose.disconnect();
};

export { connectTestDB, clearTestDB, disconnectTestDB };