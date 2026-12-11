// ==========================================================================
// TOUR PENUJAK â€” Authentication Service (Firebase Auth + Firestore users/{uid})
// ==========================================================================

import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { auth, db, isFirebaseConfigured } from '../firebase/config.js';

export function getDashboardPathForRole(role, basePath = '../') {
  if (role === 'admin') return `${basePath}admin/index.html`;
  if (role === 'driver') return `${basePath}driver/index.html`;
  return `${basePath}customer/index.html`;
}

export async function getUserProfile(uid) {
  if (!uid || !isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function registerCustomer({ nama, email, phone, password }) {
  if (!isFirebaseConfigured()) {
    throw new Error('Konfigurasi Firebase belum dilengkapi pada js/firebase/config.js.');
  }

  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const user = credential.user;

  await updateProfile(user, { displayName: nama });

  // Registrasi publik SELALU memaksa role 'customer' dan status 'active'
  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    nama,
    email,
    phone,
    role: 'customer',
    status: 'active',
    photoURL: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  return { user, role: 'customer' };
}

export async function loginUser(email, password) {
  if (!isFirebaseConfigured()) {
    throw new Error('Konfigurasi Firebase belum dilengkapi pada js/firebase/config.js.');
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);
  const user = credential.user;
  const tokenResult = await user.getIdTokenResult();
  let profile = await getUserProfile(user.uid);

  // Jika akun sudah ada di Firebase Auth namun dokumen users/{uid} belum ada
  // (misalnya dibuat dari Console atau gagal tulis sebelumnya), buat profil customer otomatis.
  if (!profile) {
    const fallbackProfile = {
      uid: user.uid,
      nama: user.displayName || email.split('@')[0],
      email: user.email || email,
      phone: '',
      role: 'customer',
      status: 'active',
      photoURL: user.photoURL || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(db, 'users', user.uid), fallbackProfile);
    profile = { id: user.uid, ...fallbackProfile };
  }

  if (profile.status === 'inactive' || profile.status === 'suspended') {
    await signOut(auth);
    throw new Error('Akun Anda telah dinonaktifkan. Silakan hubungi Admin TOUR PENUJAK.');
  }

  // Prioritaskan Custom Claim jika sudah diatur backend, fallback ke profil Firestore
  const role = tokenResult.claims?.role || profile.role || 'customer';
  return { user, profile, role };
}

export async function requestPasswordReset(email) {
  if (!isFirebaseConfigured()) {
    throw new Error('Konfigurasi Firebase belum dilengkapi pada js/firebase/config.js.');
  }
  await sendPasswordResetEmail(auth, email);
}

export async function logoutUser(redirectPath = '../auth/login.html') {
  await signOut(auth);
  window.location.href = redirectPath;
}
