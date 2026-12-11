// ==========================================================================
// TOUR PENUJAK â€” Site Settings Service (Firestore + Clean Defaults)
// ==========================================================================

import { doc, getDoc, serverTimestamp, setDoc } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db, isFirebaseConfigured } from '../firebase/config.js';

export const DEFAULT_SITE_SETTINGS = {
  brandName: 'TOUR PENUJAK',
  brandTagline: 'Lombok Travel & Rental',
  logoUrl: '',
  whatsapp: '6281234567890',
  phone: '081234567890',
  instagram: '@tourpenujak',
  email: 'info@tourpenujak.com',
  address: 'Penujak, Praya Barat, Lombok Tengah, Nusa Tenggara Barat, Indonesia',
  heroTitle: '',
  heroDesc: '',
  aboutSummary: '',
  footerText: '',
  bankName: 'Bank Mandiri',
  bankAccountNumber: '1610000000000',
  bankAccountHolder: 'TOUR PENUJAK',
  cashInstructions: 'Pembayaran tunai dapat diserahkan langsung kepada Driver resmi atau staf kantor TOUR PENUJAK saat penjemputan.',
  driverCommissionRate: 20,
  enableDpPayment: false,
  dpPercentage: 30
};

let cachedSettings = null;

export async function getSiteSettings(forceRefresh = false) {
  if (cachedSettings && !forceRefresh) return cachedSettings;

  if (!isFirebaseConfigured()) {
    cachedSettings = { ...DEFAULT_SITE_SETTINGS };
    return cachedSettings;
  }

  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'general'));
    cachedSettings = snap.exists()
      ? { ...DEFAULT_SITE_SETTINGS, ...snap.data() }
      : { ...DEFAULT_SITE_SETTINGS };
  } catch (err) {
    console.warn('Site settings fallback ke default:', err.message);
    cachedSettings = { ...DEFAULT_SITE_SETTINGS };
  }
  return cachedSettings;
}

export async function saveSiteSettings(updates) {
  await setDoc(
    doc(db, 'siteSettings', 'general'),
    {
      ...updates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  cachedSettings = null;
}
