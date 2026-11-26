import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const navClass = ({ isActive }) =>
  `px-2 py-1 font-pixel text-[8px] uppercase sm:text-[10px] ${isActive ? 'pixel-border-flat bg-butter' : 'hover:underline'}`;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-4 border-ink bg-panel">
        <nav className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link to={user ? '/pet' : '/'} className="font-pixel text-xs sm:text-sm">
            DEV<span className="text-moss-dark">PET</span>
          </Link>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden max-w-[12rem] truncate sm:inline">{user.email}</span>
              <button type="button" onClick={handleLogout} className="btn-ghost px-3 py-2">
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="btn-ghost px-3 py-2">
                Log in
              </Link>
              <Link to="/register" className="btn-primary px-3 py-2">
                Sign up
              </Link>
            </div>
          )}
        </nav>
        <nav className="mx-auto flex max-w-4xl gap-3 px-4 pb-3" aria-label="Main">
          {user && (
            <NavLink to="/pet" className={navClass}>
              My pet
            </NavLink>
          )}
          <NavLink to="/live" className={navClass}>
            Live
          </NavLink>
          <NavLink to="/leaderboard" className={navClass}>
            Leaderboard
          </NavLink>
          <NavLink to="/graveyard" className={navClass}>
            Graveyard
          </NavLink>
          {user && (
            <NavLink to="/settings" className={navClass}>
              Settings
            </NavLink>
          )}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="py-4 text-center font-pixel text-[8px] uppercase opacity-60">
        Keep coding · Keep it alive
      </footer>
    </div>
  );
}
