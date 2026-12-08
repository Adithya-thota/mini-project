import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, CheckCircle2, Circle, Dumbbell, Flame, Plus, Target, Trash2, X } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { createHabit, editHabit, removeHabit, saveHabitProgress, watchHabitCompletions, watchHabits } from '../services/habitService';
import { formatDate, localDateKey } from '../utils/tasks';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const shortDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const categories = ['Study', 'Health', 'Reading', 'Mindfulness', 'Personal'];
const emptyForm = () => ({ name: '', description: '', category: 'Study', frequency: 'Daily', days: [0,1,2,3,4,5,6], target: '', unit: '' });
const mondayIndex = (date) => (date.getDay() + 6) % 7;
function addDays(date, amount) { const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount); return next; }
function key(date) { return localDateKey(date); }
function isScheduled(habit, date) { return habit.frequency === 'Daily' || (habit.days || []).includes(mondayIndex(date)); }
function streakInfo(habit, entries) {
  const done = new Set(entries.filter((entry) => entry.habitId === habit.id && entry.completed).map((entry) => entry.date));
  const today = new Date(); let cursor = isScheduled(habit, today) && done.has(key(today)) ? today : addDays(today, -1);
  while (!isScheduled(habit, cursor)) cursor = addDays(cursor, -1);
  let current = 0;
  while (done.has(key(cursor))) { current++; cursor = addDays(cursor, -1); while (!isScheduled(habit, cursor)) cursor = addDays(cursor, -1); }
  const history = [...done].sort(); let best = 0, run = 0, prev = null;
  history.forEach((dateKey) => {
    const date = new Date(`${dateKey}T12:00:00`);
    let next = prev ? addDays(prev, 1) : null;
    if (prev) while (!isScheduled(habit, next)) next = addDays(next, 1);
    run = prev && key(next) === dateKey ? run + 1 : 1;
    best = Math.max(best, run); prev = date;
  });
  return { current, best };
}
function iconFor(category) { return category === 'Health' ? Dumbbell : category === 'Reading' ? BookOpen : Target; }

export default function HabitsPage() {
  const { user } = useAuth();
  const [habits, setHabits] = useState([]); const [entries, setEntries] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm); const [editing, setEditing] = useState(''); const [showForm, setShowForm] = useState(false);
  useEffect(() => {
    if (!user) return undefined;
    const stopHabits = watchHabits(user.uid, (items) => { setHabits(items.filter((h) => h.active !== false)); setLoading(false); }, (e) => { setError(e.message); setLoading(false); });
    const stopEntries = watchHabitCompletions(user.uid, setEntries, (e) => setError(e.message));
    return () => { stopHabits(); stopEntries(); };
  }, [user]);
  const today = localDateKey(); const todayDate = new Date();
  const todayHabits = habits.filter((habit) => isScheduled(habit, todayDate));
  const doneToday = todayHabits.filter((habit) => entries.some((entry) => entry.habitId === habit.id && entry.date === today && entry.completed)).length;
  const percent = todayHabits.length ? Math.round(doneToday / todayHabits.length * 100) : 0;
  const week = useMemo(() => { const start = addDays(new Date(), -mondayIndex(new Date())); return weekdays.map((label, i) => ({ label, date: addDays(start, i), short: shortDays[i] })); }, [today]);
  const topStreaks = habits.map((habit) => ({ habit, ...streakInfo(habit, entries) })).sort((a,b) => b.current - a.current || b.best - a.best).filter((item) => item.current > 0 || item.best > 0).slice(0,3);
  function startEdit(habit) { setEditing(habit.id); setForm({ ...emptyForm(), ...habit, target: habit.target || '', days: habit.days || [0,1,2,3,4,5,6] }); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditing(''); setForm(emptyForm()); }
  async function submit(event) {
    event.preventDefault(); setError('');
    if (!form.name.trim()) return setError('Enter a habit name.');
    if (form.frequency !== 'Daily' && form.days.length === 0) return setError('Select at least one weekday.');
    const data = { ...form, name: form.name.trim(), description: form.description.trim(), target: form.target ? Number(form.target) : null, days: form.frequency === 'Daily' ? [0,1,2,3,4,5,6] : form.days };
    try { editing ? await editHabit(editing, data) : await createHabit(user.uid, data); closeForm(); } catch (e) { setError(e.message); }
  }
  async function adjust(habit, delta, date = today) {
    const current = entries.find((entry) => entry.habitId === habit.id && entry.date === date);
    const amount = Math.max(0, (current?.amount || 0) + delta);
    const next = habit.target ? Math.min(habit.target, amount) : Math.min(1, amount);
    try { await saveHabitProgress(user.uid, habit.id, date, next, habit.target); } catch (e) { setError(e.message); }
  }
  return <div className="habits-page">
    <section className="habits-summary panel"><div className="habits-summary-copy"><span className="eyebrow">SMALL STEPS, STEADY MOMENTUM</span><h2>Build a rhythm that feels like yours.</h2><p>Your habits turn good intentions into little wins you can count on.</p><button className="button button-primary" onClick={() => { setForm(emptyForm()); setEditing(''); setShowForm(true); }}><Plus size={16}/> Add habit</button></div><div className="habit-progress-block"><div className="habit-progress-ring" style={{'--progress': `${percent}%`}}><div><b>{percent}%</b><span>today</span></div></div><div className="habit-summary-stats"><span><b>{habits.length}</b> active</span><span><b>{doneToday}</b> completed</span><span><b>{Math.max(0, todayHabits.length-doneToday)}</b> remaining</span></div></div></section>
    {error && <div className="data-error" role="alert">{error}</div>}
    {showForm && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}><section className="modal-card"><div className="modal-heading"><div><span className="eyebrow">MAKE IT A ROUTINE</span><h2>{editing ? 'Edit habit' : 'Add a habit'}</h2></div><button className="icon-button" onClick={closeForm} aria-label="Close"><X size={19}/></button></div><form className="task-form" onSubmit={submit}><label>Habit name<input autoFocus value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} placeholder="e.g. Practice DSA" maxLength={80}/></label><label>Description <span className="muted">(optional)</span><textarea rows="2" value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} placeholder="A little context for your future self"/></label><div className="form-grid"><label>Category<select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{categories.map((x)=><option key={x}>{x}</option>)}</select></label><label>Frequency<select value={form.frequency} onChange={(e)=>setForm({...form,frequency:e.target.value})}><option>Daily</option><option>Selected weekdays</option></select></label><label>Daily target <span className="muted">(optional)</span><input type="number" min="1" value={form.target} onChange={(e)=>setForm({...form,target:e.target.value})} placeholder="e.g. 8"/></label><label>Unit <span className="muted">(optional)</span><input value={form.unit} onChange={(e)=>setForm({...form,unit:e.target.value})} placeholder="glasses, minutes…"/></label></div>{form.frequency !== 'Daily' && <fieldset className="habit-days-field"><legend>Choose weekdays</legend>{weekdays.map((day,i)=><label key={day}><input type="checkbox" checked={form.days.includes(i)} onChange={(e)=>setForm({...form,days:e.target.checked?[...form.days,i]:form.days.filter((d)=>d!==i)})}/>{day}</label>)}</fieldset>}{form.frequency !== 'Daily' && form.days.length === 0 && <p className="form-error">Select at least one weekday.</p>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={closeForm}>Cancel</button><button className="button button-primary">{editing?'Save changes':'Create habit'}</button></div></form></section></div>}
    <section className="panel weekly-habit-panel"><div className="panel-header"><div><h2>Your week</h2><p className="section-subtitle">A check-in for every day you show up.</p></div></div>{loading?<div className="loading-line"><span/> Syncing your habits…</div>:habits.length?<div className="habit-grid-wrap"><div className="habit-grid habit-grid-head"><span>Habit</span>{week.map((day,i)=><span key={day.label+i} className={key(day.date)===today?'current-day':''} title={day.label}>{day.short}</span>)}</div>{habits.map((habit)=><div className="habit-grid" key={habit.id}><span className="habit-grid-name">{habit.name}</span>{week.map((day,i)=>{const date=key(day.date);const item=entries.find((entry)=>entry.habitId===habit.id&&entry.date===date&&entry.completed);return <button type="button" key={day.label+i} title={`${day.label} ${formatDate(date)}${item?' completed':''}`} disabled={!isScheduled(habit,day.date) || date > today} onClick={()=>adjust(habit,item?-(item.amount||1):habit.target||1,date)} className={`habit-day ${item?'is-done':''} ${date===today?'is-today':''} ${!isScheduled(habit,day.date)?'is-unscheduled':''}`} aria-label={`${habit.name}, ${day.label}, ${item?'completed':'incomplete'}`}>{item?<Check size={15}/>:<Circle size={14}/>}</button>})}</div>)}</div>:<div className="habit-empty"><Target size={25}/><h3>Start with one small promise.</h3><p>Add a habit you’d like to practice and track it here.</p><button className="button button-primary" onClick={()=>setShowForm(true)}><Plus size={16}/> Add your first habit</button></div>}</section>
  </div>;
}
