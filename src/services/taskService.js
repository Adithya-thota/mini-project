import { addDoc, collection, deleteDoc, deleteField, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db, requireFirebase } from '../firebase/client';

export function watchTasks(uid, onData, onError) {
  requireFirebase();
  const q = query(collection(db, 'tasks'), where('userId', '==', uid));
  return onSnapshot(q, (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a,b) => (a.dueDate || '').localeCompare(b.dueDate || '') || (a.dueTime || '').localeCompare(b.dueTime || ''))), onError);
}
export async function createTask(uid, data) {
  requireFirebase();
  const values = { ...data };
  if (!values.dueTime) delete values.dueTime;
  return addDoc(collection(db, 'tasks'), { ...values, userId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function editTask(id, data) {
  requireFirebase();
  const values = { ...data };
  if (Object.hasOwn(values, 'dueTime') && !values.dueTime) values.dueTime = deleteField();
  return updateDoc(doc(db, 'tasks', id), { ...values, updatedAt: serverTimestamp() });
}
export async function removeTask(id) { requireFirebase(); return deleteDoc(doc(db, 'tasks', id)); }
