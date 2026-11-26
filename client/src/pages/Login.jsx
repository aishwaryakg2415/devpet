import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/pet';

  if (user) return <Navigate to={redirectTo} replace />;

  return (
    <AuthForm
      title="Welcome back"
      submitLabel="Log in"
      onSubmit={async (form) => {
        await login(form);
        navigate(redirectTo, { replace: true });
      }}
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={location.state} className="font-bold underline">
            Create an account
          </Link>
        </>
      }
    />
  );
}
