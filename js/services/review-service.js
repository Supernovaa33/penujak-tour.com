// ==========================================================================
// TOUR PENUJAK â€” Reviews & Testimonials Service (Firestore)
// ==========================================================================

import {
  addDoc,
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
import { createNotification } from './notification-service.js';

export async function submitReview({ bookingId, bookingCode, customerId, customerName, driverId, driverName, rating, driverReview, serviceReview }) {
  const numRating = Math.min(5, Math.max(1, Number(rating || 5)));

  await addDoc(collection(db, 'reviews'), {
    bookingId,
    bookingCode,
    customerId,
    customerName,
    driverId: driverId || null,
    driverName: driverName || '',
    rating: numRating,
    driverReview: driverReview || '',
    serviceReview: serviceReview || '',
    createdAt: serverTimestamp()
  });

  // Simpan juga ke koleksi testimonials (pending approval Admin untuk tampil publik)
  await addDoc(collection(db, 'testimonials'), {
    bookingId,
    customerId,
    customerName,
    tripTitle: `Perjalanan ${bookingCode}`,
    rating: numRating,
    comment: serviceReview || driverReview,
    isPublished: false,
    createdAt: serverTimestamp()
  });

  await updateDoc(doc(db, 'bookings', bookingId), {
    hasReviewed: true,
    rating: numRating,
    updatedAt: serverTimestamp()
  });

  if (driverId) {
    const dRef = doc(db, 'drivers', driverId);
    const dSnap = await getDoc(dRef);
    if (dSnap.exists()) {
      const d = dSnap.data();
      const prevCount = Number(d.ratingCount || 0);
      const prevAvg = Number(d.ratingAverage || 5);
      const newCount = prevCount + 1;
      const newAvg = Number((((prevAvg * prevCount) + numRating) / newCount).toFixed(2));
      await updateDoc(dRef, {
        ratingCount: newCount,
        ratingAverage: newAvg,
        updatedAt: serverTimestamp()
      });
    }
  }

  await createNotification({
    targetRole: 'ADMIN',
    type: 'NEW_REVIEW',
    title: `Ulasan Baru (${numRating}â˜…) dari ${customerName}`,
    message: serviceReview || driverReview || 'Pelanggan memberikan ulasan perjalanan.',
    bookingId
  });
}

export async function listCustomerReviews(customerId) {
  const q = query(collection(db, 'reviews'), where('customerId', '==', customerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
