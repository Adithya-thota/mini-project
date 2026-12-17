import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { auth, db, requireFirebase } from '../firebase/client';
import { canModifyHabitDate, habitDateKey } from '../utils/habitDates';

export function watchHabits(uid, onData, onError) {
  requireFirebase();
  return onSnapshot(query(collection(db, 'habits'), where('userId', '==', uid)), (snap) => onData(snap.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))), onError);
}

export function watchHabitCompletions(uid, onData, onError) {
  requireFirebase();
  return onSnapshot(query(collection(db, 'habitCompletions'), where('userId', '==', uid)), (snap) => onData(snap.docs.map((item) => ({ id: item.id, ...item.data() }))), onError);
}

export async function createHabit(uid, data) {
  requireFirebase();
  return addDoc(collection(db, 'habits'), { ...data, userId: uid, active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function editHabit(uid, id, data) {
  requireFirebase();
  const ref = doc(db, 'habits', id);
  const current = await getDoc(ref);
  if (!current.exists() || current.data().userId !== uid) throw new Error('This habit is not available in your account.');
  const existing = current.data();
  if (existing.active === false) throw new Error('Archived habits cannot be edited.');
  const priorDays = [...(existing.days || [])].sort((a, b) => a - b);
  const nextDays = [...(data.days || [])].sort((a, b) => a - b);
  const scheduleChanged = existing.frequency !== data.frequency || priorDays.join(',') !== nextDays.join(',');
  let scheduleHistory = existing.scheduleHistory;
  if (scheduleChanged) {
    const today = habitDateKey();
    scheduleHistory = [...(scheduleHistory || [])];
    if (!scheduleHistory.length) {
      const created = existing.createdAt?.toDate?.();
      scheduleHistory.push({ effectiveFrom: created ? habitDateKey(created) : today, frequency: existing.frequency, days: existing.days || [0, 1, 2, 3, 4, 5, 6] });
    }
    const nextSchedule = { effectiveFrom: today, frequency: data.frequency, days: data.days || [0, 1, 2, 3, 4, 5, 6] };
    if (scheduleHistory[scheduleHistory.length - 1]?.effectiveFrom === today) scheduleHistory[scheduleHistory.length - 1] = nextSchedule;
    else scheduleHistory.push(nextSchedule);
  }
  return updateDoc(ref, { ...data, ...(scheduleChanged ? { scheduleHistory } : {}), updatedAt: serverTimestamp() });
}

export async function removeHabit(uid, id) {
  requireFirebase();
  if (!auth.currentUser || auth.currentUser.uid !== uid) throw new Error('Sign in again to delete this habit.');
  const idToken = await auth.currentUser.getIdToken();
  const response = await fetch('/api/habits/delete', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ habitId: id }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not delete this habit.');
}

export async function saveHabitProgress(uid, habitId, date, amount, target) {
  requireFirebase();
  if (!canModifyHabitDate(date)) throw new Error('Habit completion can only be changed for today in Asia/Kolkata.');
  if (!Number.isInteger(amount) || amount < 0) throw new Error('Habit progress must be a non-negative whole number.');

  const habitRef = doc(db, 'habits', habitId);
  const habit = await getDoc(habitRef);
  if (!habit.exists() || habit.data().userId !== uid || habit.data().active === false) throw new Error('This habit is not available in your account.');

  const ref = doc(db, 'habitCompletions', `${habitId}_${date}`);
  if (amount === 0) {
    const existing = await getDoc(ref);
    if (!existing.exists()) return;
    const saved = existing.data();
    if (saved.userId !== uid || saved.habitId !== habitId || saved.date !== date) throw new Error('This completion record is not available in your account.');
    return deleteDoc(ref);
  }

  const safeAmount = target ? Math.min(target, amount) : Math.min(1, amount);
  return setDoc(ref, {
    userId: uid,
    habitId,
    date,
    amount: safeAmount,
    completed: !target || safeAmount >= target,
    updatedAt: serverTimestamp(),
  });
}
