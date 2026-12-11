// ==========================================================================
// TOUR PENUJAK — Role Guard Utility
// ==========================================================================

import { requireAuth } from './auth-guard.js';
import { getDashboardPathForRole } from '../services/auth-service.js';

export async function requireRole(expectedRole, loginUrl = '../auth/login.html') {
  try {
    const session = await requireAuth(loginUrl);
    if (session.role !== expectedRole) {
      window.location.replace(getDashboardPathForRole(session.role, '../'));
      throw new Error('FORBIDDEN_ROLE');
    }
    return session;
  } catch (err) {
    if (err.message === 'FIREBASE_NOT_CONFIGURED') {
      const main = document.querySelector('.dash-content') || document.body;
      main.innerHTML = `
        <div class="empty-state" style="margin:2rem;">
          <div class="empty-state-icon">&#9888;&#65039;</div>
          <h3>Konfigurasi Firebase Belum Dilengkapi</h3>
          <p>Silakan lengkapi <code>js/firebase/config.js</code> dengan kredensial Firebase project <strong>penujaktour</strong> untuk mengaktifkan dashboard.</p>
          <a href="../index.html" class="btn btn-primary" style="margin-top:1rem;">Kembali ke Beranda</a>
        </div>
      `;
    }
    throw err;
  }
}
