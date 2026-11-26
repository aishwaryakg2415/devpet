import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db.js';

beforeAll(async () => {
  await connectDB('memory');
  // Build indexes (e.g. one living pet per owner) before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
});

afterEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await disconnectDB();
});
