import { useState } from 'react';
import { errorMessage } from '../api/client.js';
import { petApi } from '../api/endpoints.js';

const expiryFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** Formats "ABCD2345" as "ABCD-2345" so it's easier to read out. */
const prettyCode = (code) => code.replace(/(.{4})(?=.)/g, '$1-');

function InvitePanel({ invite }) {
  const link = `${window.location.origin}/join/${invite.code}`;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false); // clipboard blocked: the link is still visible to copy by hand
    }
  };

  return (
    <div className="pixel-border-flat space-y-2 bg-butter-soft p-3">
      <p className="text-lg">Send this to a friend:</p>
      <p className="select-all font-pixel text-base tracking-widest">{prettyCode(invite.code)}</p>
      <p className="break-all text-base opacity-75">{link}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-ghost px-3 py-2" onClick={copy}>
          {copied ? 'Copied!' : 'Copy link'}
        </button>
        <span className="text-base opacity-70">Expires {expiryFormat.format(new Date(invite.expiresAt))}</span>
      </div>
    </div>
  );
}

/**
 * Who looks after this pet. Owners can invite friends (by code or link) and
 * remove keepers; keepers can leave. Everyone's daily coding feeds the pet.
 */
export default function FriendsCard({ sharing, petName, onChange }) {
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isOwner = sharing.role === 'owner';
  const keepers = sharing.members.length - 1;
  const full = keepers >= sharing.maxKeepers;

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const createInvite = () => run(async () => setInvite(await petApi.invite()));
  const remove = (member) =>
    run(async () => {
      if (!window.confirm(`Remove ${member.name} from ${petName}?`)) return;
      await petApi.removeKeeper(member.id);
      onChange();
    });
  const leave = () =>
    run(async () => {
      if (!window.confirm(`Stop looking after ${petName}? You can adopt your own pet afterwards.`)) return;
      await petApi.leave();
      onChange();
    });

  return (
    <section className="card space-y-3" aria-label="Friends">
      <div className="flex items-center justify-between gap-2">
        <p className="font-pixel text-[10px] uppercase">Friends</p>
        <p className="text-lg">
          {keepers}/{sharing.maxKeepers} friends
        </p>
      </div>

      <ul className="space-y-2">
        {sharing.members.map((member) => (
          <li key={member.id} className="flex items-center justify-between gap-2">
            <span className="truncate text-xl">
              {member.name}
              {member.you && <span className="opacity-60"> (you)</span>}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className={`pixel-border-flat px-2 py-1 font-pixel text-[8px] uppercase ${member.role === 'owner' ? 'bg-butter' : 'bg-plum-soft'}`}>
                {member.role}
              </span>
              {isOwner && member.role === 'keeper' && (
                <button type="button" className="btn-ghost px-2 py-1" onClick={() => remove(member)} disabled={busy} aria-label={`Remove ${member.name}`}>
                  X
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <p className="text-lg leading-tight opacity-80">
        {keepers ? `Everyone's daily coding feeds ${petName}.` : `Invite friends: their daily coding feeds ${petName} too.`}
      </p>

      {invite && <InvitePanel invite={invite} />}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {isOwner && !invite && !full && (
        <button type="button" className="btn-primary" onClick={createInvite} disabled={busy}>
          Invite a friend
        </button>
      )}
      {!isOwner && (
        <button type="button" className="btn-ghost" onClick={leave} disabled={busy}>
          Leave {petName}
        </button>
      )}
    </section>
  );
}
