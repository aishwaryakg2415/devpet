const WEEK = 7;

/** Current and best daily-feeding streaks, with a 7-pip "this week" meter. */
export default function StreakPanel({ currentStreak, longestStreak }) {
  const pips = Math.min(currentStreak, WEEK);

  return (
    <section className="card space-y-4" aria-label="Streak">
      <div className="grid grid-cols-2 gap-4 text-center">
        <div>
          <p className="font-pixel text-xl">{currentStreak}</p>
          <p className="mt-2 text-lg">day streak</p>
        </div>
        <div>
          <p className="font-pixel text-xl">{longestStreak}</p>
          <p className="mt-2 text-lg">best streak</p>
        </div>
      </div>
      <div
        className="flex justify-center gap-2"
        role="img"
        aria-label={`${pips} of ${WEEK} days this week`}
      >
        {Array.from({ length: WEEK }, (_, i) => (
          <span key={i} className={`pixel-border-flat h-4 w-4 ${i < pips ? 'bg-butter' : 'bg-paper'}`} />
        ))}
      </div>
      <p className="text-center text-lg opacity-70">
        {currentStreak ? 'Feed every day to keep it going.' : 'Feed your pet today to start a streak.'}
      </p>
    </section>
  );
}
