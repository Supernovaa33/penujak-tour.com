// ==========================================================================
// TOUR PENUJAK â€” Customer Management Service (Firestore)
// ==========================================================================

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';

export async function listCustomers() {
  const q = query(collection(db, 'users'), where('role', '==', 'customer'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getCustomerById(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateCustomerProfile(uid, data) {
  await updateDoc(doc(db, 'users', uid), {
    nama: data.nama,
    phone: data.phone || '',
    address: data.address || '',
    ...(data.photoURL !== undefined ? { photoURL: data.photoURL } : {}),
    updatedAt: serverTimestamp()
  });
}

export async function toggleCustomerStatus(uid, nextStatus) {
  await updateDoc(doc(db, 'users', uid), {
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
}
