import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Adopt from './pages/Adopt.jsx';
import Feed from './pages/Feed.jsx';
import Graveyard from './pages/Graveyard.jsx';
import Join from './pages/Join.jsx';
import Landing from './pages/Landing.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import LiveFeed from './pages/LiveFeed.jsx';
import Login from './pages/Login.jsx';
import PetHome from './pages/PetHome.jsx';
import Register from './pages/Register.jsx';
import Settings from './pages/Settings.jsx';
import ShareCard from './pages/ShareCard.jsx';
import Unsubscribed from './pages/Unsubscribed.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="graveyard" element={<Graveyard />} />
        <Route path="live" element={<LiveFeed />} />
        <Route path="unsubscribed" element={<Unsubscribed />} />
        <Route element={<RequireAuth />}>
          <Route path="pet" element={<PetHome />} />
          <Route path="adopt" element={<Adopt />} />
          <Route path="feed" element={<Feed />} />
          <Route path="card" element={<ShareCard />} />
          <Route path="join" element={<Join />} />
          <Route path="join/:code" element={<Join />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
