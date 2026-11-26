import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { scheduleDailyMaintenance } from './jobs/dailyMaintenance.js';
import { scheduleReminders } from './jobs/reminders.js';
import { attachSocket } from './realtime/socket.js';
import { seedProblems } from './services/problemService.js';

async function main() {
  await connectDB();
  // Bring indexes in line with the schemas (e.g. replaces an old unique index after a
  // schema change) before taking traffic.
  await mongoose.syncIndexes();

  // Idempotent; also the only way the in-memory dev database gets its problems.
  const added = await seedProblems();
  if (added) console.log(`[seed] added ${added} problem(s)`);

  const job = scheduleDailyMaintenance();
  const reminderJob = scheduleReminders();

  const server = createApp().listen(env.PORT, () => {
    console.log(`[api] DevPet API listening on http://localhost:${env.PORT}`);
  });
  // Keep idle connections open longer than any proxy in front of us (Vite in dev, a load
  // balancer in prod; ~60s is typical). Node's 5s default lets a proxy reuse a socket the
  // server is just closing, which surfaces as an occasional 500 on the first request.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  const io = attachSocket(server);

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received, shutting down`);
    job.stop();
    reminderJob?.stop();
    io.close();
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[api] failed to start:', err);
  process.exit(1);
});
