import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { setBroadcaster } from '../services/activityService.js';

export const ACTIVITY_EVENT = 'activity';

/**
 * Attaches Socket.io to the HTTP server for the public live feed. It's
 * broadcast-only: clients just listen, and nothing they send is handled, so
 * there's no input to validate and no login needed (the feed is public anyway).
 */
export function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN },
    serveClient: false,
  });
  setBroadcaster((activity) => io.emit(ACTIVITY_EVENT, activity));
  return io;
}
