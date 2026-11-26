import { useEffect, useState } from 'react';
import { errorMessage } from '../api/client.js';
import { publicApi } from '../api/endpoints.js';
import Loader from '../components/Loader.jsx';
import PetSprite from '../components/PetSprite.jsx';
import { formInfo } from '../utils/forms.js';

const MEDALS = ['bg-butter', 'bg-[#cfd3dc]', 'bg-[#e6b98a]'];

function Row({ leader }) {
  const { pet } = leader;
  const form = formInfo(pet?.form);
  return (
    <li className={`pixel-border-flat flex items-center gap-3 px-3 py-2 ${MEDALS[leader.rank - 1] ?? 'bg-panel'}`}>
      <span className="w-8 shrink-0 text-center font-pixel text-xs">{leader.rank}</span>
      {pet ? (
        <PetSprite species={pet.species} stage={pet.stage} form={pet.form} size={48} label={pet.name} />
      ) : (
        <span className="h-12 w-12 shrink-0" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xl leading-tight">{leader.name}</p>
        <p className="truncate text-base leading-tight opacity-75">
          {pet ? `${pet.name} · ${form ? form.label : pet.stage}` : 'No living pet'}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-pixel text-sm">{leader.longestStreak}</p>
        <p className="text-base leading-tight">best · now {leader.currentStreak}</p>
      </div>
    </li>
  );
}

/** Public ranking of the longest daily-feeding streaks. */
export default function Leaderboard() {
  const [leaders, setLeaders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    publicApi
      .leaderboard()
      .then((d) => setLeaders(d.leaders))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-sm sm:text-base">Leaderboard</h1>
        <p className="text-xl">Longest daily coding streaks of all time.</p>
      </div>

      {error && <p className="alert">{error}</p>}
      {!leaders && !error && <Loader />}
      {leaders && leaders.length === 0 && (
        <p className="card text-center text-xl">No streaks yet. Feed your pet today and claim the top spot!</p>
      )}
      {leaders && leaders.length > 0 && (
        <ol className="space-y-3">
          {leaders.map((leader) => (
            <Row key={leader.rank} leader={leader} />
          ))}
        </ol>
      )}
      <p className="text-center text-base opacity-70">
        Players show as their GitHub @username if connected, otherwise as an anonymous coder-id.
      </p>
    </div>
  );
}
