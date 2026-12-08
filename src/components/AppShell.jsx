import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, Columns3, GraduationCap, LayoutDashboard, ListTodo, LogOut, Menu, Search, Target, UserRound, CheckCircle2 } from './Icons';
import { useAuth } from '../context/AuthContext';
import { logoutUser } from '../services/authService';
import { useState } from 'react';
import DeadlineNotifications from './DeadlineNotifications';
import ThemeToggle from './ThemeToggle';
import PushRegistrationSync from './PushRegistrationSync';
import PushForegroundListener from './PushForegroundListener';

const links = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'My Tasks', to: '/tasks', icon: ListTodo },
  { label: 'Habits', to: '/habits', icon: CheckCircle2 },
  { label: 'Kanban Board', to: '/board', icon: Columns3 },
  { label: 'Calendar', to: '/calendar', icon: CalendarDays },
  { label: 'Progress', to: '/progress', icon: Target },
  { label: 'Profile', to: '/profile', icon: UserRound },
];
const pageInfo = {
  '/dashboard': ['Dashboard', 'Your study tasks, progress and upcoming deadlines at a glance.'],
  '/tasks': ['My Tasks', 'Everything on your list, ready to sort and prioritize.'],
  '/habits': ['Habits', 'Small routines, steady progress, and wins worth celebrating.'],
  '/board': ['Kanban Board', 'Move work forward one clear step at a time.'],
  '/calendar': ['Calendar', 'A clear view of the deadlines ahead.'],
  '/progress': ['Progress', 'See what you have finished and what is next.'],
  '/profile': ['Profile', 'Manage your student workspace.'],
};

export default function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  async function logout() { try { await logoutUser(); navigate('/login'); } catch (error) { window.alert(error.message); } }
  const [pageTitle, pageSubtitle] = pageInfo[location.pathname] || pageInfo['/dashboard'];
  function searchTasks(event) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/tasks?search=${encodeURIComponent(value)}` : '/tasks');
  }
  const initial = (user?.displayName || user?.email || 'S')[0].toUpperCase();
  return <div className="app-shell"><PushRegistrationSync/><PushForegroundListener/><aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
    <NavLink to="/dashboard" className="brand sidebar-brand" onClick={() => setOpen(false)}><span className="brand-mark"><GraduationCap size={20}/></span><span>TaskMate</span></NavLink>
    <span className="sidebar-subtitle">Student Productivity</span>
    <nav className="side-nav" aria-label="Main navigation">{links.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
    <div className="sidebar-spacer"/>
    <div className="sidebar-theme"><ThemeToggle/></div>
    <button className="side-link logout-link" onClick={logout}><LogOut size={18}/><span>Logout</span></button>
  </aside>
  <button className={`mobile-scrim ${open ? 'visible' : ''}`} aria-label="Close navigation" onClick={() => setOpen(false)}/>
  <main className="main-area"><header className="topbar">
    <button className="mobile-menu" onClick={() => setOpen(true)} aria-label="Open menu"><Menu/></button>
    <div className="topbar-heading"><h1>{pageTitle}</h1><p>{pageSubtitle}</p></div>
    <div className="topbar-right"><form className="header-search" onSubmit={searchTasks}><Search size={17}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tasks…" aria-label="Search tasks"/></form>
      <DeadlineNotifications/>
      <details className="user-menu"><summary><span className="topbar-avatar">{initial}</span><span className="user-menu-name">Hi, <b>{user?.displayName?.split(' ')[0] || 'Student'}</b></span><ChevronDown size={15}/></summary><div className="user-menu-popover"><NavLink to="/profile" onClick={() => setOpen(false)}><UserRound size={15}/> Profile</NavLink><button onClick={logout}><LogOut size={15}/> Logout</button></div></details>
    </div>
  </header><div className="page-content"><Outlet/></div><footer className="app-footer"><span>Made for your next big thing <span className="heart">✳</span></span><span>© {new Date().getFullYear()} TaskMate</span></footer></main></div>;
}
