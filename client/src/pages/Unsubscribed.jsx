import { Link, useSearchParams } from 'react-router-dom';

/** Landing page for the unsubscribe link in reminder emails (works without logging in). */
export default function Unsubscribed() {
  const [params] = useSearchParams();
  const invalid = params.get('error') === 'invalid';

  return (
    <div className="card mx-auto max-w-md space-y-4 text-center">
      <h1 className="text-sm leading-loose">{invalid ? 'Link not valid' : 'Unsubscribed'}</h1>
      <p className="text-xl leading-tight">
        {invalid
          ? "That unsubscribe link doesn't look right. You can turn reminders off in Settings instead."
          : "You won't get hungry-pet emails any more. Your pet will miss the nudge, so keep coding!"}
      </p>
      <p className="text-lg">
        Changed your mind? Turn reminders back on in{' '}
        <Link to="/settings" className="font-bold underline">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
