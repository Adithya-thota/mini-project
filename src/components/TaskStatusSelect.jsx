import { useEffect, useRef, useState } from 'react';
import { statuses } from '../utils/tasks';
import { editTask } from '../services/taskService';

export default function TaskStatusSelect({ task, className = '' }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const saveTimer = useRef(null);
  const statusClass = (task.status || '').toLowerCase().replace(' ', '-');
  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  if (task.status === 'Completed') {
    return <span className={`task-status-locked status-completed ${className}`} role="status">Completed</span>;
  }

  async function updateStatus(event) {
    const status = event.target.value;
    if (!status || status === task.status) return;
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      await editTask(task.id, { status });
      setSaved(true);
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setError(`Could not update status: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return <div className={`task-status-control ${className}`}>
    <select
      className={`task-status-select status-${statusClass}`}
      aria-label={`Status for ${task.title}`}
      value={task.status || ''}
      disabled={saving}
      onChange={updateStatus}
    >
      <option value="" disabled>Choose status</option>
      {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
    </select>
    {saving && <span className="task-status-feedback" role="status">Saving…</span>}
    {!saving && saved && <span className="task-status-saved" role="status">Saved</span>}
    {error && <span className="task-status-error" role="alert">{error}</span>}
  </div>;
}
