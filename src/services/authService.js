import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, requireFirebase } from '../firebase/client';

export const observeAuth = (callback, onError) => { requireFirebase(); return onAuthStateChanged(auth, callback, onError); };
export async function registerUser({ name, email, password }) {
  requireFirebase();
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(result.user, { displayName: name });
  await setDoc(doc(db, 'users', result.user.uid), { name, email, createdAt: serverTimestamp() });
  return result.user;
}
export async function loginUser(email, password) { requireFirebase(); return (await signInWithEmailAndPassword(auth, email, password)).user; }
export async function sendPasswordReset(email) { requireFirebase(); return sendPasswordResetEmail(auth, email); }
export async function logoutUser() { requireFirebase(); return signOut(auth); }
export async function changeUserName(user, name) {
  requireFirebase();
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, 'users', user.uid), { name }, { merge: true });
}
