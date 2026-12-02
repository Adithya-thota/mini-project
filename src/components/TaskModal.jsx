import { useEffect, useState } from 'react';
import { X } from './Icons';
import { categories, localDateKey, priorities, statuses } from '../utils/tasks';
import { createTask, editTask } from '../services/taskService';
import { useAuth } from '../context/AuthContext';

const makeInitialForm = () => ({ title: '', description: '', category: 'Assignments', priority: 'Medium', dueDate: '', plannedDate: localDateKey(), status: 'Pending' });
export default function TaskModal({ task, onClose }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => task ? { ...makeInitialForm(), ...task, plannedDate: task.plannedDate || task.dueDate || localDateKey() } : makeInitialForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const handler = (event) => event.key === 'Escape' && onClose(); window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler); }, [onClose]);
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setError('');
    if (!form.title.trim()) return setError('Please enter a task title.');
    if (!form.dueDate) return setError('Please choose a due date.');
    setBusy(true);
    try { task ? await editTask(task.id, form) : await createTask(user.uid, form); onClose(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal-card"><div className="modal-heading"><div><span className="eyebrow">STAY ON TRACK</span><h2>{task ? 'Edit task' : 'Create a task'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
    <form onSubmit={submit} className="task-form"><label>Task title<input autoFocus name="title" value={form.title} onChange={update} placeholder="e.g. Complete calculus problem set" maxLength={100}/></label><label>Description <span className="muted">(optional)</span><textarea name="description" value={form.description} onChange={update} placeholder="Add a few helpful details…" rows="3" maxLength={500}/></label>
      <div className="form-grid"><label>Category<select name="category" value={form.category} onChange={update}>{categories.map((x)=><option key={x}>{x}</option>)}</select></label><label>Priority<select name="priority" value={form.priority} onChange={update}>{priorities.map((x)=><option key={x}>{x}</option>)}</select></label><label>Due date<input type="date" name="dueDate" value={form.dueDate} onChange={update}/></label><label>Plan for<input type="date" name="plannedDate" value={form.plannedDate} onChange={update}/></label><label>Status<select name="status" value={form.status} onChange={update}>{statuses.map((x)=><option key={x}>{x}</option>)}</select></label></div>
      {error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button></div>
    </form></div></div>;
}
