export const categories = ['Assignments', 'Exams', 'Projects', 'Personal', 'Other'];
export const priorities = ['High', 'Medium', 'Low'];
export const statuses = ['Pending', 'In Progress', 'Completed'];
export const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
export function getDailyProductivity(tasks, date = new Date()) {
  const today = localDateKey(date);
  const plannedTasks = tasks.filter((task) => (task.plannedDate || task.dueDate) === today);
  const completed = plannedTasks.filter((task) => task.status === 'Completed').length;
  return {
    plannedTasks,
    planned: plannedTasks.length,
    completed,
    remaining: plannedTasks.length - completed,
    percent: plannedTasks.length ? Math.round((completed / plannedTasks.length) * 100) : 0,
  };
}
export const isOverdue = (task) => task.status !== 'Completed' && task.dueDate && new Date(`${task.dueDate}T23:59:59`) < new Date();
export function getStats(tasks) {
  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const pending = tasks.filter((t) => t.status === 'Pending').length;
  const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
  const overdue = tasks.filter(isOverdue).length;
  return { total: tasks.length, completed, pending, inProgress, overdue, percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0 };
}
export const formatDate = (date) => date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No due date';

const shiftDateKey = (date, offset) => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  return localDateKey(next);
};
export function getDeadlineReminders(tasks, now = new Date()) {
  const today = localDateKey(now);
  const tomorrow = shiftDateKey(now, 1);
  const upcomingThrough = shiftDateKey(now, 7);
  return tasks.flatMap((task) => {
    if (!task.dueDate || task.status === 'Completed') return [];
    const dueDate = task.dueDate;
    let type;
    if (dueDate < today) type = 'overdue';
    else if (dueDate === today) type = 'today';
    else if (dueDate === tomorrow) type = 'tomorrow';
    else if (dueDate <= upcomingThrough) type = 'upcoming';
    else return [];
    return [{
      id: `${task.id}:${type}:${dueDate}`,
      taskId: task.id,
      title: task.title,
      category: task.category,
      priority: task.priority,
      dueDate,
      type,
    }];
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
}
