import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { localDateKey } from '../utils/tasks';

function getWeekData(tasks, now = new Date()) {
  const mondayOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = localDateKey(date);
    const due = tasks.filter((task) => task.dueDate === key);
    return { day: date.toLocaleDateString('en-US', { weekday: 'short' }), completed: due.filter((task) => task.status === 'Completed').length, planned: due.length };
  });
}

export default function WeeklyCompletionChart({ tasks }) {
  const data = useMemo(() => getWeekData(tasks), [tasks]);
  const peak = Math.max(1, ...data.map((item) => item.planned));
  const yMax = Math.max(4, Math.ceil(peak / 2) * 2);
  return <div className="weekly-chart" role="img" aria-label="Completed tasks by due date for this week">
    <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 8, right: 5, left: -18, bottom: 0 }}>
      <defs><linearGradient id="completionFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7652db" stopOpacity={0.2}/><stop offset="100%" stopColor="#7652db" stopOpacity={0.015}/></linearGradient></defs>
      <CartesianGrid vertical={false} stroke="#eeeaf5" strokeDasharray="2 4"/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#88859a' }} dy={7}/><YAxis allowDecimals={false} domain={[0,yMax]} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#9996aa' }}/><Tooltip formatter={(value, name) => [value, name === 'completed' ? 'Completed' : 'Tasks due']} labelFormatter={(label) => label}/><Area type="monotone" dataKey="planned" stroke="#c4b6ed" strokeWidth={1.5} strokeDasharray="4 4" fill="transparent" activeDot={false}/><Area type="monotone" dataKey="completed" stroke="#7652db" strokeWidth={2.5} fill="url(#completionFill)" activeDot={{ r: 4, fill: '#7652db', stroke: '#fff', strokeWidth: 2 }}/>
    </AreaChart></ResponsiveContainer>
  </div>;
}
