const SEGMENTS = 10;

const FILLS = {
  rose: 'bg-rose',
  sky: 'bg-sky',
  moss: 'bg-moss',
};

/** Chunky segmented bar for a 0–100 pet stat. Blinks its label when critical. */
export default function StatBar({ label, value, color = 'moss', hint }) {
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  const filled = Math.ceil(pct / (100 / SEGMENTS));
  const critical = pct <= 20;

  return (
    <div>
      <div className="mb-2 flex justify-between font-pixel text-[10px] uppercase">
        <span className={critical ? 'animate-blink' : undefined}>{label}</span>
        <span>{pct}</span>
      </div>
      <div
        className="pixel-border-flat flex gap-1 bg-ink p-1"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={`h-4 flex-1 ${i < filled ? (critical ? 'bg-rose' : FILLS[color]) : 'bg-[#46445a]'}`}
          />
        ))}
      </div>
      {hint && <p className="mt-1 text-lg leading-tight opacity-75">{hint}</p>}
    </div>
  );
}
