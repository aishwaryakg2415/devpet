/**
 * Seeds the problem bank into the database named by MONGO_URI.
 *   npm run seed
 *
 * Idempotent: only questions that aren't there yet are inserted. The API also
 * runs this on startup, which is what fills the in-memory dev database (a
 * separate seed process can't reach that one).
 */
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { seedProblems } from '../src/services/problemService.js';

if (env.MONGO_URI === 'memory') {
  console.log('MONGO_URI=memory: the in-memory database lives inside the API process and is');
  console.log('seeded automatically when the server starts. Nothing to do here.');
  process.exit(0);
}

try {
  await connectDB();
  const added = await seedProblems();
  console.log(`[seed] added ${added} problem(s)`);
} catch (err) {
  console.error('[seed] failed:', err);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
