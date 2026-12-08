import { useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/client';
import { registerPushToken } from '../services/pushNotifications';

export default function PushRegistrationSync() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user || localStorage.getItem('taskmate.push.enabledDevice') !== 'true' || typeof Notification === 'undefined' || Notification.permission !== 'granted') return undefined;
    let active = true;
    getDoc(doc(db, 'users', user.uid, 'notificationPreferences', 'settings')).then((snapshot) => {
      if (active && snapshot.exists() && snapshot.data().enabled) return registerPushToken();
    }).catch((error) => console.warn('TaskMate push registration could not refresh:', error.message));
    return () => { active = false; };
  }, [user?.uid]);
  return null;
}
