import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from './Icons';
import { formatDate, localDateKey } from '../utils/tasks';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const toDate = (key) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
};
const toKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shiftMonth = (date, amount) => new Date(date.getFullYear(), date.getMonth() + amount, 1);

export default function DatePicker({ value, onChange, label, clearable = false }) {
  const root = useRef(null);
  const [open, setOpen] = useState(false);
  const [opensUp, setOpensUp] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initial = toDate(value) || new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
  }, [open]);
  const cells = useMemo(() => {
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      return { date, key: toKey(date), inMonth: date.getMonth() === visibleMonth.getMonth() };
    });
  }, [visibleMonth]);
  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const firstYear = Math.min(current - 10, visibleMonth.getFullYear() - 5);
    const lastYear = Math.max(current + 20, visibleMonth.getFullYear() + 5);
    return Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  }, [visibleMonth]);
  function choose(key) { onChange(key); setOpen(false); }

  return <div className="date-picker" ref={root}>
    <div className="date-picker-field">
      <button type="button" className={`date-picker-trigger ${value ? 'has-value' : ''}`} aria-label={`${label}: ${value ? formatDate(value) : 'Choose date'}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (!open) { const initial = toDate(value) || new Date(); const bounds = root.current?.getBoundingClientRect(); setOpensUp(Boolean(bounds && window.innerHeight - bounds.bottom < 340)); setVisibleMonth(new Date(initial.getFullYear(), initial.getMonth(), 1)); } setOpen(!open); }}>
        <CalendarDays size={16}/><span>{value ? formatDate(value) : 'DD/MM/YYYY'}</span>
      </button>
      {clearable && value && <button type="button" className="date-picker-clear" aria-label={`Clear ${label}`} title={`Clear ${label}`} onClick={() => onChange('')}><X size={14}/></button>}
    </div>
    {open && <div className={`date-picker-popover ${opensUp ? 'opens-up' : ''}`} role="dialog" aria-label={`Choose ${label}`}>
      <div className="date-picker-heading">
        <button type="button" className="date-picker-nav" aria-label="Previous month" onClick={() => setVisibleMonth((month) => shiftMonth(month, -1))}><ChevronLeft size={17}/></button>
        <div className="date-picker-month-year">
          <select aria-label="Month" value={visibleMonth.getMonth()} onChange={(event) => setVisibleMonth((month) => new Date(month.getFullYear(), Number(event.target.value), 1))}>{Array.from({ length: 12 }, (_, month) => <option value={month} key={month}>{new Date(2020, month, 1).toLocaleDateString('en', { month: 'long' })}</option>)}</select>
          <select aria-label="Year" value={visibleMonth.getFullYear()} onChange={(event) => setVisibleMonth((month) => new Date(Number(event.target.value), month.getMonth(), 1))}>{yearOptions.map((year) => <option value={year} key={year}>{year}</option>)}</select>
        </div>
        <button type="button" className="date-picker-nav" aria-label="Next month" onClick={() => setVisibleMonth((month) => shiftMonth(month, 1))}><ChevronRight size={17}/></button>
      </div>
      <div className="date-picker-grid date-picker-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="date-picker-grid date-picker-days">{cells.map(({ date, key, inMonth }) => {
        const today = key === localDateKey(); const isSelected = key === value;
        return <button type="button" key={key} className={`${inMonth ? '' : 'outside-month'} ${today ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`} aria-pressed={isSelected} aria-label={date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} onClick={() => choose(key)}>{date.getDate()}</button>;
      })}</div>
      <div className="date-picker-footer"><span>{value ? formatDate(value) : 'No date selected'}</span></div>
    </div>}
  </div>;
}
