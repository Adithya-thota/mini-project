import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from '../components/Icons';
import TaskModal from '../components/TaskModal';
import TaskStatusSelect from '../components/TaskStatusSelect';
import { useTasks } from '../context/TaskContext';
import { formatDate, isOverdue, localDateKey, shiftDateKey } from '../utils/tasks';
import { getCalendarCells, shiftCalendarMonth } from '../utils/calendar';
import { formatDeadline } from '../utils/deadlines';

const filters = ['All tasks', 'Pending', 'In Progress', 'Completed', 'Overdue'];
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const shortWeekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dateFromKey = (key) => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day); };
const monthStart = (date) => new Date(date.getFullYear(), date.getMonth(), 1);
function taskStatusClass(task) {
  if (isOverdue(task)) return 'calendar-overdue';
  return `calendar-${(task.status || 'Pending').toLowerCase().replace(' ', '-')}`;
}
function deadlineGroups(tasks, today) {
  const tomorrow = shiftDateKey(today, 1);
  const daysUntilSunday = 6 - ((dateFromKey(today).getDay() + 6) % 7);
  const weekEnd = shiftDateKey(today, daysUntilSunday);
  const open = tasks.filter((task) => task.status !== 'Completed' && task.dueDate).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  return [
    { title: 'Overdue', tasks: open.filter((task) => isOverdue(task)), kind: 'overdue' },
    { title: 'Due today', tasks: open.filter((task) => task.dueDate === today && !isOverdue(task)), kind: 'today' },
    { title: 'Due tomorrow', tasks: open.filter((task) => task.dueDate === tomorrow), kind: 'tomorrow' },
    { title: 'Due this week', tasks: open.filter((task) => task.dueDate > tomorrow && task.dueDate <= weekEnd), kind: 'week' },
    { title: 'Upcoming', tasks: open.filter((task) => task.dueDate > weekEnd), kind: 'upcoming' },
  ];
}
function UpcomingGroup({ group, onOpenTask, onShowMore }) {
  return <section className={`deadline-group deadline-group-${group.kind}`}>
    <h3>{group.title}<span>{group.tasks.length}</span></h3>
    {group.tasks.length ? <div className="deadline-group-list">
      {group.tasks.slice(0, 6).map((task) => <button type="button" className="deadline-group-task" key={task.id} onClick={() => onOpenTask(task)}><span className="deadline-group-copy"><b>{task.title}</b><small>{formatDeadline(task, formatDate)} · {task.priority || 'Medium'}</small></span><i className={taskStatusClass(task)}/></button>)}
      {group.tasks.length > 6 && <button type="button" className="deadline-group-more" onClick={() => onShowMore(group)}>+{group.tasks.length - 6} more</button>}
    </div> : <p className="deadline-group-empty">Nothing here.</p>}
  </section>;
}

export default function CalendarPage() {
  const { tasks, loading, error } = useTasks();
  const today = localDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(dateFromKey(today)));
  const [filter, setFilter] = useState('All tasks');
  const [modal, setModal] = useState(null);
  const cells = useMemo(() => getCalendarCells(visibleMonth), [visibleMonth]);
  const tasksWithDates = useMemo(() => tasks.filter((task) => task.dueDate), [tasks]);
  const filteredTasks = useMemo(() => tasksWithDates.filter((task) => {
    if (filter === 'Overdue') return isOverdue(task);
    return filter === 'All tasks' || task.status === filter;
  }), [tasksWithDates, filter]);
  const tasksByDate = useMemo(() => filteredTasks.reduce((map, task) => {
    (map[task.dueDate] ||= []).push(task);
    return map;
  }, {}), [filteredTasks]);
  const selectedTasks = tasksByDate[selectedDate] || [];
  const upcomingGroups = useMemo(() => deadlineGroups(filteredTasks, today), [filteredTasks, today]);
  const monthTitle = visibleMonth.toLocaleDateString('en', { month: 'long', year: 'numeric' });

  function selectDate(key) {
    setSelectedDate(key);
    const date = dateFromKey(key);
    if (date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear()) setVisibleMonth(monthStart(date));
  }
  function showToday() {
    setSelectedDate(today);
    setVisibleMonth(monthStart(dateFromKey(today)));
  }
  function openTask(task) { setSelectedDate(task.dueDate); setModal(task); }
  function showMoreDeadlines(group) {
    setFilter(group.kind === 'overdue' ? 'Overdue' : 'All tasks');
    selectDate(group.tasks[6].dueDate);
  }

  return <div className="calendar-page">
    <div className="calendar-page-heading"><div><span className="eyebrow">YOUR DEADLINES, IN VIEW</span><h2>{monthTitle}</h2><p>Choose a day to see what’s due and plan your next step.</p></div><div className="calendar-page-actions"><label className="calendar-filter"><span className="sr-only">Filter calendar tasks</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>{filters.map((option) => <option key={option}>{option}</option>)}</select></label><button className="button button-primary" onClick={() => setModal({ quickDueDate: selectedDate })}><Plus size={16}/> Add task</button></div></div>
    {error && <div className="data-error" role="alert">We couldn’t load your tasks. {error}</div>}
    {loading && <div className="loading-line"><span/> Loading your calendar…</div>}
    <div className="calendar-page-layout">
      <div className="calendar-main-column">
        <section className="panel monthly-calendar" aria-label={`${monthTitle} calendar`}>
          <div className="monthly-calendar-toolbar"><div className="month-navigation"><button type="button" aria-label="Previous month" onClick={() => setVisibleMonth((month) => shiftCalendarMonth(month, -1))}><ChevronLeft size={18}/></button><button type="button" aria-label="Next month" onClick={() => setVisibleMonth((month) => shiftCalendarMonth(month, 1))}><ChevronRight size={18}/></button><h3>{monthTitle}</h3></div><button type="button" className="calendar-today-button" onClick={showToday}><CalendarDays size={15}/> Today</button></div>
          <div className="monthly-calendar-grid">
            {shortWeekdays.map((day, index) => <div className="monthly-calendar-weekday" key={day} aria-label={weekdays[index]}>{day}</div>)}
            {cells.map(({ date, key, inMonth }) => {
              const dayTasks = tasksByDate[key] || [];
              const visibleTasks = dayTasks.slice(0, 2);
              const extraCount = Math.max(0, dayTasks.length - visibleTasks.length);
              return <div key={key} className={`monthly-calendar-cell ${inMonth ? '' : 'outside-month'} ${key === today ? 'is-today' : ''} ${key === selectedDate ? 'is-selected' : ''}`}>
                <button type="button" className="calendar-day-number" aria-label={`Select ${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`} aria-pressed={key === selectedDate} onClick={() => selectDate(key)}>{date.getDate()}</button>
                <div className="calendar-cell-tasks">{visibleTasks.map((task) => <button type="button" key={task.id} className={`calendar-task-chip ${taskStatusClass(task)}`} title={`${task.title} · ${formatDeadline(task, formatDate)} · ${task.status} · ${task.priority}`} onClick={() => openTask(task)}>{task.title}{task.dueTime ? ` · ${task.dueTime}` : ''}</button>)}{extraCount > 0 && <button type="button" className="calendar-more-tasks" onClick={() => selectDate(key)}>+{extraCount} more</button>}</div>
              </div>;
            })}
          </div>
          <div className="calendar-legend"><span><i className="calendar-pending"/> Pending</span><span><i className="calendar-in-progress"/> In Progress</span><span><i className="calendar-completed"/> Completed</span><span><i className="calendar-overdue"/> Overdue</span></div>
        </section>
        <section className="panel selected-date-panel"><div className="panel-header"><div><h2>{dateFromKey(selectedDate).toLocaleDateString('en', { weekday: 'long' })}, {formatDate(selectedDate)}</h2><p className="section-subtitle">Tasks scheduled for this due date.</p></div><button className="button button-secondary selected-date-add" onClick={() => setModal({ quickDueDate: selectedDate })}><Plus size={15}/> Add task</button></div>
          {loading ? <div className="loading-line"><span/> Loading tasks for this date…</div> : selectedTasks.length ? <div className="selected-date-tasks">{selectedTasks.map((task) => <article className={`selected-date-task ${taskStatusClass(task)}`} key={task.id}><button type="button" className="selected-task-copy" onClick={() => openTask(task)}><b>{task.title}</b><span>{task.priority || 'Medium'} priority · {formatDeadline(task, formatDate)}</span></button><TaskStatusSelect task={task}/><button type="button" className="selected-task-edit" onClick={() => setModal(task)}>Edit details</button></article>)}</div> : <div className="calendar-selected-empty"><CalendarDays size={22}/><p>No tasks due on this date.</p><button className="button button-primary" onClick={() => setModal({ quickDueDate: selectedDate })}><Plus size={15}/> Add a task</button></div>}
        </section>
      </div>
      <aside className="panel upcoming-deadlines-panel"><div className="panel-header"><div><h2>Upcoming deadlines</h2><p className="section-subtitle">Sorted by due date.</p></div></div>
        {loading && <div className="loading-line"><span/> Loading deadlines…</div>}
        {!loading && upcomingGroups.map((group) => <UpcomingGroup key={group.kind} group={group} onOpenTask={openTask} onShowMore={showMoreDeadlines}/>)}
      </aside>
    </div>
    {modal && <TaskModal task={modal.id ? modal : null} initialDueDate={modal.quickDueDate || ''} onClose={() => setModal(null)}/>}
  </div>;
}
