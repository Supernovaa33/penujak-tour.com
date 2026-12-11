// ==========================================================================
// TOUR PENUJAK — Public Navbar & Top Strip Component
// ==========================================================================

import { getCurrentLang, setLang, applyTranslations } from '../utils/i18n.js';
import { getSiteSettings } from '../services/site-settings.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { auth, isFirebaseConfigured } from '../firebase/config.js';
import { getDashboardPathForRole, getUserProfile } from '../services/auth-service.js';

export async function renderNavbar(activePage = 'home', basePath = '') {
  const header = document.getElementById('navbar-root');
  if (!header) return;

  const settings = await getSiteSettings();
  const currentLang = getCurrentLang();
  const logoSrc = settings.logoUrl || `${basePath}assets/images/logo.svg`;

  const links = [
    { id: 'home', href: `${basePath}index.html`, i18n: 'nav.home', label: 'Beranda' },
    { id: 'about', href: `${basePath}about.html`, i18n: 'nav.about', label: 'Tentang Kami' },
    { id: 'rental', href: `${basePath}rental.html`, i18n: 'nav.rental', label: 'Rental' },
    { id: 'destinations', href: `${basePath}destinations.html`, i18n: 'nav.destinations', label: 'Destinasi' },
    { id: 'packages', href: `${basePath}packages.html`, i18n: 'nav.packages', label: 'Paket Wisata' },
    { id: 'custom-trip', href: `${basePath}custom-trip.html`, i18n: 'nav.customTrip', label: 'Custom Trip' },
    { id: 'gallery', href: `${basePath}gallery.html`, i18n: 'nav.gallery', label: 'Galeri' },
    { id: 'testimonials', href: `${basePath}testimonials.html`, i18n: 'nav.testimonials', label: 'Testimoni' },
    { id: 'contact', href: `${basePath}contact.html`, i18n: 'nav.contact', label: 'Kontak' }
  ];

  header.innerHTML = `
    <div class="top-strip">
      <div class="container top-strip-inner">
        <div class="top-strip-items">
          <span>&#128205; <span data-i18n="topStrip.location">Penujak, Praya Barat, Lombok Tengah</span></span>
          <span>&#9993; ${settings.email}</span>
        </div>
        <div class="top-strip-highlight" data-i18n="topStrip.policy">
          Rental Resmi Dengan Driver Profesional (Tidak Lepas Kunci)
        </div>
      </div>
    </div>

    <nav class="navbar" id="mainNavbar">
      <div class="container navbar-inner">
        <a href="${basePath}index.html" class="brand-logo">
          <img src="${logoSrc}" alt="${settings.brandName}">
          <div>
            <span>${settings.brandName}</span>
            <span class="brand-logo-sub">${settings.brandTagline || 'Lombok Travel & Rental'}</span>
          </div>
        </a>

        <ul class="nav-links" id="navLinks">
          ${links
      .map(
        (l) => `
            <li>
              <a href="${l.href}" class="${activePage === l.id ? 'active' : ''}" data-i18n="${l.i18n}">${l.label}</a>
            </li>
          `
      )
      .join('')}
        </ul>

        <div class="nav-actions">
          <div class="lang-switcher" aria-label="Language Switcher">
            <button type="button" class="lang-btn ${currentLang === 'id' ? 'active' : ''}" data-lang="id">ID</button>
            <button type="button" class="lang-btn ${currentLang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
          </div>
          <a href="${basePath}auth/login.html" id="navAuthActionBtn" class="btn btn-primary btn-sm" data-i18n="nav.login">Masuk</a>
          <button type="button" class="mobile-toggle" id="mobileToggle" aria-label="Toggle Menu">&#9776;</button>
        </div>
      </div>
    </nav>
  `;

  header.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  });

  const mobileToggle = document.getElementById('mobileToggle');
  const navLinks = document.getElementById('navLinks');
  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      mobileToggle.innerHTML = isOpen ? '&times;' : '&#9776;';
    });
  }

  const mainNav = document.getElementById('mainNavbar');
  window.addEventListener('scroll', () => {
    if (mainNav) mainNav.classList.toggle('scrolled', window.scrollY > 24);
  });

  applyTranslations(currentLang);

  // Jika pengguna sedang login (terutama Admin), ubah tombol Masuk menjadi kembali ke Panel Admin / Dashboard
  if (isFirebaseConfigured()) {
    onAuthStateChanged(auth, async (user) => {
      const authBtn = document.getElementById('navAuthActionBtn');
      if (!authBtn || !user) return;
      try {
        const [tokenRes, profile] = await Promise.all([
          user.getIdTokenResult(),
          getUserProfile(user.uid)
        ]);
        if (!profile || profile.status === 'inactive') return;
        const role = tokenRes.claims?.role || profile.role || 'customer';
        authBtn.href = getDashboardPathForRole(role, basePath);
        authBtn.classList.remove('btn-primary');
        authBtn.classList.add('btn-gold');
        if (role === 'admin') {
          authBtn.setAttribute('data-i18n', 'nav.backToAdmin');
          authBtn.innerHTML = '&#9881;&#65039; <span>Panel Admin</span>';
        } else {
          authBtn.setAttribute('data-i18n', 'nav.backToDashboard');
          authBtn.textContent = 'Dashboard Saya';
        }
        applyTranslations(getCurrentLang());
      } catch {
        // Biarkan tombol default jika gagal membaca profil
      }
    });
  }
}

