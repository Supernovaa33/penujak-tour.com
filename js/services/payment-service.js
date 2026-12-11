// ==========================================================================
// TOUR PENUJAK â€” Payment Service (Bank Transfer + Cash + Admin Verification)
// ==========================================================================

import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { uploadFileToStorage } from '../utils/dashboard-utils.js';
import { createNotification } from './notification-service.js';

export async function submitPayment({ bookingId, bookingCode, customerId, customerName, amount, method, proofFile, note = '' }) {
  let proofUrl = '';
  if (method === 'BANK_TRANSFER') {
    if (!proofFile) throw new Error('Bukti transfer wajib diunggah untuk metode Transfer Bank.');
    proofUrl = await uploadFileToStorage(proofFile, `payment-proofs/${bookingId}`);
  }

  const paymentDoc = await addDoc(collection(db, 'payments'), {
    bookingId,
    bookingCode,
    customerId,
    customerName,
    amount: Number(amount || 0),
    method, // BANK_TRANSFER | CASH
    proofUrl,
    note,
    status: 'WAITING_VERIFICATION',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await updateDoc(doc(db, 'bookings', bookingId), {
    paymentStatus: 'WAITING_VERIFICATION',
    paymentMethod: method,
    updatedAt: serverTimestamp()
  });

  await createNotification({
    targetRole: 'ADMIN',
    type: 'PAYMENT_SUBMITTED',
    title: `Pembayaran Baru (${bookingCode})`,
    message: `${customerName} mengajukan pembayaran ${method === 'CASH' ? 'Tunai' : 'Transfer Bank'} sebesar Rp ${Number(amount).toLocaleString('id-ID')}.`,
    bookingId
  });

  return paymentDoc.id;
}

export async function verifyPayment(paymentId, nextStatus, adminNote = '') {
  if (!['PAID', 'REJECTED', 'REFUNDED'].includes(nextStatus)) {
    throw new Error('Status pembayaran tidak valid.');
  }

  const pRef = doc(db, 'payments', paymentId);
  const pSnap = await getDoc(pRef);
  if (!pSnap.exists()) throw new Error('Data pembayaran tidak ditemukan.');
  const p = pSnap.data();

  await updateDoc(pRef, {
    status: nextStatus,
    adminNote,
    verifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await updateDoc(doc(db, 'bookings', p.bookingId), {
    paymentStatus: nextStatus,
    updatedAt: serverTimestamp()
  });

  await createNotification({
    userId: p.customerId,
    type: 'PAYMENT_VERIFIED',
    title: `Status Pembayaran ${p.bookingCode}`,
    message:
      nextStatus === 'PAID'
        ? 'Pembayaran Anda telah dikonfirmasi LUNAS oleh Admin.'
        : `Status pembayaran diperbarui menjadi ${nextStatus}. ${adminNote}`,
    bookingId: p.bookingId
  });
}

export function listenAllPayments(callback) {
  return onSnapshot(collection(db, 'payments'), (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    callback(items);
  });
}

export function listenCustomerPayments(customerId, callback) {
  const q = query(collection(db, 'payments'), where('customerId', '==', customerId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    callback(items);
  });
}
