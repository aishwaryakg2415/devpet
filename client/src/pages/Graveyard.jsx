import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client.js';
import { publicApi } from '../api/endpoints.js';
import Loader from '../components/Loader.jsx';
import PetSprite from '../components/PetSprite.jsx';
import { formInfo } from '../utils/forms.js';
import { speciesInfo } from '../utils/species.js';

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function Grave({ pet }) {
  const form = formInfo(pet.form);
  return (
    <li className="card flex flex-col items-center gap-3 bg-[#d9d6c8] text-center">
      <p className="font-pixel text-[10px]">R.I.P.</p>
      {/* Faded and still: the pet's own sprite as a memorial. */}
      <div className="opacity-80 grayscale [&_.sprite]:![animation:none]">
        <PetSprite species={pet.species} stage={pet.stage} form={pet.form} size={88} label={`${pet.name}, at rest`} />
      </div>
      <h2 className="text-xs leading-relaxed">{pet.name}</h2>
      <p className="font-pixel text-[8px] uppercase leading-relaxed">
        {form ? form.label : speciesInfo(pet.species).label} · {pet.stage} · {pet.xp} XP
      </p>
      <p className="text-lg leading-tight">
        Lived {pet.daysLived} day{pet.daysLived === 1 ? '' : 's'} with {pet.owner}
        {pet.sharedWith > 0 && ` and ${pet.sharedWith} friend${pet.sharedWith === 1 ? '' : 's'}`}
      </p>
      <p className="text-base opacity-70">
        {dateFormat.format(new Date(pet.bornAt))} – {dateFormat.format(new Date(pet.diedAt))}
      </p>
    </li>
  );
}

/** Public memorial of every pet whose health ran out. */
export default function Graveyard() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    publicApi
      .graveyard(page)
      .then(setData)
      .catch((err) => setError(errorMessage(err)));
  }, [page]);

  const goTo = (p) => setParams(p === 1 ? {} : { page: String(p) });

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-sm sm:text-base">Graveyard</h1>
        <p className="text-xl">Pets whose coders stopped coding. Feed yours so it never ends up here.</p>
      </div>

      {error && <p className="alert">{error}</p>}
      {!data && !error && <Loader />}

      {data && data.pets.length === 0 && (
        <p className="card text-center text-xl">No graves yet. Every pet is still alive. Keep it that way!</p>
      )}

      {data && data.pets.length > 0 && (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.pets.map((pet) => (
              <Grave key={pet.id} pet={pet} />
            ))}
          </ul>
          {data.pages > 1 && (
            <nav className="flex items-center justify-center gap-4" aria-label="Graveyard pages">
              <button type="button" className="btn-ghost" disabled={page <= 1} onClick={() => goTo(page - 1)}>
                ← Newer
              </button>
              <span className="font-pixel text-[10px]">
                {page}/{data.pages}
              </span>
              <button type="button" className="btn-ghost" disabled={page >= data.pages} onClick={() => goTo(page + 1)}>
                Older →
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
