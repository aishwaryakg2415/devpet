import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../services/tokenService.js';

const BCRYPT_ROUNDS = 12;

function startSession(res, user) {
  setAuthCookie(res, signToken(user._id));
}

export async function register(req, res) {
  const { email, password, timezone } = req.body;

  if (await User.exists({ email })) {
    throw AppError.conflict('An account with that email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ email, passwordHash, timezone });

  startSession(res, user);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password, timezone } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same message for unknown email and wrong password, so accounts can't be enumerated.
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw AppError.unauthorized('Invalid email or password');

  // Follow the user if they log in from a new timezone (travel, new laptop).
  if (timezone && timezone !== user.timezone) {
    user.timezone = timezone;
    await user.save();
  }

  startSession(res, user);
  res.json({ user });
}

export function logout(req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user });
}
