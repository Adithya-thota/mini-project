import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Clock3, Flame } from './Icons';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../context/TaskContext';
import { formatDate, getDeadlineReminders } from '../utils/tasks';
import { formatDeadline } from '../utils/deadlines';

const storageKey = (uid) => `taskmate-notifications:${uid}`;
function readSeen(uid) {
  try { return JSON.parse(localStorage.getItem(storageKey(uid)) || '[]'); } catch { return []; }
}
export default function DeadlineNotifications() {
  const { user } = useAuth();
  const { tasks } = useTasks();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => user?.uid ? readSeen(user.uid) : []);
  const root = useRef(null);
  const reminders = useMemo(() => getDeadlineReminders(tasks), [tasks]);
  const unread = reminders.filter((item) => !seen.includes(item.id)).length;
  useEffect(() => { setSeen(readSeen(user?.uid || 'guest')); }, [user?.uid]);
  useEffect(() => {
    const onPointer = (event) => { if (root.current && !root.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, []);
  function toggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && user?.uid) {
      const nextSeen = reminders.map((item) => item.id);
      setSeen(nextSeen);
      try { localStorage.setItem(storageKey(user.uid), JSON.stringify(nextSeen)); } catch { /* Local storage can be unavailable in private browsing. */ }
    }
  }
  function openCalendar() { setOpen(false); navigate('/calendar'); }
  return <div className="notification-root" ref={root}>
    <button className="icon-button notification-trigger" onClick={toggle} aria-label={unread ? `Deadlines, ${unread} unread` : 'Deadlines'} aria-expanded={open} aria-haspopup="dialog"><Bell size={18}/>{unread > 0 && <span className="notification-dot"/>}</button>
    {open && <section className="notification-popover" role="dialog" aria-label="Deadline reminders"><div className="notification-head"><div><strong>Deadline reminders</strong><small>{reminders.length ? `${reminders.length} upcoming item${reminders.length === 1 ? '' : 's'}` : 'All clear for now'}</small></div><button className="text-link" onClick={openCalendar}>Calendar</button></div>
      {reminders.length ? <div className="notification-list">{reminders.map((item) => <button className="notification-item" key={item.id} onClick={openCalendar}><span className={`notification-icon notification-${item.type}`}>{item.type === 'overdue' ? <Flame size={16}/> : item.type === 'today' ? <Clock3 size={16}/> : <CalendarDays size={16}/>}</span><span className="notification-copy"><b>{item.title}</b><small>{item.type === 'overdue' ? 'Overdue' : item.type === 'today' ? 'Due today' : item.type === 'tomorrow' ? 'Due tomorrow' : `Due ${formatDeadline(item, formatDate)}`}{item.category ? ` · ${item.category}` : ''}</small></span><span className={`tag priority-${(item.priority || 'medium').toLowerCase()}`}>{item.priority || 'Medium'}</span></button>)}</div> : <div className="notification-empty"><CalendarDays size={21}/><p>No deadlines due in the next 7 days.</p></div>}
    </section>}
  </div>;
}
