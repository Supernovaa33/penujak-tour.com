// ==========================================================================
// TOUR PENUJAK — Public Page Initializer & Scroll Reveal
// ==========================================================================

import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { renderWhatsAppBubble } from '../components/whatsapp-bubble.js';

export function initRevealAnimations() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  els.forEach((el) => observer.observe(el));
}

export async function initPublicPage(activePage, basePath = '') {
  await Promise.all([
    renderNavbar(activePage, basePath),
    renderFooter(basePath),
    renderWhatsAppBubble()
  ]);
  initRevealAnimations();
}

