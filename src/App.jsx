import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { firebaseReady } from './firebase/client';
import AppShell from './components/AppShell';
import { LandingPage, AuthPage, DashboardPage, TasksPage, CalendarPage, ProgressPage, ProfilePage } from './pages/Pages';
import HabitsPage from './pages/HabitsPage';
import BoardPage from './pages/BoardPage';

function Loading() { return <div className="auth-loading"><div className="loading-mark">✳</div><span>Getting your workspace ready…</span></div>; }
function Protected({ children }) {
  const { user, loading } = useAuth(); const location = useLocation();
  if (!firebaseReady) return <AuthPage mode="setup"/>;
  if (loading) return <Loading/>;
  return user ? children : <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}/>;
}
function PublicOnly({ children }) { const { user } = useAuth(); const location = useLocation(); return user ? <Navigate to={location.state?.from || '/dashboard'} replace/> : children; }
export default function App() {
  return <Routes>
    <Route path="/" element={<LandingPage/>}/>
    <Route path="/login" element={<PublicOnly><AuthPage mode="login"/></PublicOnly>}/>
    <Route path="/register" element={<PublicOnly><AuthPage mode="register"/></PublicOnly>}/>
    <Route element={<Protected><AppShell/></Protected>}>
      <Route path="/dashboard" element={<DashboardPage/>}/><Route path="/tasks" element={<TasksPage/>}/><Route path="/habits" element={<HabitsPage/>}/><Route path="/board" element={<BoardPage/>}/><Route path="/calendar" element={<CalendarPage/>}/><Route path="/progress" element={<ProgressPage/>}/><Route path="/profile" element={<ProfilePage/>}/>
    </Route><Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}
