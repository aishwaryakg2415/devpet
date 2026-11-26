import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client.js';
import { petApi } from '../api/endpoints.js';
import Loader from '../components/Loader.jsx';
import PetCard, { CARD_HEIGHT, CARD_WIDTH } from '../components/PetCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { cardFileName, downloadDataUrl, renderCardPng, shareableFile } from '../utils/cardImage.js';

/** Scale factor that fits the full-size card into its container's width. */
function useFitScale(ref) {
  const [scale, setScale] = useState(0.3);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / CARD_WIDTH)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return scale;
}

/** Preview of the "My pet" card with download and (where supported) native share. */
export default function ShareCard() {
  const { user } = useAuth();
  const [pet, setPet] = useState(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const frameRef = useRef(null);
  const cardRef = useRef(null);
  const scale = useFitScale(frameRef);

  useEffect(() => {
    petApi
      .mine()
      .then(({ pet: living }) => setPet(living))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const withImage = async (label, action) => {
    setBusy(label);
    setError('');
    try {
      const dataUrl = await renderCardPng(cardRef.current);
      await action(dataUrl, cardFileName(pet.name));
    } catch (err) {
      // Closing the share sheet rejects with AbortError: not a failure.
      if (err?.name !== 'AbortError') setError(errorMessage(err, "Couldn't create the image. Please try again."));
    } finally {
      setBusy('');
    }
  };

  const download = () => withImage('download', async (dataUrl, name) => downloadDataUrl(dataUrl, name));

  const share = () =>
    withImage('share', async (dataUrl, name) => {
      const file = await shareableFile(dataUrl, name);
      if (!file) return downloadDataUrl(dataUrl, name); // no file sharing here: save it instead
      return navigator.share({ files: [file], title: `${pet.name} on DevPet`, text: `Meet ${pet.name}, kept alive by my coding streak!` });
    });

  if (error && pet === undefined) return <p className="alert">{error}</p>;
  if (pet === undefined) return <Loader />;
  if (pet === null) {
    return (
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <p className="text-xl">You need a living pet to make a card.</p>
        <Link to="/adopt" className="btn-primary">
          Adopt a pet
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xs sm:text-sm">Share card</h1>
        <Link to="/pet" className="btn-ghost px-3 py-2">
          ← Pet
        </Link>
      </div>

      <div ref={frameRef} className="w-full">
        <div
          className="mx-auto overflow-hidden"
          style={{ width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale }}
          aria-label={`Preview of ${pet.name}'s card`}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <PetCard ref={cardRef} pet={pet} user={user} />
          </div>
        </div>
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-center gap-4">
        <button type="button" className="btn-primary" onClick={download} disabled={Boolean(busy)}>
          {busy === 'download' ? 'Drawing...' : 'Download PNG'}
        </button>
        {'share' in navigator && (
          <button type="button" className="btn-ghost" onClick={share} disabled={Boolean(busy)}>
            {busy === 'share' ? 'Drawing...' : 'Share'}
          </button>
        )}
      </div>
      <p className="text-center text-lg opacity-70">1000×1500 PNG. Your email is never on the card.</p>
    </div>
  );
}
