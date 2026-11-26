import { useEffect, useState } from 'react';
import { errorMessage } from '../api/client.js';
import { preferencesApi, remindersApi } from '../api/endpoints.js';
import DailyGoalPicker from '../components/DailyGoalPicker.jsx';
import Loader from '../components/Loader.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/** Account settings: daily question goal and "your pet is hungry" email reminders. */
export default function Settings() {
  const { user, updateUser } = useAuth();
  const [enabled, setEnabled] = useState(null);
  const [goal, setGoal] = useState(user.dailyGoal ?? 1);
  const [goalSaved, setGoalSaved] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    remindersApi
      .settings()
      .then((s) => setEnabled(s.enabled))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const toggle = async () => {
    setSaving(true);
    setError('');
    try {
      setEnabled((await remindersApi.update(!enabled)).enabled);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changeGoal = async (dailyGoal) => {
    const previous = goal;
    setGoal(dailyGoal);
    setGoalSaved(false);
    setError('');
    try {
      const res = await preferencesApi.update({ dailyGoal });
      updateUser(res.user);
      setGoalSaved(true);
    } catch (err) {
      setGoal(previous);
      setError(errorMessage(err));
    }
  };

  if (enabled === null) return error ? <p className="alert">{error}</p> : <Loader />;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-sm sm:text-base">Settings</h1>

      <section className="card space-y-3" aria-label="Daily questions">
        <DailyGoalPicker value={goal} onChange={changeGoal} name="settings-daily-goal" settingsHint={false} />
        {goalSaved && (
          <p className="text-lg" role="status">
            Saved. Today&apos;s quiz now aims for {goal} question{goal === 1 ? '' : 's'}.
          </p>
        )}
      </section>

      <section className="card space-y-4" aria-labelledby="reminders-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reminders-heading" className="text-[10px] leading-relaxed sm:text-xs">
            Hungry-pet emails
          </h2>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="reminders-heading"
            onClick={toggle}
            disabled={saving}
            className={`btn px-3 py-2 ${enabled ? 'bg-moss' : 'bg-panel'}`}
          >
            {enabled ? 'On' : 'Off'}
          </button>
        </div>
        <p className="text-xl leading-tight">
          When your pet gets hungry, we email <strong>{user.email}</strong>: at most once a day, and only between 9am
          and 10pm your time.
        </p>
        <p className="text-lg opacity-70">Every email also has a one-click unsubscribe link.</p>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
