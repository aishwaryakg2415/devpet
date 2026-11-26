export const DAILY_GOAL_OPTIONS = [1, 2, 3, 4, 5];

const HINTS = {
  1: 'Quick daily habit',
  2: 'Steady practice',
  3: 'Serious practice',
  4: 'Interview prep',
  5: 'Grind mode',
};

/** Chooses how many daily DSA questions to answer (1-5), as a radio group of pixel buttons. */
export default function DailyGoalPicker({ value, onChange, disabled = false, name = 'daily-goal', settingsHint = true }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="label mb-3">Questions per day</legend>
      <div className="flex flex-wrap gap-3">
        {DAILY_GOAL_OPTIONS.map((goal) => {
          const selected = value === goal;
          return (
            <label
              key={goal}
              className={`pixel-border-flat flex h-12 w-12 cursor-pointer items-center justify-center font-pixel text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-moss ${
                selected ? 'bg-moss' : 'bg-panel hover:bg-butter-soft'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={goal}
                checked={selected}
                onChange={() => onChange(goal)}
                className="sr-only"
                aria-label={`${goal} question${goal === 1 ? '' : 's'} per day`}
              />
              {goal}
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-lg opacity-75">
        {HINTS[value]}. Each answer feeds your pet{settingsHint ? '; you can change this any time in Settings' : ''}.
      </p>
    </fieldset>
  );
}
