// ==========================================================================
// TOUR PENUJAK — Reusable Modal & Lightbox Component
// ==========================================================================

export function openModal({ title = '', bodyHtml = '', footerHtml = '' }) {
  closeModal();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop open';
  backdrop.id = 'globalModal';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  backdrop.innerHTML = `
    <div class="modal-dialog">
      <div class="modal-header">
        <h3>${title}</h3>
        <button type="button" class="modal-close" aria-label="Tutup">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  backdrop.querySelector('.modal-close').addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  document.body.appendChild(backdrop);
  return backdrop;
}

export function closeModal() {
  const existing = document.getElementById('globalModal');
  if (existing) existing.remove();
}
