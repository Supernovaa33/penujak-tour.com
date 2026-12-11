// ==========================================================================
// TOUR PENUJAK â€” Dashboard Shared Utilities, Storage Upload & Shell Helpers
// ==========================================================================

import { getDownloadURL, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js';
import { storage } from '../firebase/config.js';
import { getCurrentLang, setLang, t, applyTranslations } from './i18n.js';
import { logoutUser } from '../services/auth-service.js';
import { getSiteSettings } from '../services/site-settings.js';

export function formatIDR(amount) {
  return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
}

export function formatDateTime(ts) {
  if (!ts) return '-';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  if (Number.isNaN(date.getTime())) return String(ts);
  return date.toLocaleString(getCurrentLang() === 'en' ? 'en-US' : 'id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

export function formatDateOnly(str) {
  if (!str) return '-';
  const date = typeof str.toDate === 'function' ? str.toDate() : new Date(str);
  if (Number.isNaN(date.getTime())) return String(str);
  return date.toLocaleDateString(getCurrentLang() === 'en' ? 'en-US' : 'id-ID', {
    dateStyle: 'medium'
  });
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderStatusBadge(status) {
  const s = String(status || 'PENDING_APPROVAL').toUpperCase();
  const label = t(`status.${s}`) !== `status.${s}` ? t(`status.${s}`) : s;

  let cls = 'badge-gold';
  if (['COMPLETED', 'PAID', 'ACTIVE', 'AVAILABLE'].includes(s)) cls = 'badge-success';
  else if (['REJECTED', 'CANCELLED', 'INACTIVE', 'SUSPENDED', 'OFFLINE', 'UNPAID'].includes(s)) cls = 'badge-danger';
  else if (['PENDING_APPROVAL', 'WAITING_VERIFICATION', 'APPROVED_WAITING_DRIVER', 'ASSIGNED'].includes(s)) cls = 'badge-warning';
  else if (['DRIVER_ASSIGNED', 'HEADING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PASSENGER_PICKED_UP', 'ON_TRIP'].includes(s)) cls = 'badge-info';

  return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
}

export function compressImageToDataUrl(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToStorage(file, folderPath) {
  if (!file) throw new Error('File tidak valid.');
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `${folderPath}/${safeName}`);

  try {
    // Coba upload ke Firebase Storage dengan timeout 5 detik;
    // jika Storage belum diaktifkan (paket Spark gratis), fallback ke gambar terkompresi di Firestore.
    const uploadTask = uploadBytes(storageRef, file).then((snap) => getDownloadURL(snap.ref));
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('STORAGE_TIMEOUT')), 5000)
    );
    return await Promise.race([uploadTask, timeout]);
  } catch (err) {
    console.warn('Firebase Storage tidak tersedia (Spark plan), menggunakan kompresi gambar lokal:', err.message);
    return compressImageToDataUrl(file);
  }
}

export function generateBookingCode() {
  const now = new Date();
  const ymd = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TP-${ymd}-${rand}`;
}

export function paginateArray(items, page = 1, perPage = 10) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page: current,
    totalPages,
    totalItems: items.length
  };
}

export async function initDashboardShell({
  roleTitleKey,
  navItems,
  activeId,
  session,
  unreadCount = 0
}) {
  const settings = await getSiteSettings();
  const sidebarEl = document.getElementById('dashSidebar');
  const topbarEl = document.getElementById('dashTopbar');
  const currentLang = getCurrentLang();
  const logoSrc = settings.logoUrl || '../assets/images/logo.svg';

  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-brand">
        <img src="${logoSrc}" alt="${escapeHtml(settings.brandName)}">
        <div>
          <strong>${escapeHtml(settings.brandName)}</strong>
          <span data-i18n="${roleTitleKey}">${t(roleTitleKey)}</span>
        </div>
      </div>
      <nav class="sidebar-nav">
        ${navItems
          .map(
            (item) => `
          <a href="${item.href}" class="sidebar-link ${activeId === item.id ? 'active' : ''}">
            <span class="sidebar-icon">${item.icon}</span>
            <span data-i18n="${item.i18n}">${t(item.i18n)}</span>
            ${item.badge ? `<span class="sidebar-badge">${item.badge}</span>` : ''}
          </a>
        `
          )
          .join('')}
        <button type="button" id="sidebarLogoutBtn" class="sidebar-link sidebar-logout">
          <span class="sidebar-icon">&#128682;</span>
          <span data-i18n="common.logout">${t('common.logout')}</span>
        </button>
      </nav>
    `;

    const logoutBtn = document.getElementById('sidebarLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => logoutUser('../auth/login.html'));
    }
  }

  if (topbarEl) {
    const initials = (session.profile?.nama || session.user?.email || 'U')
      .trim()
      .charAt(0)
      .toUpperCase();

    topbarEl.innerHTML = `
      <div class="topbar-left">
        <button type="button" id="dashMenuToggle" class="dash-menu-toggle" aria-label="Toggle Menu">&#9776;</button>
        <h1 class="topbar-title" id="topbarPageTitle">${t(navItems.find((i) => i.id === activeId)?.i18n || roleTitleKey)}</h1>
      </div>
      <div class="topbar-right">
        <a href="../index.html" class="btn btn-outline btn-sm topbar-visit-btn" title="Lihat Website Publik">
          &#127760; <span class="visit-label-full" data-i18n="dash.visitWeb">${t('dash.visitWeb')}</span>
        </a>
        <div class="lang-switcher" aria-label="Language Switcher">
          <button type="button" class="lang-btn ${currentLang === 'id' ? 'active' : ''}" data-lang="id">ID</button>
          <button type="button" class="lang-btn ${currentLang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
        </div>
        <a href="notifications.html" class="topbar-notif" title="Notifications">
          &#128276;
          ${unreadCount > 0 ? `<span class="notif-dot">${unreadCount}</span>` : ''}
        </a>
        <a href="${session.role === 'admin' ? 'settings.html' : 'profile.html'}" class="topbar-user" title="Profil Saya">
          <div class="topbar-avatar">
            ${session.profile?.photoURL ? `<img src="${session.profile.photoURL}" alt="Avatar">` : initials}
          </div>
          <div class="topbar-user-info">
            <strong>${escapeHtml(session.profile?.nama || 'User')}</strong>
            <span>${escapeHtml(session.role.toUpperCase())}</span>
          </div>
        </a>
      </div>
    `;

    topbarEl.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    const toggle = document.getElementById('dashMenuToggle');
    if (toggle && sidebarEl) {
      toggle.addEventListener('click', () => {
        sidebarEl.classList.toggle('open');
      });
    }
  }

  applyTranslations(currentLang);
}
