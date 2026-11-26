import { z } from 'zod';
import { recentActivity } from '../services/activityService.js';
import { graveyard, leaderboard } from '../services/publicService.js';

// Express 5's req.query is read-only, so query params are parsed here rather than in validate().
const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) });

/** GET /api/graveyard?page=1 — public. */
export async function getGraveyard(req, res) {
  const { page } = pageQuery.parse(req.query);
  res.json(await graveyard(page));
}

/** GET /api/leaderboard — public. */
export async function getLeaderboard(req, res) {
  res.json(await leaderboard());
}

/** GET /api/feed — public: the latest live-feed events, newest first (new ones arrive over Socket.io). */
export async function getFeed(req, res) {
  res.json({ activities: await recentActivity() });
}
