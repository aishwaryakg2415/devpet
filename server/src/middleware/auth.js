import { User } from '../models/User.js';
import { AUTH_COOKIE, verifyToken } from '../services/tokenService.js';
import { AppError } from '../utils/AppError.js';

/** Loads the logged-in user from the auth cookie into `req.user`, or responds 401. */
export async function requireAuth(req, res, next) {
  const userId = verifyToken(req.cookies?.[AUTH_COOKIE]);
  if (!userId) throw AppError.unauthorized();

  const user = await User.findById(userId);
  if (!user) throw AppError.unauthorized();

  req.user = user;
  next();
}
