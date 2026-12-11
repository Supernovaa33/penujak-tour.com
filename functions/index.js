// ==========================================================================
// TOUR PENUJAK — Cloud Functions (Custom Claims & Privileged Backend Ops)
// ==========================================================================

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();

/**
 * Otomatis menyinkronkan Firebase Auth Custom Claims saat dokumen users/{uid} berubah.
 * Menjamin klaim role ('admin' | 'driver' | 'customer') terverifikasi di JWT token.
 */
exports.syncUserRoleClaims = onDocumentWritten('users/{uid}', async (event) => {
  const after = event.data?.after?.data();
  if (!after) return null;

  const uid = event.params.uid;
  const role = ['admin', 'driver', 'customer'].includes(after.role) ? after.role : 'customer';
  const disabled = after.status === 'inactive' || after.status === 'suspended';

  await admin.auth().setCustomUserClaims(uid, { role, status: after.status || 'active' });
  await admin.auth().updateUser(uid, { disabled });
  return null;
});

/**
 * Endpoint tepercaya bagi Admin untuk membuat akun Driver baru dari backend.
 */
exports.createDriverByAdmin = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Hanya Admin yang dapat membuat akun Driver.');
  }

  const { nama, email, phone, password, licenseNumber = '', vehicleId = '', vehicleName = '' } = request.data || {};
  if (!nama || !email || !password) {
    throw new HttpsError('invalid-argument', 'Nama, email, dan password wajib diisi.');
  }

  const userRecord = await admin.auth().createUser({
    email,
    password,
    displayName: nama
  });

  await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'driver', status: 'active' });

  const db = admin.firestore();
  const now = admin.firestore.FieldValue.serverTimestamp();

  await db.collection('users').doc(userRecord.uid).set({
    uid: userRecord.uid,
    nama,
    email,
    phone: phone || '',
    role: 'driver',
    status: 'active',
    photoURL: '',
    createdAt: now,
    updatedAt: now
  });

  await db.collection('drivers').doc(userRecord.uid).set({
    uid: userRecord.uid,
    nama,
    email,
    phone: phone || '',
    photoURL: '',
    licenseNumber,
    vehicleId,
    vehicleName,
    availabilityStatus: 'AVAILABLE',
    accountStatus: 'active',
    completedTrips: 0,
    totalEarnings: 0,
    ratingAverage: 5.0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now
  });

  return { uid: userRecord.uid };
});
