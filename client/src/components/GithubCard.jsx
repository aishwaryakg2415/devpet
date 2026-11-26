import { useState } from 'react';
import { errorMessage } from '../api/client.js';
import { githubApi } from '../api/endpoints.js';
import { useAuth } from '../context/AuthContext.jsx';
import { evolutionText } from '../utils/forms.js';
import { rewardText } from '../utils/problem.js';

function syncMessage(today) {
  if (today.reward) {
    const n = today.reward.xp / today.perCommit.xp;
    return `${n} commit${n === 1 ? '' : 's'} fed! ${rewardText(today.reward)}`;
  }
  if (today.newCommits) return `${today.newCommits} new commit(s) logged. Daily food cap reached, so no extra meal.`;
  return 'No new commits today yet. Push some code and check again!';
}

/**
 * Connect GitHub, then "Check commits" to feed the pet for today's pushes (capped per day).
 * `onFed` asks the page to reload, which brings back fresh `status` and pet stats.
 */
export default function GithubCard({ status, onFed }) {
  const { updateUser } = useAuth();
  const { today } = status;
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await githubApi.sync();
      setMessage([syncMessage(res.today), evolutionText(res.pet.name, res.evolution)].filter(Boolean).join(' '));
      updateUser(res.user);
      onFed();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      await githubApi.unlink();
      onFed();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (!status.linked) {
    return (
      <section className="card space-y-3" aria-label="GitHub">
        <p className="font-pixel text-[10px] uppercase">GitHub</p>
        <p className="text-xl leading-tight">
          Connect GitHub and every commit you push feeds your pet (up to {today.cap} a day).
        </p>
        <a href={githubApi.connectUrl} className="btn-ghost w-[calc(100%-8px)]">
          Connect GitHub
        </a>
        <p className="text-base opacity-70">
          Read-only access to public data. Nothing is posted. Your @username will appear on the public leaderboard.
        </p>
      </section>
    );
  }

  return (
    <section className="card space-y-3" aria-label="GitHub">
      <div className="flex items-center justify-between gap-2">
        <p className="font-pixel text-[10px] uppercase">GitHub</p>
        <p className="truncate text-lg">@{status.username}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex gap-1" role="img" aria-label={`${today.counted} of ${today.cap} commits fed today`}>
          {Array.from({ length: today.cap }, (_, i) => (
            <span key={i} className={`pixel-border-flat h-4 w-4 ${i < today.counted ? 'bg-moss' : 'bg-paper'}`} />
          ))}
        </div>
        <p className="text-lg">
          {today.counted}/{today.cap} commits fed today
        </p>
      </div>
      {message && (
        <p className="text-lg leading-tight" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={check} disabled={busy}>
          {busy ? 'Checking...' : 'Check commits'}
        </button>
        <button type="button" className="btn-ghost" onClick={disconnect} disabled={busy}>
          Disconnect
        </button>
      </div>
    </section>
  );
}
