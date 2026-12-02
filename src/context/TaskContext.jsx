import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { firebaseReady } from '../firebase/client';
import { watchTasks } from '../services/taskService';

const TaskContext = createContext(null);
export function TaskProvider({ children }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setTasks([]); setError('');
    if (!user || !firebaseReady) { setLoading(false); return undefined; }
    setLoading(true);
    return watchTasks(user.uid, (items) => { setTasks(items); setLoading(false); }, (err) => { setError(err.message); setLoading(false); });
  }, [user]);
  const value = useMemo(() => ({ tasks, loading, error }), [tasks, loading, error]);
  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}
export const useTasks = () => useContext(TaskContext);
