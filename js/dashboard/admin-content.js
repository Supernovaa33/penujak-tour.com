// ==========================================================================
// TOUR PENUJAK â€” Admin Content, Catalog, Settings & Reports Module
// ==========================================================================

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { showToast } from '../components/toast.js';
import { openModal, closeModal } from '../components/modal.js';
import {
  escapeHtml,
  formatDateTime,
  formatIDR,
  renderStatusBadge,
  uploadFileToStorage
} from '../utils/dashboard-utils.js';
import { getSiteSettings, saveSiteSettings } from '../services/site-settings.js';
import { buildAnalyticsReport } from '../services/report-service.js';

export async function renderAdminDestinations(root) {
  async function load() {
    const snap = await getDocs(collection(db, 'destinations'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Destinasi Wisata</h2>
        <button type="button" id="addDestBtn" class="btn btn-gold">+ Tambah Destinasi</button>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Nama Destinasi</th>
                <th>Lokasi</th>
                <th>Google Maps</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${items.length ? items.map((item) => `
                <tr>
                  <td><img src="${escapeHtml(item.imageUrl || '')}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:8px;background:#eee;"></td>
                  <td><strong>${escapeHtml(item.name)}</strong><br><small style="color:var(--color-muted-text);">${escapeHtml((item.description || '').slice(0, 65))}</small></td>
                  <td>${escapeHtml(item.location || '-')}</td>
                  <td>${item.mapsUrl ? `<a href="${escapeHtml(item.mapsUrl)}" target="_blank" class="btn btn-outline btn-sm">Maps</a>` : '-'}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-outline btn-sm edit-dest" data-id="${item.id}">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm del-dest" data-id="${item.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="5" style="text-align:center;padding:2rem;">Belum ada data destinasi.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const openForm = (existing = null) => {
      openModal({
        title: existing ? 'Edit Destinasi' : 'Tambah Destinasi',
        bodyHtml: `
          <form id="destForm">
            <div class="form-group">
              <label class="form-label">Nama Destinasi *</label>
              <input type="text" id="dName" class="form-control" required value="${escapeHtml(existing?.name || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Lokasi *</label>
              <input type="text" id="dLoc" class="form-control" required value="${escapeHtml(existing?.location || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Deskripsi *</label>
              <textarea id="dDesc" class="form-control" rows="3" required>${escapeHtml(existing?.description || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Link Google Maps</label>
              <input type="url" id="dMaps" class="form-control" value="${escapeHtml(existing?.mapsUrl || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Upload Foto (Firebase Storage)</label>
              <input type="file" id="dFile" class="form-control" accept="image/*">
            </div>
            <div class="form-group">
              <label class="form-label">Atau URL Foto</label>
              <input type="text" id="dImgUrl" class="form-control" value="${escapeHtml(existing?.imageUrl || '')}">
            </div>
            <button type="submit" id="dSaveBtn" class="btn btn-primary" style="width:100%;">Simpan Destinasi</button>
          </form>
        `
      });

      document.getElementById('destForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('dSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          let imageUrl = document.getElementById('dImgUrl').value.trim();
          const file = document.getElementById('dFile').files[0];
          if (file) imageUrl = await uploadFileToStorage(file, 'destinations');

          const payload = {
            name: document.getElementById('dName').value.trim(),
            location: document.getElementById('dLoc').value.trim(),
            description: document.getElementById('dDesc').value.trim(),
            mapsUrl: document.getElementById('dMaps').value.trim(),
            imageUrl,
            updatedAt: serverTimestamp()
          };

          if (existing) {
            await updateDoc(doc(db, 'destinations', existing.id), payload);
          } else {
            await addDoc(collection(db, 'destinations'), { ...payload, createdAt: serverTimestamp() });
          }
          closeModal();
          showToast('Destinasi berhasil disimpan.', 'success');
          load();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Simpan Destinasi';
        }
      });
    };

    document.getElementById('addDestBtn').addEventListener('click', () => openForm(null));
    root.querySelectorAll('.edit-dest').forEach((b) =>
      b.addEventListener('click', () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    root.querySelectorAll('.del-dest').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Hapus destinasi ini?')) return;
        await deleteDoc(doc(db, 'destinations', b.dataset.id));
        showToast('Destinasi dihapus.', 'success');
        load();
      })
    );
  }
  await load();
}

export async function renderAdminPackages(root) {
  async function load() {
    const snap = await getDocs(collection(db, 'tourPackages'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Paket Wisata</h2>
        <button type="button" id="addPkgBtn" class="btn btn-gold">+ Tambah Paket Wisata</button>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Judul Paket</th>
                <th>Durasi</th>
                <th>Harga</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${items.length ? items.map((p) => `
                <tr>
                  <td><img src="${escapeHtml(p.imageUrl || '')}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:8px;background:#eee;"></td>
                  <td><strong>${escapeHtml(p.title)}</strong></td>
                  <td>${escapeHtml(p.duration || '-')}</td>
                  <td>${formatIDR(p.price)}</td>
                  <td>${renderStatusBadge(p.isActive !== false ? 'ACTIVE' : 'INACTIVE')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-outline btn-sm edit-pkg" data-id="${p.id}">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm del-pkg" data-id="${p.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="6" style="text-align:center;padding:2rem;">Belum ada paket wisata.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const openForm = (existing = null) => {
      openModal({
        title: existing ? 'Edit Paket Wisata' : 'Tambah Paket Wisata',
        bodyHtml: `
          <form id="pkgForm">
            <div class="form-group">
              <label class="form-label">Judul Paket *</label>
              <input type="text" id="pTitle" class="form-control" required value="${escapeHtml(existing?.title || '')}">
            </div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Durasi *</label>
                <input type="text" id="pDur" class="form-control" required placeholder="Contoh: 3 Hari 2 Malam" value="${escapeHtml(existing?.duration || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Harga (Rp) *</label>
                <input type="number" id="pPrice" class="form-control" required min="0" value="${Number(existing?.price || 0)}">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Ringkasan *</label>
              <input type="text" id="pSummary" class="form-control" required value="${escapeHtml(existing?.summary || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Fasilitas</label>
              <input type="text" id="pFac" class="form-control" value="${escapeHtml(Array.isArray(existing?.facilities) ? existing.facilities.join(', ') : (existing?.facilities || ''))}">
            </div>
            <div class="form-group">
              <label class="form-label">Itinerary Lengkap *</label>
              <textarea id="pItin" class="form-control" rows="4" required>${escapeHtml(existing?.itinerary || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Upload Foto (Firebase Storage)</label>
              <input type="file" id="pFile" class="form-control" accept="image/*">
            </div>
            <div class="form-group">
              <label class="form-label">Atau URL Foto</label>
              <input type="text" id="pImgUrl" class="form-control" value="${escapeHtml(existing?.imageUrl || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Status Tampil</label>
              <select id="pActive" class="form-control">
                <option value="true" ${existing?.isActive !== false ? 'selected' : ''}>Aktif</option>
                <option value="false" ${existing?.isActive === false ? 'selected' : ''}>Nonaktif</option>
              </select>
            </div>
            <button type="submit" id="pSaveBtn" class="btn btn-primary" style="width:100%;">Simpan Paket</button>
          </form>
        `
      });

      document.getElementById('pkgForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('pSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          let imageUrl = document.getElementById('pImgUrl').value.trim();
          const file = document.getElementById('pFile').files[0];
          if (file) imageUrl = await uploadFileToStorage(file, 'packages');

          const payload = {
            title: document.getElementById('pTitle').value.trim(),
            duration: document.getElementById('pDur').value.trim(),
            price: Number(document.getElementById('pPrice').value),
            summary: document.getElementById('pSummary').value.trim(),
            facilities: document.getElementById('pFac').value.split(',').map((s) => s.trim()).filter(Boolean),
            itinerary: document.getElementById('pItin').value.trim(),
            imageUrl,
            isActive: document.getElementById('pActive').value === 'true',
            updatedAt: serverTimestamp()
          };

          if (existing) {
            await updateDoc(doc(db, 'tourPackages', existing.id), payload);
          } else {
            await addDoc(collection(db, 'tourPackages'), { ...payload, createdAt: serverTimestamp() });
          }
          closeModal();
          showToast('Paket wisata disimpan.', 'success');
          load();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Simpan Paket';
        }
      });
    };

    document.getElementById('addPkgBtn').addEventListener('click', () => openForm(null));
    root.querySelectorAll('.edit-pkg').forEach((b) =>
      b.addEventListener('click', () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    root.querySelectorAll('.del-pkg').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Hapus paket wisata ini?')) return;
        await deleteDoc(doc(db, 'tourPackages', b.dataset.id));
        showToast('Paket wisata dihapus.', 'success');
        load();
      })
    );
  }
  await load();
}

export async function renderAdminCustomTrips(root) {
  async function load() {
    const snap = await getDocs(collection(db, 'customTrips'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Permintaan Custom Trip</h2>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Tanggal & Peserta</th>
                <th>Destinasi & Jemput</th>
                <th>Penawaran</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${items.length ? items.map((c) => `
                <tr>
                  <td><strong>${escapeHtml(c.name)}</strong><br><small>${escapeHtml(c.phone || '-')}</small></td>
                  <td>${escapeHtml(c.travelDate || '-')}<br><small>${c.participants || 1} orang</small></td>
                  <td><strong>${escapeHtml(c.destination)}</strong><br><small>Jemput: ${escapeHtml(c.pickupLocation)}</small></td>
                  <td>${c.quotedPrice ? formatIDR(c.quotedPrice) : '-'}</td>
                  <td>${renderStatusBadge(c.status || 'PENDING_REVIEW')}</td>
                  <td>
                    <button type="button" class="btn btn-primary btn-sm quote-ct" data-id="${c.id}">Tinjau / Quote</button>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="6" style="text-align:center;padding:2rem;">Belum ada permintaan Custom Trip.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    root.querySelectorAll('.quote-ct').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items.find((x) => x.id === btn.dataset.id);
        openModal({
          title: `Tinjau Custom Trip â€” ${escapeHtml(item.name)}`,
          bodyHtml: `
            <p style="margin-bottom:0.5rem;"><strong>Permintaan Khusus:</strong> ${escapeHtml(item.specialRequest || '-')}</p>
            <p style="margin-bottom:1rem;"><strong>Catatan:</strong> ${escapeHtml(item.notes || '-')}</p>
            <form id="ctReviewForm">
              <div class="form-group">
                <label class="form-label">Penawaran Harga (Rp)</label>
                <input type="number" id="ctQuote" class="form-control" min="0" value="${Number(item.quotedPrice || 0)}">
              </div>
              <div class="form-group">
                <label class="form-label">Status</label>
                <select id="ctStatus" class="form-control">
                  <option value="PENDING_REVIEW" ${item.status === 'PENDING_REVIEW' ? 'selected' : ''}>Pending Review</option>
                  <option value="QUOTED" ${item.status === 'QUOTED' ? 'selected' : ''}>Penawaran Dikirim</option>
                  <option value="CONFIRMED" ${item.status === 'CONFIRMED' ? 'selected' : ''}>Dikonfirmasi</option>
                  <option value="REJECTED" ${item.status === 'REJECTED' ? 'selected' : ''}>Ditolak</option>
                </select>
              </div>
              <button type="submit" class="btn btn-gold" style="width:100%;">Simpan Penawaran</button>
            </form>
          `
        });
        document.getElementById('ctReviewForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await updateDoc(doc(db, 'customTrips', item.id), {
            quotedPrice: Number(document.getElementById('ctQuote').value),
            status: document.getElementById('ctStatus').value,
            updatedAt: serverTimestamp()
          });
          closeModal();
          showToast('Permintaan Custom Trip diperbarui.', 'success');
          load();
        });
      });
    });
  }
  await load();
}

export async function renderAdminGallery(root) {
  async function load() {
    const snap = await getDocs(collection(db, 'gallery'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Galeri</h2>
        <button type="button" id="addGalBtn" class="btn btn-gold">+ Upload Foto Galeri</button>
      </div>
      <div class="grid grid-3">
        ${items.length ? items.map((g) => `
          <div class="card card-static">
            <div class="card-img-wrap" style="height:200px;">
              <img src="${escapeHtml(g.imageUrl)}" alt="${escapeHtml(g.title || '')}">
              ${g.category ? `<span class="card-badge">${escapeHtml(g.category)}</span>` : ''}
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(g.title || 'Tanpa Judul')}</h3>
              <p class="card-text">${escapeHtml(g.caption || '')}</p>
              <button type="button" class="btn btn-outline btn-sm del-gal" data-id="${g.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Hapus Foto</button>
            </div>
          </div>
        `).join('') : `<div class="empty-state"><h3>Belum Ada Foto</h3><p>Tambahkan foto dokumentasi perjalanan ke Firebase Storage.</p></div>`}
      </div>
    `;

    document.getElementById('addGalBtn').addEventListener('click', () => {
      openModal({
        title: 'Tambah Foto Galeri',
        bodyHtml: `
          <form id="galForm">
            <div class="form-group">
              <label class="form-label">Judul Foto *</label>
              <input type="text" id="gTitle" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label">Kategori</label>
              <input type="text" id="gCat" class="form-control" placeholder="Mandalika / Armada / Gili">
            </div>
            <div class="form-group">
              <label class="form-label">Keterangan</label>
              <input type="text" id="gCap" class="form-control">
            </div>
            <div class="form-group">
              <label class="form-label">Pilih File Foto *</label>
              <input type="file" id="gFile" class="form-control" accept="image/*" required>
            </div>
            <button type="submit" id="gSaveBtn" class="btn btn-primary" style="width:100%;">Upload ke Galeri</button>
          </form>
        `
      });
      document.getElementById('galForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('gSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Mengunggah...';
        try {
          const file = document.getElementById('gFile').files[0];
          const imageUrl = await uploadFileToStorage(file, 'gallery');
          await addDoc(collection(db, 'gallery'), {
            title: document.getElementById('gTitle').value.trim(),
            category: document.getElementById('gCat').value.trim(),
            caption: document.getElementById('gCap').value.trim(),
            imageUrl,
            createdAt: serverTimestamp()
          });
          closeModal();
          showToast('Foto berhasil ditambahkan.', 'success');
          load();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Upload ke Galeri';
        }
      });
    });

    root.querySelectorAll('.del-gal').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Hapus foto ini dari galeri?')) return;
        await deleteDoc(doc(db, 'gallery', b.dataset.id));
        showToast('Foto dihapus.', 'success');
        load();
      })
    );
  }
  await load();
}

export async function renderAdminTestimonials(root) {
  async function load() {
    const snap = await getDocs(collection(db, 'testimonials'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Testimoni & Ulasan</h2>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pelanggan</th>
                <th>Rating</th>
                <th>Ulasan</th>
                <th>Publikasi</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${items.length ? items.map((t) => `
                <tr>
                  <td><strong>${escapeHtml(t.customerName || 'Pelanggan')}</strong><br><small>${escapeHtml(t.tripTitle || '')}</small></td>
                  <td style="color:var(--color-gold);">${'&#9733;'.repeat(t.rating || 5)}</td>
                  <td>${escapeHtml(t.comment || '')}</td>
                  <td>${renderStatusBadge(t.isPublished ? 'ACTIVE' : 'INACTIVE')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-primary btn-sm toggle-pub" data-id="${t.id}" data-pub="${Boolean(t.isPublished)}">
                        ${t.isPublished ? 'Sembunyikan' : 'Tampilkan Publik'}
                      </button>
                      <button type="button" class="btn btn-outline btn-sm del-testi" data-id="${t.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="5" style="text-align:center;padding:2rem;">Belum ada testimoni masuk.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    root.querySelectorAll('.toggle-pub').forEach((b) =>
      b.addEventListener('click', async () => {
        const nextPub = b.dataset.pub !== 'true';
        await updateDoc(doc(db, 'testimonials', b.dataset.id), { isPublished: nextPub });
        showToast(nextPub ? 'Testimoni dipublikasikan.' : 'Testimoni disembunyikan.', 'success');
        load();
      })
    );
    root.querySelectorAll('.del-testi').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Hapus testimoni ini?')) return;
        await deleteDoc(doc(db, 'testimonials', b.dataset.id));
        showToast('Testimoni dihapus.', 'success');
        load();
      })
    );
  }
  await load();
}

export async function renderAdminWebsiteContent(root) {
  const s = await getSiteSettings(true);
  const currentLogo = s.logoUrl || '../assets/images/logo.svg';

  root.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Manajemen Konten & Logo Website</h2>
        <a href="../index.html" class="btn btn-outline btn-sm">&#127760; Visit Web</a>
      </div>
      <div class="panel-body">
        <form id="webContentForm">
          <div style="display:flex;align-items:center;gap:1.25rem;padding:1rem;background:var(--color-cream);border-radius:12px;margin-bottom:1.25rem;flex-wrap:wrap;">
            <img id="wcLogoPreview" src="${escapeHtml(currentLogo)}" alt="Logo Website" style="width:64px;height:64px;border-radius:12px;object-fit:cover;background:#0D3024;border:2px solid var(--color-gold);">
            <div style="flex:1;min-width:220px;">
              <strong style="display:block;margin-bottom:0.25rem;">Logo Pojok Kiri Atas Website & Dashboard</strong>
              <small style="color:var(--color-muted-text);">Unggah gambar logo baru (PNG/JPG/SVG) atau tempel URL gambar, lalu klik Simpan.</small>
            </div>
            <button type="button" id="wcResetLogoBtn" class="btn btn-outline btn-sm">Reset Logo Default</button>
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label">Nama Website / Brand *</label>
              <input type="text" id="wcBrand" class="form-control" required value="${escapeHtml(s.brandName)}">
            </div>
            <div class="form-group">
              <label class="form-label">Tagline Brand</label>
              <input type="text" id="wcTagline" class="form-control" value="${escapeHtml(s.brandTagline)}">
            </div>
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label">Upload Logo Baru (Otomatis Terkompresi)</label>
              <input type="file" id="wcLogoFile" class="form-control" accept="image/*">
            </div>
            <div class="form-group">
              <label class="form-label">Atau URL Logo</label>
              <input type="text" id="wcLogoUrl" class="form-control" placeholder="https://..." value="${escapeHtml(s.logoUrl)}">
            </div>
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label">Nomor WhatsApp (Format 628xxx)</label>
              <input type="text" id="wcWa" class="form-control" value="${escapeHtml(s.whatsapp)}">
            </div>
            <div class="form-group">
              <label class="form-label">Nomor Telepon</label>
              <input type="text" id="wcPhone" class="form-control" value="${escapeHtml(s.phone || '')}">
            </div>
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label">Instagram</label>
              <input type="text" id="wcIg" class="form-control" value="${escapeHtml(s.instagram)}">
            </div>
            <div class="form-group">
              <label class="form-label">Email Bisnis</label>
              <input type="email" id="wcEmail" class="form-control" value="${escapeHtml(s.email)}">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Alamat Bisnis</label>
            <input type="text" id="wcAddress" class="form-control" value="${escapeHtml(s.address)}">
          </div>

          <div class="form-group">
            <label class="form-label">Judul Hero Override (Opsional)</label>
            <input type="text" id="wcHeroTitle" class="form-control" value="${escapeHtml(s.heroTitle || '')}">
          </div>

          <div class="form-group">
            <label class="form-label">Deskripsi Hero Override (Opsional)</label>
            <textarea id="wcHeroDesc" class="form-control" rows="2">${escapeHtml(s.heroDesc || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Ringkasan About Us</label>
            <textarea id="wcAbout" class="form-control" rows="3">${escapeHtml(s.aboutSummary || '')}</textarea>
          </div>

          <button type="submit" id="wcSaveBtn" class="btn btn-gold">Simpan Perubahan Website</button>
        </form>
      </div>
    </div>
  `;

  const logoFileInput = document.getElementById('wcLogoFile');
  const logoUrlInput = document.getElementById('wcLogoUrl');
  const logoPreview = document.getElementById('wcLogoPreview');

  logoFileInput.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f) logoPreview.src = URL.createObjectURL(f);
  });

  document.getElementById('wcResetLogoBtn').addEventListener('click', () => {
    logoFileInput.value = '';
    logoUrlInput.value = '';
    logoPreview.src = '../assets/images/logo.svg';
    showToast('Logo direset ke default. Klik Simpan untuk menerapkan.', 'info');
  });

  document.getElementById('webContentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('wcSaveBtn');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      let logoUrl = logoUrlInput.value.trim();
      const logoFile = logoFileInput.files[0];
      if (logoFile) logoUrl = await uploadFileToStorage(logoFile, 'site-assets');

      const brandName = document.getElementById('wcBrand').value.trim();
      await saveSiteSettings({
        brandName,
        brandTagline: document.getElementById('wcTagline').value.trim(),
        logoUrl,
        whatsapp: document.getElementById('wcWa').value.trim(),
        phone: document.getElementById('wcPhone').value.trim(),
        instagram: document.getElementById('wcIg').value.trim(),
        email: document.getElementById('wcEmail').value.trim(),
        address: document.getElementById('wcAddress').value.trim(),
        heroTitle: document.getElementById('wcHeroTitle').value.trim(),
        heroDesc: document.getElementById('wcHeroDesc').value.trim(),
        aboutSummary: document.getElementById('wcAbout').value.trim()
      });

      logoUrlInput.value = logoUrl;
      logoPreview.src = logoUrl || '../assets/images/logo.svg';
      const sidebarImg = document.querySelector('#dashSidebar .sidebar-brand img');
      const sidebarName = document.querySelector('#dashSidebar .sidebar-brand strong');
      if (sidebarImg) sidebarImg.src = logoUrl || '../assets/images/logo.svg';
      if (sidebarName) sidebarName.textContent = brandName;

      showToast('Logo & konten website berhasil disimpan!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Simpan Perubahan Website';
    }
  });
}

export async function renderAdminSettings(root, session) {
  const s = await getSiteSettings(true);
  root.innerHTML = `
    <div class="grid grid-2">
      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Pengaturan Pembayaran & Komisi Driver</h2></div>
        <div class="panel-body">
          <form id="bizSettingsForm">
            <div class="form-group">
              <label class="form-label">Nama Bank</label>
              <input type="text" id="stBank" class="form-control" value="${escapeHtml(s.bankName || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Nomor Rekening</label>
              <input type="text" id="stAccNum" class="form-control" value="${escapeHtml(s.bankAccountNumber || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Atas Nama Rekening</label>
              <input type="text" id="stAccHolder" class="form-control" value="${escapeHtml(s.bankAccountHolder || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Instruksi Pembayaran Tunai</label>
              <textarea id="stCash" class="form-control" rows="2">${escapeHtml(s.cashInstructions || '')}</textarea>
            </div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Komisi Driver (%)</label>
                <input type="number" id="stComm" class="form-control" min="0" max="100" value="${Number(s.driverCommissionRate ?? 20)}">
              </div>
              <div class="form-group">
                <label class="form-label">Persentase DP (%)</label>
                <input type="number" id="stDp" class="form-control" min="0" max="100" value="${Number(s.dpPercentage ?? 30)}">
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Simpan Pengaturan</button>
          </form>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Profil Akun Administrator</h2></div>
        <div class="panel-body">
          <p style="margin-bottom:0.6rem;"><strong>Nama:</strong> ${escapeHtml(session.profile?.nama || '-')}</p>
          <p style="margin-bottom:0.6rem;"><strong>Email:</strong> ${escapeHtml(session.user?.email || '-')}</p>
          <p style="margin-bottom:0.6rem;"><strong>Role:</strong> ${escapeHtml(session.role.toUpperCase())}</p>
          <p style="font-size:0.86rem; color:var(--color-muted-text);">Hak akses Admin dilindungi oleh Firestore Security Rules & Custom Claims.</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('bizSettingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveSiteSettings({
      bankName: document.getElementById('stBank').value.trim(),
      bankAccountNumber: document.getElementById('stAccNum').value.trim(),
      bankAccountHolder: document.getElementById('stAccHolder').value.trim(),
      cashInstructions: document.getElementById('stCash').value.trim(),
      driverCommissionRate: Number(document.getElementById('stComm').value),
      dpPercentage: Number(document.getElementById('stDp').value)
    });
    showToast('Pengaturan bisnis berhasil diperbarui.', 'success');
  });
}

export async function renderAdminReports(root) {
  let start = '';
  let end = '';

  async function load() {
    const r = await buildAnalyticsReport({ startDate: start, endDate: end });
    const monthlyEntries = Object.entries(r.monthlyCounts).sort((a, b) => a[0].localeCompare(b[0]));
    const maxCount = Math.max(1, ...monthlyEntries.map(([, c]) => c));

    const vehicleEntries = Object.entries(r.vehicleCounts).sort((a, b) => b[1] - a[1]);

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Laporan & Analitik Bisnis (Real Firestore)</h2>
        <div class="toolbar-group">
          <input type="date" id="repStart" class="form-control" style="width:auto;" value="${start}">
          <input type="date" id="repEnd" class="form-control" style="width:auto;" value="${end}">
          <button type="button" id="repFilterBtn" class="btn btn-primary btn-sm">Terapkan Filter</button>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div><div class="stat-label">Total Pendapatan (Paid)</div><div class="stat-value">${formatIDR(r.totalRevenue)}</div></div><div class="stat-icon">&#128176;</div></div>
        <div class="stat-card"><div><div class="stat-label">Via Transfer Bank</div><div class="stat-value">${formatIDR(r.transferRevenue)}</div></div><div class="stat-icon">&#127974;</div></div>
        <div class="stat-card"><div><div class="stat-label">Via Pembayaran Tunai</div><div class="stat-value">${formatIDR(r.cashRevenue)}</div></div><div class="stat-icon">&#128181;</div></div>
        <div class="stat-card"><div><div class="stat-label">Booking Selesai / Batal</div><div class="stat-value">${r.completedBookings} / ${r.cancelledBookings}</div></div><div class="stat-icon">&#128202;</div></div>
      </div>

      <div class="grid grid-2">
        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Aktivitas Booking per Bulan</h3></div>
          <div class="panel-body">
            ${monthlyEntries.length ? `
              <div class="bar-chart">
                ${monthlyEntries.map(([m, c]) => `
                  <div class="bar-col">
                    <small style="font-weight:700;">${c}</small>
                    <div class="bar-fill" style="height:${Math.round((c / maxCount) * 140)}px;"></div>
                    <span class="bar-label">${escapeHtml(m)}</span>
                  </div>
                `).join('')}
              </div>
            ` : '<p style="color:var(--color-muted-text);">Belum ada data booking pada rentang tanggal ini.</p>'}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Kendaraan Paling Sering Digunakan</h3></div>
          <div class="panel-body">
            ${vehicleEntries.length ? vehicleEntries.map(([name, cnt]) => `
              <div style="display:flex;justify-content:space-between;padding:0.55rem 0;border-bottom:1px solid var(--color-border);">
                <strong>${escapeHtml(name)}</strong>
                <span class="badge badge-gold">${cnt} booking</span>
              </div>
            `).join('') : '<p style="color:var(--color-muted-text);">Belum ada data kendaraan.</p>'}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3 class="panel-title">Performa Driver (Berdasarkan Perjalanan Selesai)</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Nama Driver</th><th>Status</th><th>Perjalanan Selesai</th><th>Rating</th><th>Total Pendapatan</th></tr>
            </thead>
            <tbody>
              ${r.topDrivers.length ? r.topDrivers.map((d) => `
                <tr>
                  <td><strong>${escapeHtml(d.nama)}</strong></td>
                  <td>${renderStatusBadge(d.availabilityStatus || 'AVAILABLE')}</td>
                  <td>${d.completedTrips || 0}</td>
                  <td>${d.ratingAverage || 5} &#9733;</td>
                  <td>${formatIDR(d.totalEarnings || 0)}</td>
                </tr>
              `).join('') : '<tr><td colspan="5" style="text-align:center;padding:1.5rem;">Belum ada data driver.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3 class="panel-title">Riwayat Transaksi Pembayaran</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Kode Booking</th><th>Customer</th><th>Metode</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr>
            </thead>
            <tbody>
              ${r.payments.length ? r.payments.map((p) => `
                <tr>
                  <td><strong>${escapeHtml(p.bookingCode)}</strong></td>
                  <td>${escapeHtml(p.customerName)}</td>
                  <td>${p.method === 'CASH' ? 'Tunai' : 'Transfer Bank'}</td>
                  <td>${formatIDR(p.amount)}</td>
                  <td>${renderStatusBadge(p.status)}</td>
                  <td>${formatDateTime(p.createdAt)}</td>
                </tr>
              `).join('') : '<tr><td colspan="6" style="text-align:center;padding:1.5rem;">Belum ada transaksi pembayaran.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('repFilterBtn').addEventListener('click', () => {
      start = document.getElementById('repStart').value;
      end = document.getElementById('repEnd').value;
      load();
    });
  }
  await load();
}
