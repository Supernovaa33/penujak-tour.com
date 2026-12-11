// ==========================================================================
// TOUR PENUJAK â€” Public Catalog & Formatting Service (Firestore)
// ==========================================================================

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db, isFirebaseConfigured } from '../firebase/config.js';

export function formatIDR(amount) {
  return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
}

export async function fetchCollection(name, options = {}) {
  if (!isFirebaseConfigured()) {
    return { configured: false, items: [] };
  }

  const constraints = [];
  if (options.whereField) {
    constraints.push(where(options.whereField, '==', options.whereValue));
  }
  if (options.maxItems) {
    constraints.push(limit(options.maxItems));
  }

  const q = constraints.length
    ? query(collection(db, name), ...constraints)
    : collection(db, name);

  const snap = await getDocs(q);
  return {
    configured: true,
    items: snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  };
}

export async function fetchDocumentById(collectionName, id) {
  if (!isFirebaseConfigured() || !id) return null;
  const snap = await getDoc(doc(db, collectionName, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function renderSkeletonCards(container, count = 3) {
  if (!container) return;
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card">
        <div class="skeleton" style="height:220px; border-radius:0;"></div>
        <div style="padding:1.5rem;">
          <div class="skeleton" style="height:22px; width:70%; margin-bottom:0.75rem;"></div>
          <div class="skeleton" style="height:14px; width:95%; margin-bottom:0.5rem;"></div>
          <div class="skeleton" style="height:14px; width:60%; margin-bottom:1.25rem;"></div>
          <div class="skeleton" style="height:36px; width:100%; border-radius:999px;"></div>
        </div>
      </div>
    `
    )
    .join('');
}

export function renderEmptyState(container, icon, title, desc) {
  if (!container) return;
  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">${icon}</div>
      <h3>${title}</h3>
      <p>${desc}</p>
    </div>
  `;
}
