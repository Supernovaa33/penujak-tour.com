
// ==========================================================================
// TOUR PENUJAK — Firebase Configuration
// Project ID: bisnisku-54022
// ==========================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyAdwYA-njlcJ4nLtE_1kC85_vEhEtQ60Vc',
  authDomain: 'bisnisku-54022.firebaseapp.com',
  projectId: 'bisnisku-54022',
  storageBucket: 'bisnisku-54022.firebasestorage.app',
  messagingSenderId: '571643291643',
  appId: '1:571643291643:web:441c4746d4704bd93f0d5e'
};

export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    Boolean(firebaseConfig.appId) &&
    Boolean(firebaseConfig.projectId)
  );
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase Services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
