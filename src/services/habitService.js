import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db, requireFirebase } from '../firebase/client';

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
export async function editHabit(id, data) {
  requireFirebase();
  return updateDoc(doc(db, 'habits', id), { ...data, updatedAt: serverTimestamp() });
}
export async function removeHabit(id) {
  requireFirebase();
  return deleteDoc(doc(db, 'habits', id));
}
export async function saveHabitProgress(uid, habitId, date, amount, target) {
  requireFirebase();
  const id = `${habitId}_${date}`;
  const ref = doc(db, 'habitCompletions', id);
  const nextAmount = Math.max(0, amount);
  if (nextAmount === 0) return deleteDoc(ref);
  return setDoc(ref, { userId: uid, habitId, date, amount: nextAmount, completed: !target || nextAmount >= target, updatedAt: serverTimestamp() });
}
