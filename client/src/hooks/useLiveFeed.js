import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { errorMessage } from '../api/client.js';
import { publicApi } from '../api/endpoints.js';

const MAX_ITEMS = 50;
// In dev the socket goes through the Vite proxy (same origin); set VITE_SOCKET_URL when the API is elsewhere.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

/** Merges new events in, newest first, without duplicates (history and live can overlap). */
function merge(current, incoming) {
  const seen = new Set();
  return [...incoming, ...current]
    .filter((a) => !seen.has(a.id) && seen.add(a.id))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, MAX_ITEMS);
}

/**
 * Recent public activity, kept up to date over Socket.io.
 * Returns `{ activities, connected, error }`; `activities` is null until history has loaded.
 */
export function useLiveFeed() {
  const [activities, setActivities] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const socket = io(SOCKET_URL);
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('activity', (activity) => setActivities((current) => merge(current ?? [], [activity])));

    publicApi
      .feed()
      .then((history) => setActivities((current) => merge(current ?? [], history)))
      .catch((err) => setError(errorMessage(err)));

    return () => {
      socket.disconnect();
    };
  }, []);

  return { activities, connected, error };
}
