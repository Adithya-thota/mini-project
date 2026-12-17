import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, CheckCircle2, Circle, Dumbbell, Flame, Plus, Target, Trash2, X } from '../components/Icons';
import { Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createHabit, editHabit, removeHabit, saveHabitProgress, watchHabitCompletions, watchHabits } from '../services/habitService';
import { formatDate } from '../utils/tasks';
import { canModifyHabitDate, formatHabitDate, habitActiveOnDate, habitDateKey, habitMonthGrid, habitMonthKey, habitMonthLabel, isHabitScheduled, mondayIndexForHabitDate, shiftHabitDate, shiftHabitMonth, summarizeHabitDate, summarizeHabitMonth } from '../utils/habitDates';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const shortDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const categories = ['Study', 'Health', 'Reading', 'Mindfulness', 'Personal'];
const emptyForm = () => ({ name: '', description: '', category: 'Study', frequency: 'Daily', days: [0,1,2,3,4,5,6], target: '', unit: '' });
function isScheduled(habit, dateKey) { return isHabitScheduled(habit, dateKey); }
function streakInfo(habit, entries, today) {
  const done = new Set(entries.filter((entry) => entry.habitId === habit.id && entry.completed).map((entry) => entry.date));
  let cursor = isScheduled(habit, today) && done.has(today) ? today : shiftHabitDate(today, -1);
  while (!isScheduled(habit, cursor)) cursor = shiftHabitDate(cursor, -1);
  let current = 0;
  while (done.has(cursor)) { current++; cursor = shiftHabitDate(cursor, -1); while (!isScheduled(habit, cursor)) cursor = shiftHabitDate(cursor, -1); }
  const history = [...done].sort(); let best = 0, run = 0, prev = null;
  history.forEach((dateKey) => {
    let next = prev ? shiftHabitDate(prev, 1) : null;
    if (prev) while (!isScheduled(habit, next)) next = shiftHabitDate(next, 1);
    run = prev && next === dateKey ? run + 1 : 1;
    best = Math.max(best, run); prev = dateKey;
  });
  return { current, best };
}
function iconFor(category) { return category === 'Health' ? Dumbbell : category === 'Reading' ? BookOpen : Target; }

export default function HabitsPage() {
  const { user } = useAuth();
  const [allHabits, setAllHabits] = useState([]); const [entries, setEntries] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm); const [editing, setEditing] = useState(''); const [showForm, setShowForm] = useState(false); const [busyHabit, setBusyHabit] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!user) return undefined;
    const stopHabits = watchHabits(user.uid, (items) => { setAllHabits(items); setLoading(false); }, (e) => { setError(e.message); setLoading(false); });
    const stopEntries = watchHabitCompletions(user.uid, setEntries, (e) => setError(e.message));
    return () => { stopHabits(); stopEntries(); };
  }, [user]);
  const [today, setToday] = useState(habitDateKey);
  useEffect(() => { const timer = window.setInterval(() => setToday(habitDateKey()), 60_000); return () => window.clearInterval(timer); }, []);
  const habits = allHabits.filter((habit) => habit.active !== false);
  const [displayMonth, setDisplayMonth] = useState(() => habitMonthKey());
  const [selectedDate, setSelectedDate] = useState(habitDateKey);
  const todayHabits = habits.filter((habit) => isScheduled(habit, today));
  const doneToday = todayHabits.filter((habit) => entries.some((entry) => entry.habitId === habit.id && entry.date === today && entry.completed)).length;
  const percent = todayHabits.length ? Math.round(doneToday / todayHabits.length * 100) : 0;
  const week = useMemo(() => { const start = shiftHabitDate(today, -mondayIndexForHabitDate(today)); return weekdays.map((label, i) => ({ label, date: shiftHabitDate(start, i), short: shortDays[i] })); }, [today]);
  const monthGrid = useMemo(() => habitMonthGrid(displayMonth), [displayMonth]);
  const monthSummary = useMemo(() => summarizeHabitMonth(allHabits, entries, displayMonth, today), [allHabits, entries, displayMonth, today]);
  const selectedDayStatus = summarizeHabitDate(allHabits, entries, selectedDate, today);
  const selectedDayHabits = selectedDayStatus.scheduled;
  const topStreaks = habits.map((habit) => ({ habit, ...streakInfo(habit, entries, today) })).sort((a,b) => b.current - a.current || b.best - a.best).filter((item) => item.current > 0 || item.best > 0).slice(0,3);
  function startEdit(habit) { setEditing(habit.id); setForm({ ...emptyForm(), ...habit, target: habit.target || '', days: habit.days || [0,1,2,3,4,5,6] }); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditing(''); setForm(emptyForm()); }
  function moveMonth(amount) { const next = shiftHabitMonth(displayMonth, amount); setDisplayMonth(next); setSelectedDate(`${next}-01`); }
  function chooseCalendarDate(date) { setSelectedDate(date); setDisplayMonth(habitMonthKey(date)); }
  async function submit(event) {
    event.preventDefault(); setError('');
    if (!form.name.trim()) return setError('Enter a habit name.');
    if (form.frequency !== 'Daily' && form.days.length === 0) return setError('Select at least one weekday.');
    if (form.target && (!Number.isInteger(Number(form.target)) || Number(form.target) < 1)) return setError('Daily target must be a positive whole number.');
    const data = { ...form, name: form.name.trim(), description: form.description.trim(), target: form.target ? Number(form.target) : null, days: form.frequency === 'Daily' ? [0,1,2,3,4,5,6] : form.days };
    setSaving(true);
    try { editing ? await editHabit(user.uid, editing, data) : await createHabit(user.uid, data); closeForm(); } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }
  async function adjust(habit, delta, date = today) {
    if (!canModifyHabitDate(date) || busyHabit) return;
    const current = entries.find((entry) => entry.habitId === habit.id && entry.date === date);
    const amount = Math.max(0, (current?.amount || 0) + delta);
    const next = habit.target ? Math.min(habit.target, amount) : Math.min(1, amount);
    const previous = entries;
    setBusyHabit(habit.id);
    setEntries((items) => next === 0 ? items.filter((entry) => !(entry.habitId === habit.id && entry.date === date)) : [...items.filter((entry) => !(entry.habitId === habit.id && entry.date === date)), { id: `${habit.id}_${date}`, userId: user.uid, habitId: habit.id, date, amount: next, completed: !habit.target || next >= habit.target }]);
    try { await saveHabitProgress(user.uid, habit.id, date, next, habit.target); } catch (e) { setEntries(previous); setError(e.message); }
    finally { setBusyHabit(''); }
  }
  async function deleteSelectedHabit(habit) {
    if (!window.confirm(`Remove “${habit.name}” from your active habits? Its historical completion records will be kept.`)) return;
    setError('');
    try { await removeHabit(user.uid, habit.id); }
    catch (e) { setError(e.message); }
  }
  return <div className="habits-page">
    <section className="habits-summary panel"><div className="habits-summary-copy"><span className="eyebrow">SMALL STEPS, STEADY MOMENTUM</span><h2>Build a rhythm that feels like yours.</h2><p>Your habits turn good intentions into little wins you can count on.</p><button className="button button-primary" onClick={() => { setForm(emptyForm()); setEditing(''); setShowForm(true); }}><Plus size={16}/> Add habit</button></div><div className="habit-progress-block"><div className="habit-progress-ring" style={{'--progress': `${percent}%`}}><div><b>{percent}%</b><span>today</span></div></div><div className="habit-summary-stats"><span><b>{habits.length}</b> active</span><span><b>{doneToday}</b> completed</span><span><b>{Math.max(0, todayHabits.length-doneToday)}</b> remaining</span></div></div></section>
    {error && <div className="data-error" role="alert">{error}</div>}
    {showForm && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && closeForm()}><section className="modal-card"><div className="modal-heading"><div><span className="eyebrow">MAKE IT A ROUTINE</span><h2>{editing ? 'Edit habit' : 'Add a habit'}</h2></div><button type="button" className="icon-button" onClick={closeForm} disabled={saving} aria-label="Close"><X size={19}/></button></div><form className="task-form" onSubmit={submit}><label>Habit name<input required autoFocus value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} placeholder="e.g. Practice DSA" maxLength={80}/></label><label>Description <span className="muted">(optional)</span><textarea rows="2" value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} placeholder="A little context for your future self"/></label><div className="form-grid"><label>Category<select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}>{categories.map((x)=><option key={x}>{x}</option>)}</select></label><label>Frequency<select value={form.frequency} onChange={(e)=>setForm({...form,frequency:e.target.value})}><option>Daily</option><option>Selected weekdays</option></select></label><label>Daily target <span className="muted">(optional)</span><input type="number" min="1" step="1" value={form.target} onChange={(e)=>setForm({...form,target:e.target.value})} placeholder="e.g. 8"/></label><label>Unit <span className="muted">(optional)</span><input value={form.unit} onChange={(e)=>setForm({...form,unit:e.target.value})} placeholder="glasses, minutes…"/></label></div>{form.frequency !== 'Daily' && <fieldset className="habit-days-field"><legend>Choose weekdays</legend>{weekdays.map((day,i)=><label key={day}><input type="checkbox" checked={form.days.includes(i)} onChange={(e)=>setForm({...form,days:e.target.checked?[...form.days,i]:form.days.filter((d)=>d!==i)})}/>{day}</label>)}</fieldset>}{form.frequency !== 'Daily' && form.days.length === 0 && <p className="form-error">Select at least one weekday.</p>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={closeForm} disabled={saving}>Cancel</button><button className="button button-primary" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Create habit'}</button></div></form></section></div>}
    <section className="panel weekly-habit-panel"><div className="panel-header"><div><h2>Your week</h2><p className="section-subtitle">A check-in for every day you show up.</p></div></div>{loading?<div className="loading-line"><span/> Syncing your habits…</div>:habits.length?<div className="habit-grid-wrap"><div className="habit-grid habit-grid-head"><span>Habit</span>{week.map((day,i)=><span key={day.label+i} className={day.date===today?'current-day':''} title={day.label}>{day.short}</span>)}</div>{habits.map((habit)=><div className="habit-grid" key={habit.id}><span className="habit-grid-name"><span className="habit-grid-name-text">{habit.name}</span><span className="habit-grid-actions"><button type="button" className="habit-action-icon" onClick={()=>startEdit(habit)} title="Edit habit" aria-label={`Edit ${habit.name}`}><Pencil size={14}/></button><button type="button" className="habit-action-icon danger" onClick={()=>deleteSelectedHabit(habit)} title="Delete habit" aria-label={`Delete ${habit.name}`}><Trash2 size={14}/></button></span></span>{week.map((day,i)=>{const date=day.date;const dayScheduled=isScheduled(habit,date);const isToday=date===today;const item=date<=today&&entries.find((entry)=>entry.habitId===habit.id&&entry.date===date&&entry.completed);return <button type="button" key={day.label+i} title={`${day.label} ${formatDate(date)}${item?' completed':date<today?' · read only':date>today?' · upcoming':''}`} disabled={!dayScheduled || !isToday || busyHabit===habit.id} onClick={()=>adjust(habit,item?-(item.amount||1):habit.target||1,date)} className={`habit-day ${item?'is-done':''} ${isToday?'is-today':''} ${!dayScheduled?'is-unscheduled':''}`} aria-label={`${habit.name}, ${day.label}, ${item?'completed':isToday?'incomplete':date<today?'historical, read only':'upcoming, read only'}`}>{item?<Check size={15}/>:<Circle size={14}/>}</button>})}</div>)}</div>:<div className="habit-empty"><Target size={25}/><h3>Start with one small promise.</h3><p>Add a habit you’d like to practice and track it here.</p><button className="button button-primary" onClick={()=>setShowForm(true)}><Plus size={16}/> Add your first habit</button></div>}</section>
    <section className="panel habit-month-panel"><div className="panel-header"><div><h2>Monthly history</h2><p className="section-subtitle">Explore your routine without changing your habits.</p></div><div className="habit-month-navigation"><button type="button" className="icon-button" onClick={() => moveMonth(-1)} aria-label="Previous month"><span aria-hidden="true">‹</span></button><b>{habitMonthLabel(displayMonth)}</b><button type="button" className="icon-button" onClick={() => moveMonth(1)} aria-label="Next month"><span aria-hidden="true">›</span></button><button type="button" className="text-button" onClick={() => { setDisplayMonth(habitMonthKey(today)); setSelectedDate(today); }}>Today</button></div></div>
      <div className="habit-month-summary"><span><b>{monthSummary.total}</b> scheduled</span><span><b>{monthSummary.completed}</b> completed</span><span><b>{monthSummary.missed}</b> missed</span><span><b>{monthSummary.percent}%</b> consistency</span></div>
      <div className="habit-month-grid" role="grid" aria-label={`${habitMonthLabel(displayMonth)} habit calendar`}>
        {shortDays.map((day, index) => <span className="habit-month-weekday" role="columnheader" key={`${day}-${index}`}>{day}</span>)}
        {monthGrid.map((date) => {
          const outsideMonth = habitMonthKey(date) !== displayMonth;
          const status = summarizeHabitDate(allHabits, entries, date, today);
          return <button type="button" role="gridcell" key={date} onClick={() => chooseCalendarDate(date)} className={`habit-month-day ${outsideMonth ? 'outside-month' : ''} ${date === today ? 'is-today' : ''} ${date === selectedDate ? 'is-selected' : ''} ${status.upcoming ? 'is-upcoming' : ''}`} aria-pressed={date === selectedDate} aria-label={`${formatHabitDate(date)}, ${status.upcoming ? 'upcoming' : `${status.completed.length} of ${status.scheduled.length} completed`}`}>
            <span className="habit-month-day-number">{date.slice(-2).replace(/^0/, '')}</span>
            {!status.upcoming && status.scheduled.length > 0 && <><small className="habit-month-day-count">{status.countLabel}</small><span className="habit-month-dots">{status.scheduled.slice(0, 4).map((habit) => <i key={habit.id} className={status.completed.some((item) => item.id === habit.id) ? 'completed' : 'missed'}/>) }{status.scheduled.length > 4 && <em>+{status.scheduled.length - 4}</em>}</span></>}
          </button>;
        })}
      </div>
      <div className="habit-month-legend"><span><i className="completed"/> Completed</span><span><i className="missed"/> Not completed</span><span><i className="upcoming"/> Upcoming</span></div>
      <div className="habit-month-details"><div className="panel-header"><div><h3>{formatHabitDate(selectedDate)} · {selectedDate === today ? 'Today' : selectedDate < today ? 'Past · read only' : 'Upcoming · read only'}</h3><p className="section-subtitle">{selectedDate > today ? 'Scheduled routines for this date.' : 'Completion status for scheduled routines.'}</p></div></div>
        {selectedDayHabits.length ? <div className="habit-month-detail-list">{selectedDayHabits.map((habit) => {
          const completion = selectedDayStatus.completed.some((item) => item.id === habit.id) && entries.find((entry) => entry.habitId === habit.id && entry.date === selectedDate && entry.completed);
          const canToggle = selectedDate === today && habit.active !== false;
          return <div className="habit-month-detail" key={habit.id}><span className={`habit-month-status ${completion ? 'completed' : selectedDate > today ? 'upcoming' : 'missed'}`}>{completion ? <Check size={14}/> : <Circle size={14}/>}</span><span className="habit-month-detail-name"><b>{habit.name}</b><small>{habit.category}</small></span><span className="habit-month-detail-state">{completion ? 'Completed' : selectedDate > today ? 'Upcoming' : 'Not completed'}</span>{canToggle && <button type="button" className="button button-secondary habit-month-toggle" disabled={busyHabit === habit.id} onClick={() => adjust(habit, completion ? -(completion.amount || 1) : habit.target || 1, selectedDate)}>{completion ? 'Uncheck' : 'Mark complete'}</button>}</div>;
        })}</div> : <p className="habit-month-empty">No habits are scheduled for this date.</p>}
      </div>
      <div className="habit-month-individual"><h3>Consistency by habit</h3>{monthSummary.habits.length ? monthSummary.habits.map(({ habit, total, completed, missed, percent }) => <div className="habit-month-individual-row" key={habit.id}><span>{habit.name}</span><span>{completed}/{total} · {percent}%</span><small>{missed} missed</small></div>) : <p className="habit-month-empty">No scheduled habit days in this month so far.</p>}</div>
    </section>
  </div>;
}
