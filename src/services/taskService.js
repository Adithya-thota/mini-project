import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db, requireFirebase } from '../firebase/client';

export function watchTasks(uid, onData, onError) {
  requireFirebase();
  const q = query(collection(db, 'tasks'), where('userId', '==', uid));
  return onSnapshot(q, (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a,b) => (a.dueDate || '').localeCompare(b.dueDate || ''))), onError);
}
export async function createTask(uid, data) {
  requireFirebase();
  return addDoc(collection(db, 'tasks'), { ...data, userId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function editTask(id, data) {
  requireFirebase();
  return updateDoc(doc(db, 'tasks', id), { ...data, updatedAt: serverTimestamp() });
}
export async function removeTask(id) { requireFirebase(); return deleteDoc(doc(db, 'tasks', id)); }
