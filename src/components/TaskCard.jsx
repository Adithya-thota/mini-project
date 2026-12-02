import { useState } from 'react';
import { CalendarDays, Check, FileText, MoreHorizontal, Trash2 } from './Icons';
import ConfirmDialog from './ConfirmDialog';
import { formatDate, isOverdue } from '../utils/tasks';
import { editTask, removeTask } from '../services/taskService';

export default function TaskCard({ task, onEdit, compact = false }) {
  const [actionError, setActionError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const overdue = isOverdue(task);
  async function complete() { if (task.status !== 'Completed') { setActionError(''); try { await editTask(task.id, { status: 'Completed' }); } catch (error) { setActionError(`Could not complete this task: ${error.message}`); } } }
  async function remove() { setActionError(''); setDeleting(true); try { await removeTask(task.id); setConfirmingDelete(false); } catch (error) { setActionError(`Could not delete this task: ${error.message}`); setConfirmingDelete(false); } finally { setDeleting(false); } }
  return <article className={`task-card ${compact ? 'task-card-compact' : ''} ${task.status === 'Completed' ? 'is-complete' : ''}`}>
    <div className="task-card-top"><div className="task-leading"><button className={`task-check ${task.status === 'Completed' ? 'checked' : ''}`} onClick={complete} title="Mark completed" disabled={task.status === 'Completed'}><Check size={14}/></button><div><h3>{task.title}</h3>{!compact && task.description && <p className="task-description">{task.description}</p>}</div></div>
      <div className="task-actions"><button onClick={onEdit} className="icon-button subtle" aria-label="Edit task" title="Edit task"><MoreHorizontal size={19}/></button><button onClick={()=>setConfirmingDelete(true)} className="icon-button subtle delete-task" aria-label="Delete task" title="Delete task"><Trash2 size={15}/></button></div></div>
    <div className="task-meta"><span className={`tag category-${task.category.toLowerCase()}`}><FileText size={12}/>{task.category}</span><span className={`tag priority-${task.priority.toLowerCase()}`}><span className="tag-dot"/>{task.priority}</span><span className={`tag status-${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span><span className={`due-date ${overdue ? 'overdue' : ''}`}><CalendarDays size={13}/>{overdue ? 'Overdue · ' : ''}{formatDate(task.dueDate)}</span></div>{actionError&&<p className="task-action-error" style={{color:'#ba575b',fontSize:'9px',margin:'8px 0 0 27px',lineHeight:1.4}} role="alert">{actionError}</p>}{confirmingDelete&&<ConfirmDialog title="Delete this task?" message={`“${task.title}” will be permanently removed from your task list.`} busy={deleting} onCancel={()=>setConfirmingDelete(false)} onConfirm={remove}/>}
  </article>;
}
