import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X } from './Icons';
import { listenForForegroundMessages } from '../services/pushNotifications';

export default function PushForegroundListener() {
  const [message, setMessage] = useState(null);
  const navigate = useNavigate();
  useEffect(() => listenForForegroundMessages((payload) => {
    setMessage({ title: payload.data?.title || 'TaskMate reminder', body: payload.data?.body || 'You have a task deadline coming up.', url: payload.data?.url || '/tasks' });
  }), []);
  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(null), 8000);
    return () => window.clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  function openReminder() {
    const target = new URL(message.url, window.location.origin);
    setMessage(null);
    if (target.origin === window.location.origin) navigate(`${target.pathname}${target.search}${target.hash}`);
  }
  return <div className="push-foreground-toast" role="status" aria-live="polite"><span className="push-foreground-icon"><Bell size={17}/></span><button className="push-foreground-copy" onClick={openReminder}><b>{message.title}</b><span>{message.body}</span></button><button className="push-foreground-close" aria-label="Dismiss notification" onClick={() => setMessage(null)}><X size={15}/></button></div>;
}
