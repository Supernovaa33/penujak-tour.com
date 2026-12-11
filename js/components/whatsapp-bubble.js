// ==========================================================================
// TOUR PENUJAK — Floating WhatsApp Bubble Component
// ==========================================================================

import { getSiteSettings } from '../services/site-settings.js';

export async function renderWhatsAppBubble() {
  if (document.querySelector('.wa-float')) return;

  const settings = await getSiteSettings();
  const waNumber = (settings.whatsapp || '6281234567890').replace(/\D/g, '');
  const message = encodeURIComponent(
    `Halo ${settings.brandName}, saya ingin bertanya mengenai layanan rental kendaraan / paket wisata di Lombok.`
  );

  const bubble = document.createElement('a');
  bubble.href = `https://wa.me/${waNumber}?text=${message}`;
  bubble.target = '_blank';
  bubble.rel = 'noopener noreferrer';
  bubble.className = 'wa-float';
  bubble.setAttribute('aria-label', 'Chat WhatsApp');
  bubble.title = 'Chat via WhatsApp';
  bubble.innerHTML = `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16.002 3C8.832 3 3 8.832 3 16c0 2.295.602 4.534 1.745 6.506L3.11 28.89l6.544-1.606A12.94 12.94 0 0 0 16.002 29C23.17 29 29 23.168 29 16S23.17 3 16.002 3zm7.584 18.296c-.318.896-1.842 1.714-2.548 1.816-.65.094-1.472.134-2.374-.152-.546-.174-1.248-.404-2.144-.79-3.77-1.628-6.23-5.43-6.418-5.682-.188-.252-1.534-2.04-1.534-3.892 0-1.852.97-2.762 1.314-3.138.344-.376.752-.47 1.002-.47.25 0 .5.002.72.014.23.012.538-.088.842.642.318.764 1.08 2.634 1.174 2.824.094.188.156.408.032.66-.126.252-.188.408-.376.628-.188.22-.396.49-.564.658-.188.188-.384.392-.166.768.22.376.976 1.61 2.096 2.608 1.44 1.284 2.654 1.682 3.03 1.87.376.188.596.156.814-.094.22-.252.94-1.096 1.19-1.472.252-.376.502-.314.846-.188.344.126 2.192 1.034 2.568 1.222.376.188.626.282.72.44.094.156.094.906-.224 1.802z"/>
    </svg>
    <span>WhatsApp</span>
  `;
  document.body.appendChild(bubble);
}

