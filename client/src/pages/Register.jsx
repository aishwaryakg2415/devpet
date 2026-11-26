import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Came from a protected link (e.g. a friend's /join/CODE invite)? Go back there after signing up.
  const redirectTo = location.state?.from;

  if (user) return <Navigate to={redirectTo || '/pet'} replace />;

  return (
    <AuthForm
      title="Create account"
      submitLabel="Sign up"
      passwordHint="At least 8 characters."
      onSubmit={async (form) => {
        await register(form);
        navigate(redirectTo || '/adopt', { replace: true });
      }}
      footer={
        <>
          Already have one?{' '}
          <Link to="/login" state={location.state} className="font-bold underline">
            Log in
          </Link>
        </>
      }
    />
  );
}
