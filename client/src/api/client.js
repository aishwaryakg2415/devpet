import axios from 'axios';

/** Shared Axios instance. `withCredentials` sends the httpOnly auth cookie. */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

/** Pulls a human-readable message out of an API error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error?.message || err?.message || fallback;
}

/** Field-level validation messages as `{ email: '...', password: '...' }`. */
export function fieldErrors(err) {
  const details = err?.response?.data?.error?.details ?? [];
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}
