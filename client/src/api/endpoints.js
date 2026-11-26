import { api } from './client.js';

/** The browser's IANA timezone, so "today" on the server matches the user's midnight. */
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const authApi = {
  register: (data) => api.post('/auth/register', { ...data, timezone: timezone() }).then((r) => r.data.user),
  login: (data) => api.post('/auth/login', { ...data, timezone: timezone() }).then((r) => r.data.user),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then((r) => r.data.user),
};

export const petApi = {
  /** Resolves to `{ pet, lastPet }`; `pet` is null when there is no living pet. */
  mine: () => api.get('/pets/me').then((r) => r.data),
  adopt: (data) => api.post('/pets', data).then((r) => r.data.pet),
  /** Owner only. Resolves to `{ code, expiresAt }`. */
  invite: () => api.post('/pets/me/invite').then((r) => r.data),
  join: (code) => api.post('/pets/join', { code }).then((r) => r.data.pet),
  leave: () => api.post('/pets/me/leave'),
  removeKeeper: (userId) => api.delete(`/pets/me/keepers/${userId}`).then((r) => r.data.pet),
};

export const problemApi = {
  /**
   * Resolves to `{ dayKey, goal, answered, theme, problem, result, leetcode }`:
   * the next question (result null), or once the daily goal is met, the last one answered.
   */
  today: () => api.get('/problems/today').then((r) => r.data),
  /** Resolves to `{ dayKey, goal, answered, problem, result, leetcode, evolution, pet, user }`. */
  answer: (problemId, answerIndex) =>
    api.post('/problems/today/answer', { problemId, answerIndex }).then((r) => r.data),
  /** Honour-system bonus for solving the linked problem on LeetCode. Same shape as `answer`. */
  claimLeetcode: () => api.post('/problems/today/leetcode').then((r) => r.data),
};

export const preferencesApi = {
  /** Resolves to `{ dailyGoal }`. */
  get: () => api.get('/preferences').then((r) => r.data),
  /** Resolves to `{ dailyGoal, user }`. */
  update: (prefs) => api.patch('/preferences', prefs).then((r) => r.data),
};

export const githubApi = {
  /** Full-page navigation target: starts GitHub OAuth and comes back to /pet?github=<outcome>. */
  connectUrl: `${api.defaults.baseURL}/github/connect`,
  /** Resolves to `{ configured, linked, username, today }`. */
  status: () => api.get('/github/status').then((r) => r.data),
  /** Resolves to `{ today, pet, user }`; `today.reward` is null when nothing new was fed. */
  sync: () => api.post('/github/sync').then((r) => r.data),
  unlink: () => api.delete('/github/link'),
};

/** Public pages; no login needed. */
export const publicApi = {
  /** Resolves to `{ page, pages, total, pets }`. */
  graveyard: (page = 1) => api.get('/graveyard', { params: { page } }).then((r) => r.data),
  /** Resolves to `{ leaders }`. */
  leaderboard: () => api.get('/leaderboard').then((r) => r.data),
  /** Resolves to the latest live-feed events, newest first. */
  feed: () => api.get('/feed').then((r) => r.data.activities),
};

export const remindersApi = {
  /** Resolves to `{ enabled }`. */
  settings: () => api.get('/reminders/settings').then((r) => r.data),
  update: (enabled) => api.patch('/reminders/settings', { enabled }).then((r) => r.data),
};
