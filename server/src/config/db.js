import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

/**
 * Connects Mongoose. The special URI "memory" boots a throwaway in-memory
 * MongoDB (dev and tests only), so the project runs with zero setup.
 */
export async function connectDB(uri = env.MONGO_URI) {
  let target = uri;

  if (target === 'memory') {
    // Imported lazily: it's a dev dependency and never loaded in production.
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    target = memoryServer.getUri('devpet');
    if (!env.isTest) console.log(`[db] using in-memory MongoDB at ${target} (data resets on restart)`);
  }

  await mongoose.connect(target);
  if (!env.isTest) console.log(`[db] connected to ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
