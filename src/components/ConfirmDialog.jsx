import { useEffect } from 'react';
import { Trash2, X } from './Icons';

export default function ConfirmDialog({ title, message, busy = false, onCancel, onConfirm }) {
  useEffect(() => {
    const handleKeyDown = (event) => { if (event.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onCancel]);
  return <div className="confirm-backdrop" onMouseDown={(event)=>event.target===event.currentTarget&&!busy&&onCancel()}>
    <section className="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
      <button type="button" className="icon-button confirm-close" onClick={onCancel} disabled={busy} aria-label="Close confirmation"><X size={18}/></button>
      <span className="confirm-icon"><Trash2 size={20}/></span><span className="eyebrow">PLEASE CONFIRM</span><h2 id="confirm-title">{title}</h2><p id="confirm-message">{message}</p>
      <div className="confirm-actions"><button type="button" className="button button-secondary" onClick={onCancel} disabled={busy} autoFocus>Keep task</button><button type="button" className="button button-danger" onClick={onConfirm} disabled={busy}>{busy?'Deleting…':'Delete task'}</button></div>
    </section>
  </div>;
}
