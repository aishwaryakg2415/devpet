import { useEffect, useState } from 'react';
import Loader from '../components/Loader.jsx';
import PetSprite from '../components/PetSprite.jsx';
import { useLiveFeed } from '../hooks/useLiveFeed.js';
import { ACTIVITY_STYLE, activityText, timeAgo } from '../utils/activity.js';

/** Re-renders every 30s so "2m ago" labels stay current. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function Item({ activity, now }) {
  const style = ACTIVITY_STYLE[activity.type] ?? ACTIVITY_STYLE.fed;
  const { pet } = activity;
  return (
    <li className="pixel-border-flat flex items-center gap-3 bg-panel px-3 py-2">
      <div className={activity.type === 'died' ? 'opacity-80 grayscale' : undefined}>
        <PetSprite species={pet.species} stage={pet.stage} form={pet.form} size={48} label={pet.name} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xl leading-tight">{activityText(activity)}</p>
        <p className="text-base opacity-60">{timeAgo(activity.at, now)}</p>
      </div>
      <span className={`pixel-border-flat shrink-0 px-2 py-1 font-pixel text-[8px] uppercase ${style.badge}`}>
        {style.label}
      </span>
    </li>
  );
}

/** Public, real-time stream of adoptions, feedings, evolutions and deaths. */
export default function LiveFeed() {
  const { activities, connected, error } = useLiveFeed();
  const now = useNow();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-sm sm:text-base">Live</h1>
        <span className="flex items-center gap-2 font-pixel text-[10px] uppercase" role="status">
          <span className={`h-3 w-3 ${connected ? 'animate-blink bg-rose' : 'bg-[#9a98a8]'}`} aria-hidden />
          {connected ? 'Live' : 'Reconnecting...'}
        </span>
      </div>
      <p className="text-xl">Every pet being fed, hatched, evolved or lost, as it happens.</p>

      {error && <p className="alert">{error}</p>}
      {!activities && !error && <Loader />}
      {activities?.length === 0 && (
        <p className="card text-center text-xl">Quiet right now. Go feed your pet and you&apos;ll show up here!</p>
      )}
      {activities?.length > 0 && (
        <ol className="space-y-3" aria-live="polite">
          {activities.map((activity) => (
            <Item key={activity.id} activity={activity} now={now} />
          ))}
        </ol>
      )}
    </div>
  );
}
