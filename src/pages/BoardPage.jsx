import { useState } from 'react';
import { ArrowRight, Columns3, Plus } from '../components/Icons';
import TaskModal from '../components/TaskModal';
import { useTasks } from '../context/TaskContext';
import { editTask } from '../services/taskService';
import { formatDate, isOverdue } from '../utils/tasks';

const columns = [
  { status: 'Pending', title: 'To do', description: 'Ready when you are' },
  { status: 'In Progress', title: 'In progress', description: 'Work in motion' },
  { status: 'Completed', title: 'Completed', description: 'Look at you go' },
];
export default function BoardPage() {
  const { tasks, loading, error } = useTasks();
  const [modal, setModal] = useState(null);
  const [moving, setMoving] = useState('');
  const [dragging, setDragging] = useState('');
  const [message, setMessage] = useState('');
  async function moveTask(task, status) {
    if (task.status === status) return;
    setMoving(task.id); setMessage('');
    try { const { id, ...data } = task; await editTask(id, { ...data, status }); }
    catch (err) { setMessage(`Couldn't update task: ${err.message}`); }
    finally { setMoving(''); setDragging(''); }
  }
  return <div className="board-page">
    <div className="page-title-row"><div><span className="eyebrow">A CLEARER VIEW</span><h1>Kanban board</h1><p>Move tasks along as your work takes shape.</p></div><button onClick={() => setModal({})} className="button button-primary"><Plus size={17}/> New task</button></div>
    {error && <div className="data-error">We couldn’t load your tasks. {error}</div>}{message && <div className="data-error" role="alert">{message}</div>}{loading && <div className="loading-line"><span/> Syncing your tasks…</div>}
    <div className="kanban-board">{columns.map((column) => {
      const columnTasks = tasks.filter((task) => task.status === column.status);
      return <section className={`kanban-column ${dragging ? 'kanban-ready' : ''}`} key={column.status} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const task = tasks.find((item) => item.id === event.dataTransfer.getData('text/plain')); if (task) moveTask(task, column.status); }} aria-label={`${column.title} tasks`}>
        <header className="kanban-column-head"><div><span className={`kanban-status-dot status-${column.status.toLowerCase().replace(' ', '-')}`}/><h2>{column.title}</h2><span className="kanban-count">{columnTasks.length}</span></div><p>{column.description}</p></header>
        <div className="kanban-cards">{columnTasks.map((task) => <article className={`kanban-card ${dragging === task.id ? 'is-dragging' : ''}`} key={task.id} draggable={moving !== task.id} onDragStart={(event) => { event.dataTransfer.setData('text/plain', task.id); event.dataTransfer.effectAllowed = 'move'; setDragging(task.id); }} onDragEnd={() => setDragging('')}>
          <div className="kanban-card-top"><span className={`tag priority-${(task.priority || 'medium').toLowerCase()}`}>{task.priority || 'Medium'}</span><span className="kanban-category">{task.category}</span></div>
          <button className="kanban-title" onClick={() => setModal(task)}>{task.title}</button>
          {task.description && <p className="kanban-description">{task.description}</p>}
          <div className="kanban-card-foot"><span className={`kanban-due ${isOverdue(task) ? 'overdue' : ''}`}>{formatDate(task.dueDate)}</span><label className="kanban-move"><span className="sr-only">Move {task.title} to</span><select aria-label={`Move ${task.title} to`} value={task.status} disabled={moving === task.id} onChange={(event) => moveTask(task, event.target.value)}>{columns.map((target) => <option value={target.status} key={target.status}>{target.title}</option>)}</select><ArrowRight size={13}/></label></div>
        </article>)}</div>
        {!columnTasks.length && <div className="kanban-empty"><Columns3 size={20}/><span>{dragging ? 'Drop a task here' : 'No tasks here yet'}</span></div>}
      </section>;
    })}</div>
    {modal && <TaskModal task={modal.id ? modal : null} onClose={() => setModal(null)}/>}
  </div>;
}
