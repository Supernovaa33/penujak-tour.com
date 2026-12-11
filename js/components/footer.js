// ==========================================================================
// TOUR PENUJAK — Public Footer Component
// ==========================================================================

import { getSiteSettings } from '../services/site-settings.js';
import { applyTranslations, getCurrentLang } from '../utils/i18n.js';

export async function renderFooter(basePath = '') {
  const footerRoot = document.getElementById('footer-root');
  if (!footerRoot) return;

  const settings = await getSiteSettings();
  const year = new Date().getFullYear();
  const logoSrc = settings.logoUrl || `${basePath}assets/images/logo.svg`;

  footerRoot.innerHTML = `
    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="${basePath}index.html" class="brand-logo" style="color:#FFFFFF; margin-bottom:1rem;">
              <img src="${logoSrc}" alt="${settings.brandName}">
              <div>
                <span>${settings.brandName}</span>
                <span class="brand-logo-sub" style="color:var(--color-gold);">${settings.brandTagline || 'Lombok Travel & Rental'}</span>
              </div>
            </a>
            <p data-i18n="footer.tagline" style="margin-bottom:1rem; max-width:360px;">
              Platform travel, tour, dan rental kendaraan dengan driver profesional yang berbasis di Penujak, Lombok Tengah, NTB.
            </p>
            <p style="font-size:0.86rem; color:rgba(255,255,255,0.7);">${settings.address}</p>
          </div>

          <div>
            <h4 data-i18n="footer.quickLinks">Tautan Cepat</h4>
            <ul class="footer-links">
              <li><a href="${basePath}about.html" data-i18n="nav.about">Tentang Kami</a></li>
              <li><a href="${basePath}destinations.html" data-i18n="nav.destinations">Destinasi</a></li>
              <li><a href="${basePath}gallery.html" data-i18n="nav.gallery">Galeri</a></li>
              <li><a href="${basePath}testimonials.html" data-i18n="nav.testimonials">Testimoni</a></li>
            </ul>
          </div>

          <div>
            <h4 data-i18n="footer.services">Layanan Kami</h4>
            <ul class="footer-links">
              <li><a href="${basePath}rental.html" data-i18n="nav.rental">Rental</a></li>
              <li><a href="${basePath}packages.html" data-i18n="nav.packages">Paket Wisata</a></li>
              <li><a href="${basePath}custom-trip.html" data-i18n="nav.customTrip">Custom Trip</a></li>
              <li><a href="${basePath}auth/login.html" data-i18n="nav.login">Masuk</a></li>
            </ul>
          </div>

          <div>
            <h4 data-i18n="footer.contactUs">Hubungi Kami</h4>
            <ul class="footer-links">
              <li>WhatsApp: +${settings.whatsapp}</li>
              <li>Instagram: ${settings.instagram}</li>
              <li>Email: ${settings.email}</li>
              <li><a href="${basePath}contact.html" style="color:var(--color-gold);" data-i18n="nav.contact">Kirim Pesan &rarr;</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>&copy; ${year} ${settings.brandName}. <span data-i18n="footer.rights">Hak cipta dilindungi.</span></span>
          <span>Penujak, Praya Barat, Lombok Tengah, Nusa Tenggara Barat</span>
        </div>
      </div>
    </footer>
  `;

  applyTranslations(getCurrentLang());
}

