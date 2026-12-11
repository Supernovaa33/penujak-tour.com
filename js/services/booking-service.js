// ==========================================================================
// TOUR PENUJAK â€” Booking & Trip Lifecycle Service (Firestore)
// ==========================================================================

import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { generateBookingCode } from '../utils/dashboard-utils.js';
import { createNotification } from './notification-service.js';

export const TRIP_STATUS_FLOW = [
  'DRIVER_ASSIGNED',
  'HEADING_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PASSENGER_PICKED_UP',
  'ON_TRIP',
  'COMPLETED'
];

const ACTIVE_BOOKING_STATUSES = new Set([
  'PENDING_APPROVAL',
  'APPROVED_WAITING_DRIVER',
  'DRIVER_ASSIGNED',
  'HEADING_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PASSENGER_PICKED_UP',
  'ON_TRIP'
]);

function datesOverlap(startA, daysA, startB, daysB) {
  const a1 = new Date(startA).setHours(0, 0, 0, 0);
  const a2 = a1 + Math.max(1, Number(daysA || 1)) * 86400000;
  const b1 = new Date(startB).setHours(0, 0, 0, 0);
  const b2 = b1 + Math.max(1, Number(daysB || 1)) * 86400000;
  return a1 < b2 && b1 < a2;
}

export async function checkVehicleScheduleConflict(vehicleId, travelDate, durationDays, excludeBookingId = null) {
  const q = query(collection(db, 'bookings'), where('vehicleId', '==', vehicleId));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    if (excludeBookingId && d.id === excludeBookingId) continue;
    const b = d.data();
    if (!ACTIVE_BOOKING_STATUSES.has(b.status)) continue;
    if (datesOverlap(travelDate, durationDays, b.travelDate, b.durationDays)) {
      return true;
    }
  }
  return false;
}

export async function checkDriverScheduleConflict(driverId, travelDate, durationDays, excludeBookingId = null) {
  const q = query(collection(db, 'bookings'), where('driverId', '==', driverId));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    if (excludeBookingId && d.id === excludeBookingId) continue;
    const b = d.data();
    if (!ACTIVE_BOOKING_STATUSES.has(b.status)) continue;
    if (datesOverlap(travelDate, durationDays, b.travelDate, b.durationDays)) {
      return true;
    }
  }
  return false;
}

export async function createBooking(payload) {
  const hasConflict = await checkVehicleScheduleConflict(
    payload.vehicleId,
    payload.travelDate,
    payload.durationDays
  );
  if (hasConflict) {
    throw new Error('Jadwal kendaraan bentrok pada tanggal yang dipilih. Silakan pilih tanggal atau unit lain.');
  }

  const bookingCode = generateBookingCode();
  const bookingRef = doc(collection(db, 'bookings'));

  await runTransaction(db, async (tx) => {
    const vehicleRef = doc(db, 'vehicles', payload.vehicleId);
    const vehicleSnap = await tx.get(vehicleRef);
    if (!vehicleSnap.exists() || vehicleSnap.data().isActive === false) {
      throw new Error('Kendaraan tidak ditemukan atau sedang nonaktif.');
    }

    const vData = vehicleSnap.data();
    const duration = Math.max(1, Number(payload.durationDays || 1));
    const estimatedPrice = Number(vData.pricePerDay || 0) * duration;

    tx.set(bookingRef, {
      bookingCode,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone || '',
      vehicleId: payload.vehicleId,
      vehicleName: vData.name,
      vehicleType: vData.type || 'car',
      vehiclePlate: vData.plateNumber || '-',
      pickupLocation: payload.pickupLocation,
      destination: payload.destination,
      travelDate: payload.travelDate,
      pickupTime: payload.pickupTime,
      durationDays: duration,
      passengers: Number(payload.passengers || 1),
      notes: payload.notes || '',
      estimatedPrice,
      finalPrice: estimatedPrice,
      driverId: null,
      driverName: null,
      driverPhone: null,
      driverPhotoURL: null,
      status: 'PENDING_APPROVAL',
      paymentStatus: 'UNPAID',
      driverIncluded: true,
      statusHistory: [
        {
          status: 'PENDING_APPROVAL',
          note: 'Permintaan booking dikirim oleh Customer',
          at: new Date().toISOString()
        }
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  });

  await createNotification({
    targetRole: 'ADMIN',
    type: 'NEW_BOOKING',
    title: `Booking Baru ${bookingCode}`,
    message: `${payload.customerName} memesan ${payload.vehicleName || 'kendaraan'} untuk ${payload.travelDate}.`,
    bookingId: bookingRef.id
  });

  await createNotification({
    userId: payload.customerId,
    type: 'BOOKING_SUBMITTED',
    title: `Booking ${bookingCode} Terkirim`,
    message: 'Permintaan booking Anda menunggu persetujuan Admin.',
    bookingId: bookingRef.id
  });

  return { id: bookingRef.id, bookingCode };
}

export async function approveBooking(bookingId, finalPrice = null, updatedSchedule = null) {
  const ref = doc(db, 'bookings', bookingId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Booking tidak ditemukan.');
  const b = snap.data();

  const targetDate = updatedSchedule?.travelDate || b.travelDate;
  const targetDuration = updatedSchedule?.durationDays || b.durationDays;

  const conflict = await checkVehicleScheduleConflict(b.vehicleId, targetDate, targetDuration, bookingId);
  if (conflict) {
    throw new Error('Konflik jadwal kendaraan terdeteksi pada tanggal tersebut.');
  }

  const priceToSave = finalPrice !== null && finalPrice !== '' ? Number(finalPrice) : b.finalPrice || b.estimatedPrice;

  await updateDoc(ref, {
    status: 'APPROVED_WAITING_DRIVER',
    finalPrice: priceToSave,
    travelDate: targetDate,
    pickupTime: updatedSchedule?.pickupTime || b.pickupTime,
    durationDays: Number(targetDuration),
    statusHistory: arrayUnion({
      status: 'APPROVED_WAITING_DRIVER',
      note: 'Disetujui Admin, menunggu penunjukan Driver',
      at: new Date().toISOString()
    }),
    updatedAt: serverTimestamp()
  });

  await createNotification({
    userId: b.customerId,
    type: 'BOOKING_APPROVED',
    title: `Booking ${b.bookingCode} Disetujui`,
    message: 'Admin menyetujui pesanan Anda dan sedang menyiapkan Driver.',
    bookingId
  });
}

export async function rejectBooking(bookingId, reason) {
  if (!reason || !reason.trim()) throw new Error('Alasan penolakan wajib diisi.');
  const ref = doc(db, 'bookings', bookingId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Booking tidak ditemukan.');
  const b = snap.data();

  await updateDoc(ref, {
    status: 'REJECTED',
    rejectionReason: reason.trim(),
    statusHistory: arrayUnion({
      status: 'REJECTED',
      note: `Ditolak Admin: ${reason.trim()}`,
      at: new Date().toISOString()
    }),
    updatedAt: serverTimestamp()
  });

  await createNotification({
    userId: b.customerId,
    type: 'BOOKING_REJECTED',
    title: `Booking ${b.bookingCode} Ditolak`,
    message: `Alasan: ${reason.trim()}`,
    bookingId
  });
}

export async function assignDriverToBooking(bookingId, driverId) {
  const bookingRef = doc(db, 'bookings', bookingId);
  const driverRef = doc(db, 'drivers', driverId);

  const [bSnap, dSnap] = await Promise.all([getDoc(bookingRef), getDoc(driverRef)]);
  if (!bSnap.exists()) throw new Error('Booking tidak ditemukan.');
  if (!dSnap.exists()) throw new Error('Driver tidak ditemukan.');

  const b = bSnap.data();
  const d = dSnap.data();

  if (d.accountStatus === 'inactive') {
    throw new Error('Akun Driver sedang dinonaktifkan.');
  }

  const driverConflict = await checkDriverScheduleConflict(driverId, b.travelDate, b.durationDays, bookingId);
  if (driverConflict) {
    throw new Error('Driver memiliki penugasan lain yang bertabrakan pada tanggal ini.');
  }

  await updateDoc(bookingRef, {
    driverId,
    driverName: d.nama,
    driverPhone: d.phone || '',
    driverPhotoURL: d.photoURL || '',
    status: 'DRIVER_ASSIGNED',
    statusHistory: arrayUnion({
      status: 'DRIVER_ASSIGNED',
      note: `Driver ${d.nama} ditugaskan oleh Admin`,
      at: new Date().toISOString()
    }),
    updatedAt: serverTimestamp()
  });

  await updateDoc(driverRef, {
    availabilityStatus: 'ASSIGNED',
    updatedAt: serverTimestamp()
  });

  // Buat ruang chat khusus bookingID ini
  await setDoc(
    doc(db, 'chats', bookingId),
    {
      bookingId,
      bookingCode: b.bookingCode,
      customerId: b.customerId,
      customerName: b.customerName,
      driverId,
      driverName: d.nama,
      participants: [b.customerId, driverId],
      lastMessage: 'Ruang chat perjalanan dibuka',
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp()
    },
    { merge: true }
  );

  await Promise.all([
    createNotification({
      userId: b.customerId,
      type: 'DRIVER_ASSIGNED',
      title: `Driver Ditugaskan (${b.bookingCode})`,
      message: `${d.nama} siap melayani perjalanan Anda.`,
      bookingId
    }),
    createNotification({
      userId: driverId,
      type: 'NEW_ASSIGNMENT',
      title: `Penugasan Baru ${b.bookingCode}`,
      message: `Jemput ${b.customerName} di ${b.pickupLocation} pada ${b.travelDate}.`,
      bookingId
    })
  ]);
}

export async function updateTripStatus(bookingId, nextStatus, commissionRate = 20) {
  const ref = doc(db, 'bookings', bookingId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Booking tidak ditemukan.');
  const b = snap.data();

  const currentIdx = TRIP_STATUS_FLOW.indexOf(b.status);
  const nextIdx = TRIP_STATUS_FLOW.indexOf(nextStatus);
  if (currentIdx === -1 || nextIdx !== currentIdx + 1) {
    throw new Error(`Transisi status tidak valid dari ${b.status} ke ${nextStatus}.`);
  }

  await updateDoc(ref, {
    status: nextStatus,
    statusHistory: arrayUnion({
      status: nextStatus,
      note: `Status diperbarui menjadi ${nextStatus}`,
      at: new Date().toISOString()
    }),
    updatedAt: serverTimestamp()
  });

  if (b.driverId) {
    let driverAvail = 'ASSIGNED';
    if (['HEADING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PASSENGER_PICKED_UP', 'ON_TRIP'].includes(nextStatus)) {
      driverAvail = 'ON_TRIP';
    } else if (nextStatus === 'COMPLETED') {
      driverAvail = 'AVAILABLE';
    }

    const driverRef = doc(db, 'drivers', b.driverId);
    const driverSnap = await getDoc(driverRef);
    const driverUpdates = {
      availabilityStatus: driverAvail,
      updatedAt: serverTimestamp()
    };

    if (nextStatus === 'COMPLETED' && driverSnap.exists()) {
      const dData = driverSnap.data();
      const total = Number(b.finalPrice || b.estimatedPrice || 0);
      const driverShare = Math.round((total * Number(commissionRate || 20)) / 100);
      driverUpdates.completedTrips = Number(dData.completedTrips || 0) + 1;
      driverUpdates.totalEarnings = Number(dData.totalEarnings || 0) + driverShare;

      await addDoc(collection(db, 'transactions'), {
        bookingId,
        bookingCode: b.bookingCode,
        customerId: b.customerId,
        driverId: b.driverId,
        grossAmount: total,
        driverCommission: driverShare,
        commissionRate: Number(commissionRate || 20),
        type: 'TRIP_COMPLETED',
        createdAt: serverTimestamp()
      });
    }

    await updateDoc(driverRef, driverUpdates);
  }

  await createNotification({
    userId: b.customerId,
    type: 'TRIP_STATUS_CHANGED',
    title: `Update Perjalanan ${b.bookingCode}`,
    message: `Status perjalanan kini: ${nextStatus.replace(/_/g, ' ')}.`,
    bookingId
  });
}

export async function requestCancelBooking(bookingId, reason, actorRole = 'customer') {
  const ref = doc(db, 'bookings', bookingId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Booking tidak ditemukan.');
  const b = snap.data();

  if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)) {
    throw new Error('Booking ini tidak dapat dibatalkan.');
  }

  await updateDoc(ref, {
    status: 'CANCELLED',
    cancellationReason: reason || 'Dibatalkan oleh Customer',
    cancelledBy: actorRole,
    statusHistory: arrayUnion({
      status: 'CANCELLED',
      note: `Dibatalkan (${actorRole}): ${reason || '-'}`,
      at: new Date().toISOString()
    }),
    updatedAt: serverTimestamp()
  });

  if (b.driverId) {
    await updateDoc(doc(db, 'drivers', b.driverId), {
      availabilityStatus: 'AVAILABLE',
      updatedAt: serverTimestamp()
    });
  }

  await createNotification({
    targetRole: 'ADMIN',
    type: 'BOOKING_CANCELLED',
    title: `Booking ${b.bookingCode} Dibatalkan`,
    message: reason || 'Pengajuan pembatalan.',
    bookingId
  });
}

export function listenAllBookings(callback) {
  const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export function listenCustomerBookings(customerId, callback) {
  const q = query(
    collection(db, 'bookings'),
    where('customerId', '==', customerId)
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    callback(items);
  });
}

export function listenDriverBookings(driverId, callback) {
  const q = query(
    collection(db, 'bookings'),
    where('driverId', '==', driverId)
  );
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    callback(items);
  });
}
