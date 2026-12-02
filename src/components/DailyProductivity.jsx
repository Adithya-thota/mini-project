import { useMemo } from 'react';
import { Check, Clock3, Plus, Target } from './Icons';
import { getDailyProductivity } from '../utils/tasks';

export default function DailyProductivity({ tasks, onAdd }) {
  const daily = useMemo(() => getDailyProductivity(tasks), [tasks]);
  return <section className="daily-productivity panel" aria-labelledby="daily-productivity-title">
    <div className="daily-heading"><span className="daily-icon"><Target size={18}/></span><div><h2 id="daily-productivity-title">Daily Productivity</h2><p>Your task completion for today.</p></div></div>
    <div className="daily-score-layout"><div className="daily-score-ring" role="progressbar" aria-label="Daily productivity score" aria-valuemin="0" aria-valuemax="100" aria-valuenow={daily.percent} style={{ '--daily-progress': `${daily.percent}%` }}><div><strong>{daily.percent}%</strong><small>Today’s progress</small></div></div>
      <div className="daily-metrics"><div className="daily-metric completed"><Check size={16}/><span>Completed</span><b>{daily.completed}</b></div><div className="daily-metric planned"><span className="metric-circle"/><span>Planned</span><b>{daily.planned}</b></div><div className="daily-metric remaining"><Clock3 size={16}/><span>Remaining</span><b>{daily.remaining}</b></div></div></div>
    {!daily.planned && <button className="button button-secondary daily-add" onClick={onAdd}><Plus size={15}/> Plan a task</button>}
  </section>;
}
