import 'dotenv/config';
import mongoose from 'mongoose';

import User from '../src/models/User.js';

// Validate environment variables before connecting.
function validateEnv() {
  const required = [
    'MONGODB_URI',
    'ADMIN_NAME',
    'ADMIN_EMAIL',
    'ADMIN_PASSWORD',
  ];

  for (const key of required) {
    if (!process.env[key]?.trim()) {
      throw new Error(`Missing environment variable: ${key}`);
    }
  }

  const name = process.env.ADMIN_NAME.trim();
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }

  if (password.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 8 characters long.'
    );
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error(
      'ADMIN_PASSWORD must not exceed 72 bytes.'
    );
  }

  return { name, email, password };
}

async function createAdmin() {
  try {
    const { name, email, password } = validateEnv();

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('MongoDB connected successfully.');

    // Ensure the unique email index is initialized.
    await User.init();

    const user = await User.findOne({ email })
      .select('+passwordHash');

    if (!user) {
      // The User model's pre-save hook hashes the password.
      await User.create({
        name,
        email,
        passwordHash: password,
        role: 'admin',
      });

      console.log('Admin account created successfully.');
      return;
    }

    user.name = name;
    user.role = 'admin';

    // Avoid rehashing an unchanged password.
    const passwordMatches = await user.comparePassword(password);

    if (!passwordMatches) {
      user.passwordHash = password;
    }

    if (!user.isModified()) {
      console.log('Admin account is already up to date.');
      return;
    }

    // The pre-save hook handles password hashing if modified.
    await user.save();

    console.log('Admin account updated successfully.');
  } catch (error) {
    if (
      error.message.startsWith('Missing environment variable:') ||
      error.message.startsWith('ADMIN_')
    ) {
      console.error(error.message);
    } else {
      console.error(`Admin creation failed (${error.name}).`);
    }

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();