import { adminDb, methodNotAllowed, requireUser } from '../_lib/firebaseAdmin.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const user = await requireUser(req, res);
  if (!user) return;

  const habitId = req.body?.habitId;
  if (typeof habitId !== 'string' || !habitId || habitId.length > 1500) return res.status(400).json({ error: 'The habit identifier is invalid.' });
  const habitRef = adminDb.doc(`habits/${habitId}`);
  const habit = await habitRef.get();
  if (!habit.exists || habit.data().userId !== user.uid) return res.status(404).json({ error: 'This habit is not available in your account.' });
  await habitRef.set({ active: false, deletedAt: habit.data().deletedAt || new Date(), updatedAt: new Date() }, { merge: true });
  return res.status(200).json({ ok: true });
}
