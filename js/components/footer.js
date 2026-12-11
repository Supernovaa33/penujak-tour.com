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
  const waNumber = (settings.whatsapp || '6281234567890').replace(/\D/g, '');
  const igRaw = (settings.instagram || '@tourpenujak').trim();
  const igUrl = igRaw.startsWith('http') ? igRaw : `https://instagram.com/${igRaw.replace(/^@/, '')}`;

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
              <li>
                <a href="https://wa.me/${waNumber}" target="_blank" rel="noopener noreferrer" class="footer-contact-link" aria-label="WhatsApp">
                  <svg viewBox="0 0 32 32" fill="#25D366" aria-hidden="true">
                    <path d="M16.002 3C8.832 3 3 8.832 3 16c0 2.295.602 4.534 1.745 6.506L3.11 28.89l6.544-1.606A12.94 12.94 0 0 0 16.002 29C23.17 29 29 23.168 29 16S23.17 3 16.002 3zm7.584 18.296c-.318.896-1.842 1.714-2.548 1.816-.65.094-1.472.134-2.374-.152-.546-.174-1.248-.404-2.144-.79-3.77-1.628-6.23-5.43-6.418-5.682-.188-.252-1.534-2.04-1.534-3.892 0-1.852.97-2.762 1.314-3.138.344-.376.752-.47 1.002-.47.25 0 .5.002.72.014.23.012.538-.088.842.642.318.764 1.08 2.634 1.174 2.824.094.188.156.408.032.66-.126.252-.188.408-.376.628-.188.22-.396.49-.564.658-.188.188-.384.392-.166.768.22.376.976 1.61 2.096 2.608 1.44 1.284 2.654 1.682 3.03 1.87.376.188.596.156.814-.094.22-.252.94-1.096 1.19-1.472.252-.376.502-.314.846-.188.344.126 2.192 1.034 2.568 1.222.376.188.626.282.72.44.094.156.094.906-.224 1.802z"/>
                  </svg>
                  <span>+${waNumber}</span>
                </a>
              </li>
              <li>
                <a href="mailto:${settings.email}" class="footer-contact-link" aria-label="Email">
                  <svg viewBox="0 0 24 24" fill="none" stroke="#D5A65A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                  </svg>
                  <span>${settings.email}</span>
                </a>
              </li>
              <li><a href="${basePath}contact.html" style="color:var(--color-gold);" data-i18n="nav.contact">Kirim Pesan &rarr;</a></li>
              <li>
                <a href="${igUrl}" target="_blank" rel="noopener noreferrer" class="footer-ig-only" aria-label="Instagram" title="Instagram">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </a>
              </li>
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

