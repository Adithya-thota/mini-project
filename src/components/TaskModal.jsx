import { useEffect, useState } from 'react';
import { X } from './Icons';
import DatePicker from './DatePicker';
import { categories, localDateKey, priorities } from '../utils/tasks';
import { createTask, editTask } from '../services/taskService';
import { useAuth } from '../context/AuthContext';

const currentTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const makeInitialForm = () => ({ title: '', description: '', category: 'Assignments', priority: 'Medium', dueDate: '', dueTime: '', timezone: currentTimeZone(), plannedDate: localDateKey(), status: 'Pending' });
export default function TaskModal({ task, onClose, initialDueDate = '' }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => task ? { ...makeInitialForm(), ...task, timezone: task.timezone || currentTimeZone(), plannedDate: task.plannedDate || task.dueDate || localDateKey() } : { ...makeInitialForm(), dueDate: initialDueDate });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const handler = (event) => event.key === 'Escape' && onClose(); window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler); }, [onClose]);
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setError('');
    if (!form.title.trim()) return setError('Please enter a task title.');
    if (!form.dueDate) return setError('Please choose a due date.');
    const data = { ...form };
    if (task) delete data.status;
    setBusy(true);
    try { task ? await editTask(task.id, data) : await createTask(user.uid, data); onClose(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal-card"><div className="modal-heading"><div><span className="eyebrow">STAY ON TRACK</span><h2>{task ? 'Edit task' : 'Create a task'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
    <form onSubmit={submit} className="task-form"><label>Task title<input autoFocus name="title" value={form.title} onChange={update} placeholder="e.g. Complete calculus problem set" maxLength={100}/></label><label>Description <span className="muted">(optional)</span><textarea name="description" value={form.description} onChange={update} placeholder="Add a few helpful details…" rows="3" maxLength={500}/></label>
      <div className="form-grid"><label>Category<select name="category" value={form.category} onChange={update}>{categories.map((x)=><option key={x}>{x}</option>)}</select></label><label>Priority<select name="priority" value={form.priority} onChange={update}>{priorities.map((x)=><option key={x}>{x}</option>)}</select></label><label>Due date<DatePicker label="Due date" value={form.dueDate} onChange={(dueDate) => setForm((current) => ({ ...current, dueDate }))}/></label><label>Due time <span className="muted">(optional)</span><input type="time" name="dueTime" value={form.dueTime || ''} onChange={update} aria-label="Due time"/><small className="task-time-help">Uses {form.timezone}. Leave blank for a date-only deadline.</small></label><label>Plan for<DatePicker label="Planned date" value={form.plannedDate} clearable onChange={(plannedDate) => setForm((current) => ({ ...current, plannedDate }))}/></label></div>
      {error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button></div>
    </form></div></div>;
}
