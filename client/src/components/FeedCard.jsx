import { Link } from 'react-router-dom';
import { rewardText, topicLabel, untilMidnight } from '../utils/problem.js';

/** Call to action on the pet screen: today's DSA question, or what it earned. */
export default function FeedCard({ today }) {
  if (!today?.problem) return null;
  const { problem, result, goal, answered, theme } = today;
  const progress = goal > 1 ? ` (${answered}/${goal})` : '';

  if (result) {
    return (
      <section className="card space-y-2 bg-moss-soft" aria-label="Today's feeding">
        <p className="font-pixel text-[10px] uppercase">
          {goal > 1 ? `Daily goal done ✓ ${goal}/${goal}` : result.correct ? 'Fed today ✓' : 'Snack today ✓'}
        </p>
        {goal === 1 && <p className="text-lg leading-tight">{rewardText(result.reward)}</p>}
        <p className="text-lg opacity-70">Next question in {untilMidnight()}</p>
      </section>
    );
  }

  return (
    <section className="card space-y-3 bg-butter-soft" aria-label="Today's feeding">
      <p className="font-pixel text-[10px] uppercase">
        {answered ? `Daily DSA: ${answered}/${goal} done` : 'Daily DSA ready'}
      </p>
      <p className="text-xl leading-tight">
        A {topicLabel(problem.topic).toLowerCase()} question is waiting. Answer it to feed your pet.
      </p>
      {theme && <p className="text-lg opacity-70">This week: {theme.label}</p>}
      <Link to="/feed" className="btn-primary w-[calc(100%-8px)]">
        Feed{progress}
      </Link>
    </section>
  );
}
