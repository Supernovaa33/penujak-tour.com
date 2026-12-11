// ==========================================================================
// TOUR PENUJAK â€” Realtime Live Chat Service (Firestore onSnapshot)
// ==========================================================================

import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { createNotification } from './notification-service.js';

export function listenChatRoomsForUser(uid, role, callback) {
  const q =
    role === 'admin'
      ? collection(db, 'chats')
      : query(collection(db, 'chats'), where('participants', 'array-contains', uid));

  return onSnapshot(q, (snap) => {
    const rooms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    rooms.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
    callback(rooms);
  });
}

export function listenMessages(bookingId, callback) {
  const q = query(
    collection(db, 'messages'),
    where('chatId', '==', bookingId),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function ensureSupportChatRoom({ customerId, customerName }) {
  const chatId = `support_${customerId}`;
  await setDoc(
    doc(db, 'chats', chatId),
    {
      bookingId: chatId,
      bookingCode: 'CS-ADMIN',
      customerId,
      customerName,
      driverId: null,
      driverName: 'Admin TOUR PENUJAK',
      participants: [customerId],
      isSupport: true,
      lastMessage: 'Chat dengan Admin',
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp()
    },
    { merge: true }
  );
  return chatId;
}

export async function sendChatMessage({ chatId, senderId, senderName, senderRole, text, recipientId = null, bookingCode = '' }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return;

  await addDoc(collection(db, 'messages'), {
    chatId,
    senderId,
    senderName,
    senderRole,
    text: cleanText,
    status: 'sent',
    createdAt: serverTimestamp()
  });

  await updateDoc(doc(db, 'chats', chatId), {
    lastMessage: cleanText,
    lastSenderRole: senderRole,
    updatedAt: serverTimestamp()
  });

  if (recipientId) {
    await createNotification({
      userId: recipientId,
      type: 'NEW_MESSAGE',
      title: `Pesan Baru dari ${senderName}`,
      message: cleanText.slice(0, 80),
      bookingId: chatId
    });
  } else if (senderRole === 'customer') {
    await createNotification({
      targetRole: 'ADMIN',
      type: 'NEW_MESSAGE',
      title: `Pesan dari ${senderName} (${bookingCode || chatId})`,
      message: cleanText.slice(0, 80),
      bookingId: chatId
    });
  }
}
