import { Link } from 'react-router-dom';
import { BarChart3, CalendarDays, Check, CheckSquare, GraduationCap } from './Icons';

export default function AuthShowcase() {
  return <aside className="auth-story">
    <Link to="/" className="auth-brand"><span className="auth-brand-mark"><Check size={25}/></span><span className="auth-brand-copy"><b>Task<span>Mate</span></b><small>Student Task Management System</small></span></Link>
    <div className="auth-story-copy"><h1>Build consistency<br/>from your <em>1st year.</em></h1><p>Manage your tasks, stay organized, meet deadlines and keep moving toward your goals.</p>
      <ul className="auth-benefits"><li><span><CheckSquare size={16}/></span>Organize your tasks</li><li><span><BarChart3 size={16}/></span>Track your progress</li><li><span><CalendarDays size={16}/></span>Stay on top of deadlines</li></ul>
    </div>
    <div className="journey-art" role="img" aria-label="A student journey from first year habits to final year goals">
      <svg viewBox="0 0 760 360" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle cx="602" cy="90" r="48" fill="#fff0d4"/><path d="M0 214 130 164l92 38 122-90 86 42 109-94 132 112 89-49v237H0Z" fill="#ded5f8"/><path d="m0 255 122-41 91 35 131-77 98 54 139-112 89 54 90-29v221H0Z" fill="#c9b9f0"/><path d="m0 298 134-48 100 36 130-72 118 50 144-106 134 40v162H0Z" fill="#b3a0e5" opacity=".75"/>
        <path d="M168 324c72-42 101-35 130-65 33-35 16-69 64-83 45-13 99 22 127-10 23-26 19-61 82-70 49-7 69-26 91-54" fill="none" stroke="#fff7ea" strokeWidth="18" strokeLinecap="round"/><path d="M168 324c72-42 101-35 130-65 33-35 16-69 64-83 45-13 99 22 127-10 23-26 19-61 82-70 49-7 69-26 91-54" fill="none" stroke="#9679dc" strokeWidth="2" strokeDasharray="4 8"/>
        <g className="journey-sign"><path d="M274 276v54" stroke="#7562bb" strokeWidth="4"/><rect x="223" y="249" width="106" height="39" rx="8" fill="#fff" stroke="#e5ddf7"/><text x="276" y="266" textAnchor="middle">1st Year</text><text x="276" y="280" textAnchor="middle" className="journey-sub">Build habits</text></g>
        <g className="journey-sign"><path d="M387 215v47" stroke="#7562bb" strokeWidth="4"/><rect x="335" y="186" width="108" height="40" rx="8" fill="#fff" stroke="#e5ddf7"/><text x="389" y="203" textAnchor="middle">2nd Year</text><text x="389" y="217" textAnchor="middle" className="journey-sub">Stay consistent</text></g>
        <g className="journey-sign"><path d="M504 151v46" stroke="#7562bb" strokeWidth="4"/><rect x="452" y="121" width="108" height="40" rx="8" fill="#fff" stroke="#e5ddf7"/><text x="506" y="138" textAnchor="middle">3rd Year</text><text x="506" y="152" textAnchor="middle" className="journey-sub">Grow & improve</text></g>
        <g className="journey-sign"><path d="M625 91v37" stroke="#7562bb" strokeWidth="4"/><rect x="571" y="61" width="111" height="40" rx="8" fill="#fff" stroke="#e5ddf7"/><text x="626" y="78" textAnchor="middle">Final Year</text><text x="626" y="92" textAnchor="middle" className="journey-sub">Achieve your goals</text></g>
        <g transform="translate(67 170)"><path d="M31 32c-12 0-21-10-17-23 3-10 14-14 24-9 8 4 11 14 6 23-3 6-7 9-13 9Z" fill="#252048"/><circle cx="47" cy="27" r="7" fill="#ed9b7e"/><path d="M22 37c-9 2-18 12-21 28l-11 112 88 4-4-115c-2-17-11-27-24-30Z" fill="#6848bd"/><path d="M18 41c-18 6-29 25-28 43l-2 72 27 3 15-73Z" fill="#31265f"/><path d="M27 103h42l11 83H19Z" fill="#282149"/><path d="M23 180 17 211h19l10-31m17 1 5 30h18l-5-32" fill="#ed9b7e"/><path d="M-5 67c-17 0-25 15-24 38l-3 60 26 2 9-60Z" fill="#342a67"/><path d="M-15 83h25v38h-25z" rx="6" fill="#493a8b"/><path d="M31 30c7 3 14 2 19-3" stroke="#ed9b7e" strokeWidth="3" strokeLinecap="round"/></g>
        <path d="M0 342c28-18 36-8 54-18 18-10 32-5 47 12 18-15 38-9 47 10H0Zm675-3c16-21 31-20 42-7 15-18 34-16 43 2v24h-85Z" fill="#7963bb" opacity=".5"/>
      </svg>
    </div>
    <span className="auth-story-foot"><GraduationCap size={14}/> SMALL STEPS, STEADY PROGRESS</span>
  </aside>;
}
