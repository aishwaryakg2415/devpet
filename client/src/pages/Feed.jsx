import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client.js';
import { problemApi } from '../api/endpoints.js';
import Loader from '../components/Loader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { evolutionText } from '../utils/forms.js';
import { OPTION_LETTERS, rewardText, topicLabel, untilMidnight } from '../utils/problem.js';

function optionStyle(index, { selected, result }) {
  if (result) {
    if (index === result.correctIndex) return 'bg-moss';
    if (index === result.answerIndex) return 'bg-rose';
    return 'bg-panel opacity-60';
  }
  return index === selected ? 'bg-butter' : 'bg-panel hover:bg-butter-soft';
}

function ResultPanel({ result }) {
  return (
    <section className={`card space-y-4 ${result.correct ? 'bg-moss-soft' : 'bg-rose-soft'}`} role="status">
      <h2 className="text-xs leading-relaxed sm:text-sm">{result.correct ? 'Correct! Yum!' : 'Not quite...'}</h2>
      <p className="text-xl leading-tight">{result.explanation}</p>
      <p className="font-pixel text-[10px] uppercase leading-relaxed">{rewardText(result.reward)}</p>
      {!result.correct && <p className="text-lg">Your pet still got a snack for showing up, and your streak counts.</p>}
    </section>
  );
}

/** Link to the real LeetCode problem, plus the honour-system "I solved it" bonus. */
function LeetcodeBonus({ leetcode, url, onClaim, claiming }) {
  return (
    <section className="card space-y-4 bg-plum-soft" aria-label="LeetCode bonus">
      <h2 className="text-[10px] leading-relaxed sm:text-xs">Now solve it for real</h2>
      <a href={url} target="_blank" rel="noreferrer" className="btn-ghost">
        Open on LeetCode ↗
      </a>
      {leetcode.claimed ? (
        <p className="font-pixel text-[10px] uppercase leading-relaxed">
          LeetCode bonus claimed ✓ {rewardText(leetcode.reward)}
        </p>
      ) : (
        <>
          <p className="text-lg leading-tight">
            Got it accepted on LeetCode? Claim a bonus meal ({rewardText(leetcode.reward)}). Honour system:
            your pet trusts you.
          </p>
          <button type="button" className="btn-primary" onClick={onClaim} disabled={claiming}>
            {claiming ? 'Feeding...' : 'I solved it on LeetCode'}
          </button>
        </>
      )}
    </section>
  );
}

/** Today's DSA question: pick an answer, lock it in, see the explanation. One attempt per day. */
export default function Feed() {
  const { updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [evolved, setEvolved] = useState('');

  useEffect(() => {
    problemApi
      .today()
      .then(setData)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  /** After a result, move on to the next of today's questions. */
  const nextQuestion = async () => {
    setError('');
    setSelected(null);
    setEvolved('');
    setData(null);
    try {
      setData(await problemApi.today());
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const submit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await problemApi.answer(data.problem.id, selected);
      setData(res);
      updateUser(res.user);
      if (res.evolution) setEvolved(evolutionText(res.pet.name, res.evolution));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const claimLeetcode = async () => {
    setClaiming(true);
    setError('');
    try {
      const res = await problemApi.claimLeetcode();
      setData(res);
      updateUser(res.user);
      if (res.evolution) setEvolved(evolutionText(res.pet.name, res.evolution));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setClaiming(false);
    }
  };

  if (!data) return error ? <p className="alert">{error}</p> : <Loader />;
  if (!data.problem) return <p className="alert">No questions available yet.</p>;

  const { problem, result, goal, answered, theme } = data;
  // The question on screen is number `answered + 1`, or the last answered once there's a result.
  const questionNumber = result ? answered : answered + 1;
  const moreToday = result && answered < goal;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xs sm:text-sm">Daily DSA</h1>
          <p className="mt-2 text-lg" aria-live="polite">
            Question {questionNumber} of {goal}
            {theme && <span className="opacity-70"> · This week: {theme.label}</span>}
          </p>
        </div>
        <Link to="/pet" className="btn-ghost px-3 py-2">
          ← Pet
        </Link>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap gap-2 font-pixel text-[8px] uppercase">
          <span className="pixel-border-flat bg-sky-soft px-2 py-1">{topicLabel(problem.topic)}</span>
          <span className="pixel-border-flat bg-butter-soft px-2 py-1">{problem.difficulty}</span>
          {problem.leetcodeUrl && <span className="pixel-border-flat bg-plum-soft px-2 py-1">LeetCode</span>}
        </div>
        <p className="text-2xl leading-tight">{problem.question}</p>
        {problem.code && (
          <pre className="pixel-border-flat overflow-x-auto bg-ink p-3 text-lg leading-snug text-paper">
            <code>{problem.code}</code>
          </pre>
        )}

        <fieldset disabled={Boolean(result) || submitting}>
          <legend className="sr-only">Choose an answer</legend>
          <div className="space-y-3">
            {problem.options.map((option, i) => (
              <label
                key={option}
                className={`pixel-border-flat flex cursor-pointer items-start gap-3 px-3 py-2 text-xl leading-tight transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-moss ${optionStyle(i, { selected, result })} ${result ? 'cursor-default' : ''}`}
              >
                <input
                  type="radio"
                  name="answer"
                  className="sr-only"
                  checked={selected === i}
                  onChange={() => setSelected(i)}
                />
                <span className="font-pixel text-[10px] leading-6">{OPTION_LETTERS[i]}</span>
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        {!result && (
          <button
            type="button"
            className="btn-primary w-[calc(100%-8px)]"
            disabled={selected === null || submitting}
            onClick={submit}
          >
            {submitting ? 'Checking...' : 'Lock in answer'}
          </button>
        )}
      </section>

      {result && (
        <>
          {evolved && (
            <p className="card animate-blink bg-butter text-center font-pixel text-[10px] uppercase leading-relaxed [animation-iteration-count:3]" role="status">
              ✨ {evolved} ✨
            </p>
          )}
          <ResultPanel result={result} />
          {data.leetcode && (
            <LeetcodeBonus leetcode={data.leetcode} url={problem.leetcodeUrl} onClaim={claimLeetcode} claiming={claiming} />
          )}
          {moreToday ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg opacity-70">
                {goal - answered} more to reach today&apos;s goal of {goal}.
              </p>
              <button type="button" className="btn-primary" onClick={nextQuestion}>
                Next question →
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg opacity-70">
                {goal > 1 ? `Daily goal done: ${goal} of ${goal}! ` : ''}Next question in {untilMidnight()}
              </p>
              <Link to="/pet" className="btn-primary">
                See your pet
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
