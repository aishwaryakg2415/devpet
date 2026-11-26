import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client.js';
import { githubApi, petApi, problemApi } from '../api/endpoints.js';
import FeedCard from '../components/FeedCard.jsx';
import FriendsCard from '../components/FriendsCard.jsx';
import GithubCard from '../components/GithubCard.jsx';
import Loader from '../components/Loader.jsx';
import PetStage from '../components/PetStage.jsx';
import PetStats from '../components/PetStats.jsx';
import StreakPanel from '../components/StreakPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { petMood } from '../utils/petMood.js';
import { isNightTime } from '../utils/time.js';

// Stats are computed server-side on read, so a periodic refetch keeps the bars honest.
const REFRESH_MS = 60_000;

/** In dev, `?night=1` / `?night=0` forces day or night to preview the sleeping state. */
function useIsNight() {
  const [params] = useSearchParams();
  const forced = import.meta.env.DEV ? params.get('night') : null;
  return forced === null ? isNightTime() : forced === '1';
}

const GITHUB_OUTCOMES = {
  linked: { ok: true, text: 'GitHub connected! Push some code, then hit "Check commits".' },
  denied: { ok: false, text: 'GitHub connection cancelled.' },
  expired: { ok: false, text: 'That GitHub login expired. Please try connecting again.' },
  taken: { ok: false, text: 'That GitHub account is already linked to another DevPet account.' },
  not_configured: { ok: false, text: 'GitHub sign-in is not set up on this server yet.' },
  failed: { ok: false, text: "Couldn't connect to GitHub. Please try again." },
};

/** One-off banner after returning from GitHub (`/pet?github=<outcome>`); dismissing clears the URL. */
function GithubOutcome() {
  const [params, setParams] = useSearchParams();
  const outcome = GITHUB_OUTCOMES[params.get('github')];
  if (!outcome) return null;

  const dismiss = () => {
    params.delete('github');
    setParams(params, { replace: true });
  };
  return (
    <div className={`card flex items-start justify-between gap-3 ${outcome.ok ? 'bg-moss-soft' : 'bg-rose-soft'}`} role="status">
      <p className="text-xl leading-tight">{outcome.text}</p>
      <button type="button" className="btn-ghost px-2 py-1" onClick={dismiss} aria-label="Dismiss">
        X
      </button>
    </div>
  );
}

function NoPet({ lastPet }) {
  return (
    <div className="card mx-auto max-w-md space-y-5 text-center">
      {lastPet ? (
        <>
          <h1 className="text-sm leading-loose">Game over</h1>
          <p className="text-2xl">
            {lastPet.name} went too long without being fed. Every coder deserves a second chance.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-sm leading-loose">No pet yet</h1>
          <p className="text-2xl">Adopt one and keep it alive by coding every day.</p>
        </>
      )}
      <Link to="/adopt" className="btn-primary">
        {lastPet ? 'Continue?' : 'Adopt a pet'}
      </Link>
      <p className="text-lg">
        Got an invite?{' '}
        <Link to="/join" className="font-bold underline">
          Join a friend&apos;s pet
        </Link>
      </p>
    </div>
  );
}

export default function PetHome() {
  const { user } = useAuth();
  const night = useIsNight();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    Promise.all([petApi.mine(), problemApi.today(), githubApi.status()])
      .then(([pets, today, github]) => {
        setData({ ...pets, today, github });
        setError('');
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    // Coming back to the tab after a while should show fresh stats immediately.
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  if (error) return <p className="alert">{error}</p>;
  if (!data) return <Loader />;
  if (!data.pet) return <NoPet lastPet={data.lastPet} />;

  const { pet } = data;
  const mood = petMood(pet.condition, { night });

  return (
    <div className="space-y-6">
      <GithubOutcome />
      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <PetStage pet={pet} mood={mood} />
        <div className="space-y-6">
          <FeedCard today={data.today} />
          {data.github.configured && <GithubCard status={data.github} onFed={load} />}
          <PetStats pet={pet} />
          <FriendsCard sharing={pet.sharing} petName={pet.name} onChange={load} />
          <StreakPanel currentStreak={user.currentStreak} longestStreak={user.longestStreak} />
        </div>
      </div>
    </div>
  );
}
