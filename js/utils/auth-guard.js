// ==========================================================================
// TOUR PENUJAK â€” Auth Guard Utility
// ==========================================================================

import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { auth, isFirebaseConfigured } from '../firebase/config.js';
import { getUserProfile } from '../services/auth-service.js';

export function requireAuth(loginUrl = '../auth/login.html') {
  return new Promise((resolve, reject) => {
    if (!isFirebaseConfigured()) {
      reject(new Error('FIREBASE_NOT_CONFIGURED'));
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      unsubscribe();
      if (!user) {
        window.location.replace(loginUrl);
        reject(new Error('UNAUTHENTICATED'));
        return;
      }

      try {
        const [tokenResult, profile] = await Promise.all([
          user.getIdTokenResult(),
          getUserProfile(user.uid)
        ]);

        if (!profile || profile.status === 'inactive' || profile.status === 'suspended') {
          await signOut(auth);
          window.location.replace(`${loginUrl}?error=inactive`);
          reject(new Error('ACCOUNT_INACTIVE'));
          return;
        }

        const role = tokenResult.claims?.role || profile.role || 'customer';
        resolve({ user, profile, role, claims: tokenResult.claims || {} });
      } catch (err) {
        reject(err);
      }
    });
  });
}
