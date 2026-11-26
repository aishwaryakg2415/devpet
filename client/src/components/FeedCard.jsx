import { Link } from 'react-router-dom';
import { rewardText, topicLabel, untilMidnight } from '../utils/problem.js';

/** Call to action on the pet screen: today's DSA question, or what it earned. */
export default function FeedCard({ today }) {
  if (!today?.problem) return null;
  const { problem, result } = today;

  if (result) {
    return (
      <section className="card space-y-2 bg-moss-soft" aria-label="Today's feeding">
        <p className="font-pixel text-[10px] uppercase">{result.correct ? 'Fed today ✓' : 'Snack today ✓'}</p>
        <p className="text-lg leading-tight">{rewardText(result.reward)}</p>
        <p className="text-lg opacity-70">Next question in {untilMidnight()}</p>
      </section>
    );
  }

  return (
    <section className="card space-y-3 bg-butter-soft" aria-label="Today's feeding">
      <p className="font-pixel text-[10px] uppercase">Daily DSA ready</p>
      <p className="text-xl leading-tight">
        A {topicLabel(problem.topic).toLowerCase()} question is waiting. Answer it to feed your pet.
      </p>
      <Link to="/feed" className="btn-primary w-[calc(100%-8px)]">
        Feed
      </Link>
    </section>
  );
}
