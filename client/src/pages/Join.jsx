import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../api/client.js';
import { petApi } from '../api/endpoints.js';

/** Join a friend's pet with an invite code (typed, or from a /join/CODE link). */
export default function Join() {
  const { code: codeFromLink = '' } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeFromLink);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setJoining(true);
    setError('');
    try {
      await petApi.join(code);
      navigate('/pet', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setJoining(false);
    }
  };

  return (
    <div className="card mx-auto max-w-md space-y-5">
      <h1 className="text-center text-sm leading-loose">Join a friend&apos;s pet</h1>
      <p className="text-xl leading-tight">
        Look after a pet together: every keeper&apos;s daily coding feeds it, and if it&apos;s neglected, it&apos;s
        gone for everyone.
      </p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="invite-code" className="label">
            Invite code
          </label>
          <input
            id="invite-code"
            className="input font-pixel uppercase tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ABCD-2345"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </div>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-[calc(100%-8px)]" disabled={joining || code.trim().length < 8}>
          {joining ? 'Joining...' : 'Join'}
        </button>
      </form>
      <p className="text-center text-lg">
        Rather raise your own?{' '}
        <Link to="/adopt" className="font-bold underline">
          Adopt a pet
        </Link>
      </p>
    </div>
  );
}
