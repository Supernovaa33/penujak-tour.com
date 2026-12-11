// ==========================================================================
// TOUR PENUJAK â€” Driver Management Service (Secondary Auth + Firestore)
// ==========================================================================

import { deleteApp, initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { createUserWithEmailAndPassword, getAuth, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db, firebaseConfig } from '../firebase/config.js';

export async function createDriverAccount({ nama, email, phone, password, vehicleId = '', vehicleName = '', licenseNumber = '', photoURL = '' }) {
  // Gunakan instance app sekunder agar sesi Admin yang sedang login tidak ter-logout
  const secondaryApp = initializeApp(firebaseConfig, `driverCreator_${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const uid = cred.user.uid;
    await updateProfile(cred.user, { displayName: nama });
    await signOut(secondaryAuth);

    await setDoc(doc(db, 'users', uid), {
      uid,
      nama,
      email,
      phone,
      role: 'driver',
      status: 'active',
      photoURL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await setDoc(doc(db, 'drivers', uid), {
      uid,
      nama,
      email,
      phone,
      photoURL,
      licenseNumber,
      vehicleId,
      vehicleName,
      availabilityStatus: 'AVAILABLE',
      accountStatus: 'active',
      completedTrips: 0,
      totalEarnings: 0,
      ratingAverage: 5.0,
      ratingCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return uid;
  } finally {
    await deleteApp(secondaryApp);
  }
}

export async function listDrivers() {
  const snap = await getDocs(collection(db, 'drivers'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function listenDrivers(callback) {
  return onSnapshot(collection(db, 'drivers'), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function getDriverById(uid) {
  const snap = await getDoc(doc(db, 'drivers', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateDriverProfile(uid, data) {
  await updateDoc(doc(db, 'drivers', uid), {
    ...data,
    updatedAt: serverTimestamp()
  });

  const userUpdates = {};
  if (data.nama !== undefined) userUpdates.nama = data.nama;
  if (data.phone !== undefined) userUpdates.phone = data.phone;
  if (data.photoURL !== undefined) userUpdates.photoURL = data.photoURL;
  if (data.accountStatus !== undefined) userUpdates.status = data.accountStatus;

  if (Object.keys(userUpdates).length > 0) {
    userUpdates.updatedAt = serverTimestamp();
    await updateDoc(doc(db, 'users', uid), userUpdates);
  }
}

export async function setDriverAvailability(uid, availabilityStatus) {
  await updateDoc(doc(db, 'drivers', uid), {
    availabilityStatus,
    updatedAt: serverTimestamp()
  });
}
