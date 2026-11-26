import { useState } from 'react';
import { errorMessage, fieldErrors } from '../api/client.js';

/** Email + password form shared by the login and register pages. */
export default function AuthForm({ title, submitLabel, onSubmit, passwordHint, footer }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});
    setFormError('');
    try {
      await onSubmit(form);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="card mx-auto max-w-sm">
      <h1 className="mb-6 text-center text-sm">{title}</h1>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={form.email}
            onChange={update}
          />
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={passwordHint ? 'new-password' : 'current-password'}
            required
            className="input"
            value={form.password}
            onChange={update}
          />
          {errors.password ? (
            <p className="field-error">{errors.password}</p>
          ) : (
            passwordHint && <p className="mt-2 text-lg opacity-70">{passwordHint}</p>
          )}
        </div>
        {formError && !Object.keys(errors).length && (
          <p className="alert" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn-primary w-[calc(100%-8px)]" disabled={submitting}>
          {submitting ? 'One sec...' : submitLabel}
        </button>
      </form>
      <p className="mt-6 text-center text-lg">{footer}</p>
    </div>
  );
}
