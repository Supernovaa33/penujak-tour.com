// ==========================================================================
// TOUR PENUJAK â€” Realtime Notification Service (Firestore)
// ==========================================================================

import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';

export async function createNotification({ userId = null, targetRole = null, type = 'INFO', title, message, bookingId = null }) {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId,
      targetRole,
      type,
      title,
      message,
      bookingId,
      isRead: false,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('Gagal membuat notifikasi:', err.message);
  }
}

export function listenNotifications(uid, role, callback) {
  const q =
    role === 'admin'
      ? query(collection(db, 'notifications'), where('targetRole', '==', 'ADMIN'))
      : query(collection(db, 'notifications'), where('userId', '==', uid));

  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    callback(list);
  });
}

export async function markNotificationRead(notificationId) {
  await updateDoc(doc(db, 'notifications', notificationId), {
    isRead: true
  });
}
