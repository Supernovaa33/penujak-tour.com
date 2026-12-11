// ==========================================================================
// TOUR PENUJAK â€” Admin Dashboard Main Controller
// ==========================================================================

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { requireRole } from '../utils/role-guard.js';
import {
  escapeHtml,
  formatDateTime,
  formatIDR,
  initDashboardShell,
  paginateArray,
  renderStatusBadge,
  uploadFileToStorage
} from '../utils/dashboard-utils.js';
import { showToast } from '../components/toast.js';
import { openModal, closeModal } from '../components/modal.js';
import {
  approveBooking,
  assignDriverToBooking,
  listenAllBookings,
  rejectBooking,
  TRIP_STATUS_FLOW,
  updateTripStatus
} from '../services/booking-service.js';
import { listCustomers, toggleCustomerStatus, updateCustomerProfile } from '../services/customer-service.js';
import { createDriverAccount, listDrivers, updateDriverProfile } from '../services/driver-service.js';
import { listenAllPayments, verifyPayment } from '../services/payment-service.js';
import { listenChatRoomsForUser, listenMessages, sendChatMessage } from '../services/chat-service.js';
import { listenNotifications, markNotificationRead } from '../services/notification-service.js';
import { buildAnalyticsReport } from '../services/report-service.js';
import { getSiteSettings } from '../services/site-settings.js';
import {
  renderAdminCustomTrips,
  renderAdminDestinations,
  renderAdminGallery,
  renderAdminPackages,
  renderAdminReports,
  renderAdminSettings,
  renderAdminTestimonials,
  renderAdminWebsiteContent
} from './admin-content.js';

export const ADMIN_NAV_ITEMS = [
  { id: 'overview', href: 'index.html', icon: '&#128202;', i18n: 'dash.overview' },
  { id: 'bookings', href: 'bookings.html', icon: '&#128197;', i18n: 'dash.bookings' },
  { id: 'customers', href: 'customers.html', icon: '&#128101;', i18n: 'dash.customers' },
  { id: 'drivers', href: 'drivers.html', icon: '&#128104;&#8205;&#9992;&#65039;', i18n: 'dash.drivers' },
  { id: 'vehicles', href: 'vehicles.html', icon: '&#128663;', i18n: 'dash.vehicles' },
  { id: 'destinations', href: 'destinations.html', icon: '&#127965;', i18n: 'dash.destinations' },
  { id: 'packages', href: 'packages.html', icon: '&#127796;', i18n: 'dash.packages' },
  { id: 'custom-trips', href: 'custom-trips.html', icon: '&#128506;&#65039;', i18n: 'dash.customTrips' },
  { id: 'payments', href: 'payments.html', icon: '&#128179;', i18n: 'dash.payments' },
  { id: 'chat', href: 'chat.html', icon: '&#128172;', i18n: 'dash.liveChat' },
  { id: 'gallery', href: 'gallery.html', icon: '&#128247;', i18n: 'dash.gallery' },
  { id: 'testimonials', href: 'testimonials.html', icon: '&#11088;', i18n: 'dash.testimonials' },
  { id: 'notifications', href: 'notifications.html', icon: '&#128276;', i18n: 'dash.notifications' },
  { id: 'website-content', href: 'website-content.html', icon: '&#127760;', i18n: 'dash.websiteContent' },
  { id: 'reports', href: 'reports.html', icon: '&#128200;', i18n: 'dash.reports' },
  { id: 'settings', href: 'settings.html', icon: '&#9881;&#65039;', i18n: 'dash.settings' }
];

export async function initAdminPage(pageId) {
  const session = await requireRole('admin');
  const root = document.getElementById('adminMain');

  let unreadNotifs = 0;
  listenNotifications(session.user.uid, 'admin', (list) => {
    unreadNotifs = list.filter((n) => !n.isRead).length;
    const badgeEl = document.querySelector('.topbar-notif');
    if (badgeEl) {
      badgeEl.innerHTML = `&#128276;${unreadNotifs > 0 ? `<span class="notif-dot">${unreadNotifs}</span>` : ''}`;
    }
  });

  await initDashboardShell({
    roleTitleKey: 'dash.adminPanel',
    navItems: ADMIN_NAV_ITEMS,
    activeId: pageId,
    session,
    unreadCount: unreadNotifs
  });

  switch (pageId) {
    case 'overview':
      return renderOverview(root);
    case 'bookings':
      return renderBookings(root);
    case 'customers':
      return renderCustomers(root);
    case 'drivers':
      return renderDrivers(root);
    case 'vehicles':
      return renderVehicles(root);
    case 'destinations':
      return renderAdminDestinations(root);
    case 'packages':
      return renderAdminPackages(root);
    case 'custom-trips':
      return renderAdminCustomTrips(root);
    case 'payments':
      return renderPayments(root);
    case 'chat':
      return renderChat(root, session);
    case 'gallery':
      return renderAdminGallery(root);
    case 'testimonials':
      return renderAdminTestimonials(root);
    case 'notifications':
      return renderNotifications(root, session);
    case 'website-content':
      return renderAdminWebsiteContent(root);
    case 'reports':
      return renderAdminReports(root);
    case 'settings':
      return renderAdminSettings(root, session);
    default:
      return renderOverview(root);
  }
}

async function renderOverview(root) {
  const report = await buildAnalyticsReport();
  const recentBookings = [...report.bookings]
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
    .slice(0, 6);
  const monthlyEntries = Object.entries(report.monthlyCounts).sort((a, b) => a[0].localeCompare(b[0]));
  const maxBar = Math.max(1, ...monthlyEntries.map(([, c]) => c));

  root.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div><div class="stat-label">Total Customer</div><div class="stat-value">${report.totalCustomers}</div></div><div class="stat-icon">&#128101;</div></div>
      <div class="stat-card"><div><div class="stat-label">Total Driver (${report.availableDrivers} Ready)</div><div class="stat-value">${report.totalDrivers}</div></div><div class="stat-icon">&#128104;&#8205;&#9992;&#65039;</div></div>
      <div class="stat-card"><div><div class="stat-label">Total Kendaraan</div><div class="stat-value">${report.totalVehicles}</div></div><div class="stat-icon">&#128663;</div></div>
      <div class="stat-card"><div><div class="stat-label">Total Booking</div><div class="stat-value">${report.totalBookings}</div></div><div class="stat-icon">&#128197;</div></div>
      <div class="stat-card"><div><div class="stat-label">Menunggu Persetujuan</div><div class="stat-value">${report.pendingBookings}</div></div><div class="stat-icon">&#9203;</div></div>
      <div class="stat-card"><div><div class="stat-label">Disetujui / Berjalan</div><div class="stat-value">${report.approvedBookings + report.ongoingBookings}</div></div><div class="stat-icon">&#128664;</div></div>
      <div class="stat-card"><div><div class="stat-label">Selesai / Batal</div><div class="stat-value">${report.completedBookings} / ${report.cancelledBookings}</div></div><div class="stat-icon">&#9989;</div></div>
      <div class="stat-card"><div><div class="stat-label">Total Pendapatan</div><div class="stat-value">${formatIDR(report.totalRevenue)}</div></div><div class="stat-icon">&#128176;</div></div>
    </div>

    <div class="grid grid-2">
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Grafik Aktivitas Booking</h2>
          <a href="reports.html" class="btn btn-outline btn-sm">Detail Laporan</a>
        </div>
        <div class="panel-body">
          ${monthlyEntries.length ? `
            <div class="bar-chart">
              ${monthlyEntries.map(([m, c]) => `
                <div class="bar-col">
                  <small style="font-weight:700;">${c}</small>
                  <div class="bar-fill" style="height:${Math.round((c / maxBar) * 140)}px;"></div>
                  <span class="bar-label">${escapeHtml(m)}</span>
                </div>
              `).join('')}
            </div>
          ` : '<p style="color:var(--color-muted-text);">Belum ada data booking untuk grafik.</p>'}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Ringkasan Pembayaran & Operasional</h2>
          <a href="payments.html" class="btn btn-outline btn-sm">Verifikasi (${report.pendingPaymentsCount})</a>
        </div>
        <div class="panel-body" style="display:grid;gap:0.75rem;">
          <div style="display:flex;justify-content:space-between;padding:0.65rem;background:var(--color-cream);border-radius:10px;">
            <span>Pendapatan Transfer Bank</span><strong>${formatIDR(report.transferRevenue)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:0.65rem;background:var(--color-cream);border-radius:10px;">
            <span>Pendapatan Pembayaran Tunai</span><strong>${formatIDR(report.cashRevenue)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:0.65rem;background:var(--color-cream);border-radius:10px;">
            <span>Pembayaran Menunggu Verifikasi</span><strong>${report.pendingPaymentsCount} transaksi</strong>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Booking Terbaru</h2>
        <a href="bookings.html" class="btn btn-primary btn-sm">Kelola Semua Booking</a>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Kode</th><th>Customer</th><th>Kendaraan</th><th>Tanggal</th><th>Driver</th><th>Total</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${recentBookings.length ? recentBookings.map((b) => `
              <tr>
                <td><strong>${escapeHtml(b.bookingCode)}</strong></td>
                <td>${escapeHtml(b.customerName)}</td>
                <td>${escapeHtml(b.vehicleName)}</td>
                <td>${escapeHtml(b.travelDate)} (${b.durationDays}h)</td>
                <td>${escapeHtml(b.driverName || 'Belum Ditunjuk')}</td>
                <td>${formatIDR(b.finalPrice || b.estimatedPrice)}</td>
                <td>${renderStatusBadge(b.status)}</td>
              </tr>
            `).join('') : '<tr><td colspan="7" style="text-align:center;padding:2rem;">Belum ada booking masuk.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function renderBookings(root) {
  let allBookings = [];
  let search = '';
  let statusFilter = 'ALL';
  let currentPage = 1;
  const drivers = await listDrivers();
  const settings = await getSiteSettings();

  root.innerHTML = `
    <div class="toolbar">
      <h2 style="font-size:1.35rem;">Manajemen Booking (Realtime)</h2>
      <div class="toolbar-group">
        <input type="text" id="bkSearch" class="form-control" style="width:230px;" placeholder="Cari kode / customer / kendaraan...">
        <select id="bkFilter" class="form-control" style="width:210px;">
          <option value="ALL">Semua Status</option>
          <option value="PENDING_APPROVAL">Menunggu Persetujuan</option>
          <option value="APPROVED_WAITING_DRIVER">Menunggu Driver</option>
          <option value="DRIVER_ASSIGNED">Driver Ditugaskan</option>
          <option value="ON_TRIP">Dalam Perjalanan</option>
          <option value="COMPLETED">Selesai</option>
          <option value="REJECTED">Ditolak</option>
          <option value="CANCELLED">Dibatalkan</option>
        </select>
      </div>
    </div>
    <div class="panel">
      <div class="table-wrap" id="bkTableWrap"></div>
      <div class="pagination" id="bkPagination"></div>
    </div>
  `;

  function draw() {
    const filtered = allBookings.filter((b) => {
      const kw = search.toLowerCase();
      const matchSearch = !kw ||
        (b.bookingCode || '').toLowerCase().includes(kw) ||
        (b.customerName || '').toLowerCase().includes(kw) ||
        (b.vehicleName || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
      return matchSearch && matchStatus;
    });

    const paged = paginateArray(filtered, currentPage, 10);
    const wrap = document.getElementById('bkTableWrap');
    const pag = document.getElementById('bkPagination');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Kode</th>
            <th>Customer</th>
            <th>Kendaraan & Rute</th>
            <th>Jadwal</th>
            <th>Driver</th>
            <th>Harga & Bayar</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${paged.items.length ? paged.items.map((b) => `
            <tr>
              <td><strong>${escapeHtml(b.bookingCode)}</strong></td>
              <td>${escapeHtml(b.customerName)}<br><small>${escapeHtml(b.customerPhone || '-')}</small></td>
              <td><strong>${escapeHtml(b.vehicleName)}</strong><br><small>${escapeHtml(b.pickupLocation)} &rarr; ${escapeHtml(b.destination)}</small></td>
              <td>${escapeHtml(b.travelDate)} (${escapeHtml(b.pickupTime || '-')})<br><small>${b.durationDays} hari &bull; ${b.passengers || 1} org</small></td>
              <td>${escapeHtml(b.driverName || 'Belum ada')}</td>
              <td>${formatIDR(b.finalPrice || b.estimatedPrice)}<br>${renderStatusBadge(b.paymentStatus || 'UNPAID')}</td>
              <td>${renderStatusBadge(b.status)}</td>
              <td>
                <button type="button" class="btn btn-primary btn-sm manage-bk-btn" data-id="${b.id}">Kelola</button>
              </td>
            </tr>
          `).join('') : '<tr><td colspan="8" style="text-align:center;padding:2rem;">Tidak ada data booking.</td></tr>'}
        </tbody>
      </table>
    `;

    pag.innerHTML = `
      <span style="margin-right:auto;font-size:0.84rem;color:var(--color-muted-text);">Hal ${paged.page} dari ${paged.totalPages} (${paged.totalItems} booking)</span>
      <button type="button" class="btn btn-outline btn-sm" id="bkPrev" ${paged.page <= 1 ? 'disabled' : ''}>&laquo; Prev</button>
      <button type="button" class="btn btn-outline btn-sm" id="bkNext" ${paged.page >= paged.totalPages ? 'disabled' : ''}>Next &raquo;</button>
    `;

    document.getElementById('bkPrev').addEventListener('click', () => { currentPage--; draw(); });
    document.getElementById('bkNext').addEventListener('click', () => { currentPage++; draw(); });

    wrap.querySelectorAll('.manage-bk-btn').forEach((btn) => {
      btn.addEventListener('click', () => openBookingModal(allBookings.find((x) => x.id === btn.dataset.id)));
    });
  }

  function openBookingModal(b) {
    if (!b) return;
    const availDrivers = drivers.filter((d) => d.accountStatus !== 'inactive');

    openModal({
      title: `Kelola Booking ${escapeHtml(b.bookingCode)}`,
      bodyHtml: `
        <div style="display:grid;gap:0.45rem;font-size:0.92rem;margin-bottom:1rem;background:var(--color-cream);padding:1rem;border-radius:12px;">
          <div><strong>Customer:</strong> ${escapeHtml(b.customerName)} (${escapeHtml(b.customerPhone || '-')})</div>
          <div><strong>Kendaraan:</strong> ${escapeHtml(b.vehicleName)} (${escapeHtml(b.vehiclePlate || '-')})</div>
          <div><strong>Jemput &rarr; Tujuan:</strong> ${escapeHtml(b.pickupLocation)} &rarr; ${escapeHtml(b.destination)}</div>
          <div><strong>Jadwal:</strong> ${escapeHtml(b.travelDate)} jam ${escapeHtml(b.pickupTime || '-')} (${b.durationDays} hari)</div>
          <div><strong>Catatan:</strong> ${escapeHtml(b.notes || '-')}</div>
          <div><strong>Status Saat Ini:</strong> ${renderStatusBadge(b.status)}</div>
        </div>

        ${b.status === 'PENDING_APPROVAL' ? `
          <form id="approveForm" style="margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--color-border);">
            <h4 style="margin-bottom:0.5rem;">1. Persetujuan & Harga Akhir</h4>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Harga Akhir (Rp)</label>
                <input type="number" id="appPrice" class="form-control" value="${Number(b.finalPrice || b.estimatedPrice)}">
              </div>
              <div class="form-group">
                <label class="form-label">Ubah Tanggal (Opsional)</label>
                <input type="date" id="appDate" class="form-control" value="${escapeHtml(b.travelDate)}">
              </div>
            </div>
            <div style="display:flex;gap:0.5rem;">
              <button type="submit" class="btn btn-gold">Setujui Booking (Approve)</button>
              <button type="button" id="rejectTriggerBtn" class="btn btn-outline" style="border-color:var(--color-danger);color:var(--color-danger);">Tolak (Reject)</button>
            </div>
          </form>
        ` : ''}

        ${['APPROVED_WAITING_DRIVER', 'DRIVER_ASSIGNED'].includes(b.status) ? `
          <form id="assignDriverForm" style="margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--color-border);">
            <h4 style="margin-bottom:0.5rem;">2. Tunjuk Driver</h4>
            <div class="form-group">
              <label class="form-label">Pilih Driver Tersedia</label>
              <select id="assignDriverSel" class="form-control" required>
                <option value="">-- Pilih Driver --</option>
                ${availDrivers.map((d) => `
                  <option value="${d.id}" ${b.driverId === d.id ? 'selected' : ''}>
                    ${escapeHtml(d.nama)} (${escapeHtml(d.availabilityStatus || 'AVAILABLE')}) - ${escapeHtml(d.vehicleName || 'Umum')}
                  </option>
                `).join('')}
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Tetapkan Driver</button>
          </form>
        ` : ''}

        ${TRIP_STATUS_FLOW.includes(b.status) && b.status !== 'COMPLETED' ? `
          <div style="margin-bottom:1rem;">
            <h4 style="margin-bottom:0.5rem;">3. Perbarui Status Perjalanan</h4>
            <button type="button" id="advanceTripBtn" class="btn btn-primary btn-sm">
              Lanjutkan ke: ${TRIP_STATUS_FLOW[TRIP_STATUS_FLOW.indexOf(b.status) + 1].replace(/_/g, ' ')}
            </button>
          </div>
        ` : ''}

        <div>
          <h4 style="margin-bottom:0.4rem;">Riwayat Status</h4>
          <ul style="font-size:0.84rem;color:var(--color-muted-text);display:grid;gap:0.25rem;">
            ${(b.statusHistory || []).map((h) => `<li>&bull; <strong>${escapeHtml(h.status)}</strong> â€” ${escapeHtml(h.note || '')}</li>`).join('')}
          </ul>
        </div>
      `
    });

    const appForm = document.getElementById('approveForm');
    if (appForm) {
      appForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await approveBooking(b.id, document.getElementById('appPrice').value, {
            travelDate: document.getElementById('appDate').value
          });
          closeModal();
          showToast('Booking disetujui! Silakan tunjuk Driver.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      document.getElementById('rejectTriggerBtn').addEventListener('click', async () => {
        const reason = prompt('Masukkan alasan penolakan booking:');
        if (!reason) return;
        try {
          await rejectBooking(b.id, reason);
          closeModal();
          showToast('Booking telah ditolak.', 'info');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    const assignForm = document.getElementById('assignDriverForm');
    if (assignForm) {
      assignForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const driverId = document.getElementById('assignDriverSel').value;
        if (!driverId) return;
        try {
          await assignDriverToBooking(b.id, driverId);
          closeModal();
          showToast('Driver berhasil ditugaskan! Customer & Driver terhubung.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    const advBtn = document.getElementById('advanceTripBtn');
    if (advBtn) {
      advBtn.addEventListener('click', async () => {
        const next = TRIP_STATUS_FLOW[TRIP_STATUS_FLOW.indexOf(b.status) + 1];
        try {
          await updateTripStatus(b.id, next, settings.driverCommissionRate || 20);
          closeModal();
          showToast(`Status perjalanan diperbarui ke ${next}`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  document.getElementById('bkSearch').addEventListener('input', (e) => {
    search = e.target.value;
    currentPage = 1;
    draw();
  });
  document.getElementById('bkFilter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    currentPage = 1;
    draw();
  });

  listenAllBookings((list) => {
    allBookings = list;
    draw();
  });
}

async function renderCustomers(root) {
  let customers = await listCustomers();
  let search = '';

  function draw() {
    const filtered = customers.filter((c) => {
      const kw = search.toLowerCase();
      return !kw || (c.nama || '').toLowerCase().includes(kw) || (c.email || '').toLowerCase().includes(kw);
    });

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Customer (${customers.length})</h2>
        <input type="text" id="custSearch" class="form-control" style="width:260px;" placeholder="Cari nama / email..." value="${escapeHtml(search)}">
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Nama</th><th>Email</th><th>Telepon</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map((c) => `
                <tr>
                  <td><strong>${escapeHtml(c.nama)}</strong></td>
                  <td>${escapeHtml(c.email)}</td>
                  <td>${escapeHtml(c.phone || '-')}</td>
                  <td>${renderStatusBadge(c.status === 'inactive' ? 'INACTIVE' : 'ACTIVE')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-outline btn-sm detail-cust" data-id="${c.id}">Riwayat & Edit</button>
                      <button type="button" class="btn btn-primary btn-sm toggle-cust" data-id="${c.id}" data-status="${c.status || 'active'}">
                        ${c.status === 'inactive' ? 'Aktifkan' : 'Nonaktifkan'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="5" style="text-align:center;padding:2rem;">Belum ada customer terdaftar.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('custSearch').addEventListener('input', (e) => {
      search = e.target.value;
      draw();
    });

    root.querySelectorAll('.toggle-cust').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.status === 'inactive' ? 'active' : 'inactive';
        await toggleCustomerStatus(btn.dataset.id, next);
        showToast(`Status customer diubah menjadi ${next}.`, 'success');
        customers = await listCustomers();
        draw();
      });
    });

    root.querySelectorAll('.detail-cust').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const c = customers.find((x) => x.id === btn.dataset.id);
        const [bSnap, pSnap, rSnap] = await Promise.all([
          getDocs(query(collection(db, 'bookings'), where('customerId', '==', c.id))),
          getDocs(query(collection(db, 'payments'), where('customerId', '==', c.id))),
          getDocs(query(collection(db, 'reviews'), where('customerId', '==', c.id)))
        ]);

        openModal({
          title: `Detail Customer â€” ${escapeHtml(c.nama)}`,
          bodyHtml: `
            <form id="editCustForm" style="margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--color-border);">
              <div class="form-group">
                <label class="form-label">Nama</label>
                <input type="text" id="ecName" class="form-control" value="${escapeHtml(c.nama)}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Telepon</label>
                <input type="text" id="ecPhone" class="form-control" value="${escapeHtml(c.phone || '')}">
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Simpan Profil</button>
            </form>
            <p><strong>Total Booking:</strong> ${bSnap.size} &bull; <strong>Total Pembayaran:</strong> ${pSnap.size} &bull; <strong>Total Ulasan:</strong> ${rSnap.size}</p>
          `
        });

        document.getElementById('editCustForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await updateCustomerProfile(c.id, {
            nama: document.getElementById('ecName').value.trim(),
            phone: document.getElementById('ecPhone').value.trim()
          });
          closeModal();
          showToast('Profil customer diperbarui.', 'success');
          customers = await listCustomers();
          draw();
        });
      });
    });
  }
  draw();
}

async function renderDrivers(root) {
  let drivers = await listDrivers();
  const vehiclesSnap = await getDocs(collection(db, 'vehicles'));
  const vehicles = vehiclesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  function draw() {
    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Driver (${drivers.length})</h2>
        <button type="button" id="addDriverBtn" class="btn btn-gold">+ Tambah Driver Baru</button>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Foto & Nama</th><th>Kontak</th><th>Kendaraan</th><th>Ketersediaan</th><th>Performa</th><th>Akun</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${drivers.length ? drivers.map((d) => `
                <tr>
                  <td style="display:flex;align-items:center;gap:0.65rem;">
                    <img src="${escapeHtml(d.photoURL || '../assets/images/logo.svg')}" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;background:#eee;">
                    <div><strong>${escapeHtml(d.nama)}</strong><br><small>SIM: ${escapeHtml(d.licenseNumber || '-')}</small></div>
                  </td>
                  <td>${escapeHtml(d.phone || '-')}<br><small>${escapeHtml(d.email)}</small></td>
                  <td>${escapeHtml(d.vehicleName || 'Belum ditentukan')}</td>
                  <td>${renderStatusBadge(d.availabilityStatus || 'AVAILABLE')}</td>
                  <td>${d.completedTrips || 0} trip &bull; ${d.ratingAverage || 5} &#9733;</td>
                  <td>${renderStatusBadge(d.accountStatus === 'inactive' ? 'INACTIVE' : 'ACTIVE')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-outline btn-sm edit-drv" data-id="${d.id}">Edit</button>
                      <button type="button" class="btn btn-primary btn-sm toggle-drv" data-id="${d.id}" data-status="${d.accountStatus || 'active'}">
                        ${d.accountStatus === 'inactive' ? 'Aktifkan' : 'Nonaktifkan'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="7" style="text-align:center;padding:2rem;">Belum ada Driver terdaftar.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addDriverBtn').addEventListener('click', () => {
      openModal({
        title: 'Tambah Akun Driver Baru',
        bodyHtml: `
          <form id="createDriverForm">
            <div class="form-group"><label class="form-label">Nama Lengkap *</label><input type="text" id="ndName" class="form-control" required></div>
            <div class="grid grid-2">
              <div class="form-group"><label class="form-label">Email Login *</label><input type="email" id="ndEmail" class="form-control" required></div>
              <div class="form-group"><label class="form-label">Password Awal *</label><input type="password" id="ndPass" class="form-control" required minlength="6"></div>
            </div>
            <div class="grid grid-2">
              <div class="form-group"><label class="form-label">Nomor WhatsApp *</label><input type="tel" id="ndPhone" class="form-control" required></div>
              <div class="form-group"><label class="form-label">Nomor SIM</label><input type="text" id="ndSim" class="form-control"></div>
            </div>
            <div class="form-group">
              <label class="form-label">Kendaraan Utama</label>
              <select id="ndVeh" class="form-control">
                <option value="">-- Opsional --</option>
                ${vehicles.map((v) => `<option value="${v.id}" data-name="${escapeHtml(v.name)}">${escapeHtml(v.name)} (${escapeHtml(v.plateNumber || '-')})</option>`).join('')}
              </select>
            </div>
            <div class="form-group"><label class="form-label">Upload Foto Profil Driver</label><input type="file" id="ndPhoto" class="form-control" accept="image/*"></div>
            <button type="submit" id="ndSaveBtn" class="btn btn-gold" style="width:100%;">Buat Akun Driver</button>
          </form>
        `
      });

      document.getElementById('createDriverForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('ndSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Membuat Akun...';
        try {
          let photoURL = '';
          const photoFile = document.getElementById('ndPhoto').files[0];
          if (photoFile) photoURL = await uploadFileToStorage(photoFile, 'drivers/photos');

          const vehSel = document.getElementById('ndVeh');
          const vehicleId = vehSel.value;
          const vehicleName = vehSel.options[vehSel.selectedIndex]?.dataset?.name || '';

          await createDriverAccount({
            nama: document.getElementById('ndName').value.trim(),
            email: document.getElementById('ndEmail').value.trim(),
            password: document.getElementById('ndPass').value,
            phone: document.getElementById('ndPhone').value.trim(),
            licenseNumber: document.getElementById('ndSim').value.trim(),
            vehicleId,
            vehicleName,
            photoURL
          });
          closeModal();
          showToast('Akun Driver berhasil dibuat!', 'success');
          drivers = await listDrivers();
          draw();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Buat Akun Driver';
        }
      });
    });

    root.querySelectorAll('.toggle-drv').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.status === 'inactive' ? 'active' : 'inactive';
        await updateDriverProfile(btn.dataset.id, { accountStatus: next });
        showToast(`Akun Driver diubah ke ${next}.`, 'success');
        drivers = await listDrivers();
        draw();
      });
    });

    root.querySelectorAll('.edit-drv').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = drivers.find((x) => x.id === btn.dataset.id);
        openModal({
          title: `Edit Driver â€” ${escapeHtml(d.nama)}`,
          bodyHtml: `
            <form id="editDrvForm">
              <div class="form-group"><label class="form-label">Nama</label><input type="text" id="edName" class="form-control" value="${escapeHtml(d.nama)}" required></div>
              <div class="form-group"><label class="form-label">Telepon</label><input type="text" id="edPhone" class="form-control" value="${escapeHtml(d.phone || '')}"></div>
              <div class="form-group"><label class="form-label">Nomor SIM</label><input type="text" id="edSim" class="form-control" value="${escapeHtml(d.licenseNumber || '')}"></div>
              <div class="form-group">
                <label class="form-label">Status Ketersediaan</label>
                <select id="edAvail" class="form-control">
                  <option value="AVAILABLE" ${d.availabilityStatus === 'AVAILABLE' ? 'selected' : ''}>Available</option>
                  <option value="ASSIGNED" ${d.availabilityStatus === 'ASSIGNED' ? 'selected' : ''}>Assigned</option>
                  <option value="ON_TRIP" ${d.availabilityStatus === 'ON_TRIP' ? 'selected' : ''}>On Trip</option>
                  <option value="OFFLINE" ${d.availabilityStatus === 'OFFLINE' ? 'selected' : ''}>Offline</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Kendaraan</label>
                <select id="edVeh" class="form-control">
                  <option value="">-- Tidak ada --</option>
                  ${vehicles.map((v) => `<option value="${v.id}" data-name="${escapeHtml(v.name)}" ${d.vehicleId === v.id ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}
                </select>
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;">Simpan Perubahan</button>
            </form>
          `
        });
        document.getElementById('editDrvForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const vehSel = document.getElementById('edVeh');
          await updateDriverProfile(d.id, {
            nama: document.getElementById('edName').value.trim(),
            phone: document.getElementById('edPhone').value.trim(),
            licenseNumber: document.getElementById('edSim').value.trim(),
            availabilityStatus: document.getElementById('edAvail').value,
            vehicleId: vehSel.value,
            vehicleName: vehSel.options[vehSel.selectedIndex]?.dataset?.name || ''
          });
          closeModal();
          showToast('Profil Driver diperbarui.', 'success');
          drivers = await listDrivers();
          draw();
        });
      });
    });
  }
  draw();
}

async function renderVehicles(root) {
  const drivers = await listDrivers();

  async function load() {
    const snap = await getDocs(collection(db, 'vehicles'));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Manajemen Kendaraan (Wajib Dengan Driver)</h2>
        <button type="button" id="addVehBtn" class="btn btn-gold">+ Tambah Kendaraan</button>
      </div>
      <div class="panel">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Foto</th><th>Nama & Merek</th><th>Jenis & Plat</th><th>Kapasitas</th><th>Harga / Hari</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${items.length ? items.map((v) => `
                <tr>
                  <td><img src="${escapeHtml(v.imageUrl || '')}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:8px;background:#eee;"></td>
                  <td><strong>${escapeHtml(v.name)}</strong><br><small>${escapeHtml(v.brand || '-')}</small></td>
                  <td>${v.type === 'motorcycle' ? 'Motor' : 'Mobil'}<br><small>${escapeHtml(v.plateNumber || '-')}</small></td>
                  <td>${v.capacity || '-'} org</td>
                  <td>${formatIDR(v.pricePerDay)}</td>
                  <td>${renderStatusBadge(v.isAvailable ? 'AVAILABLE' : 'ASSIGNED')}</td>
                  <td>
                    <div style="display:flex;gap:0.4rem;">
                      <button type="button" class="btn btn-outline btn-sm edit-veh" data-id="${v.id}">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm del-veh" data-id="${v.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="7" style="text-align:center;padding:2rem;">Belum ada data kendaraan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const openForm = (existing = null) => {
      openModal({
        title: existing ? 'Edit Kendaraan' : 'Tambah Kendaraan Baru',
        bodyHtml: `
          <form id="vehForm">
            <div class="grid grid-2">
              <div class="form-group"><label class="form-label">Nama Kendaraan *</label><input type="text" id="vName" class="form-control" required value="${escapeHtml(existing?.name || '')}"></div>
              <div class="form-group"><label class="form-label">Merek / Tipe</label><input type="text" id="vBrand" class="form-control" value="${escapeHtml(existing?.brand || '')}"></div>
            </div>
            <div class="grid grid-3">
              <div class="form-group">
                <label class="form-label">Jenis *</label>
                <select id="vType" class="form-control">
                  <option value="car" ${existing?.type !== 'motorcycle' ? 'selected' : ''}>Mobil</option>
                  <option value="motorcycle" ${existing?.type === 'motorcycle' ? 'selected' : ''}>Motor</option>
                </select>
              </div>
              <div class="form-group"><label class="form-label">Plat Nomor *</label><input type="text" id="vPlate" class="form-control" required value="${escapeHtml(existing?.plateNumber || '')}"></div>
              <div class="form-group"><label class="form-label">Kapasitas *</label><input type="number" id="vCap" class="form-control" required min="1" value="${Number(existing?.capacity || 4)}"></div>
            </div>
            <div class="grid grid-2">
              <div class="form-group"><label class="form-label">Harga Sewa / Hari (Rp) *</label><input type="number" id="vPrice" class="form-control" required min="0" value="${Number(existing?.pricePerDay || 500000)}"></div>
              <div class="form-group">
                <label class="form-label">Driver Utama</label>
                <select id="vDrv" class="form-control">
                  <option value="">-- Opsional --</option>
                  ${drivers.map((d) => `<option value="${d.id}" ${existing?.assignedDriverId === d.id ? 'selected' : ''}>${escapeHtml(d.nama)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-group"><label class="form-label">Fasilitas (pisahkan dengan koma)</label><input type="text" id="vFac" class="form-control" value="${escapeHtml(Array.isArray(existing?.facilities) ? existing.facilities.join(', ') : (existing?.facilities || 'AC, Audio, Driver Lokal'))}"></div>
            <div class="form-group"><label class="form-label">Deskripsi</label><textarea id="vDesc" class="form-control" rows="2">${escapeHtml(existing?.description || '')}</textarea></div>
            <div class="form-group"><label class="form-label">Upload Foto Kendaraan (Storage)</label><input type="file" id="vFile" class="form-control" accept="image/*"></div>
            <div class="form-group"><label class="form-label">Atau URL Foto</label><input type="text" id="vImgUrl" class="form-control" value="${escapeHtml(existing?.imageUrl || '')}"></div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Ketersediaan</label>
                <select id="vAvail" class="form-control">
                  <option value="true" ${existing?.isAvailable !== false ? 'selected' : ''}>Tersedia</option>
                  <option value="false" ${existing?.isAvailable === false ? 'selected' : ''}>Terjadwal</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Status Katalog</label>
                <select id="vActive" class="form-control">
                  <option value="true" ${existing?.isActive !== false ? 'selected' : ''}>Aktif</option>
                  <option value="false" ${existing?.isActive === false ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
            </div>
            <button type="submit" id="vSaveBtn" class="btn btn-gold" style="width:100%;">Simpan Kendaraan</button>
          </form>
        `
      });

      document.getElementById('vehForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('vSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          let imageUrl = document.getElementById('vImgUrl').value.trim();
          const file = document.getElementById('vFile').files[0];
          if (file) imageUrl = await uploadFileToStorage(file, 'vehicles');

          const payload = {
            name: document.getElementById('vName').value.trim(),
            brand: document.getElementById('vBrand').value.trim(),
            type: document.getElementById('vType').value,
            plateNumber: document.getElementById('vPlate').value.trim(),
            capacity: Number(document.getElementById('vCap').value),
            pricePerDay: Number(document.getElementById('vPrice').value),
            assignedDriverId: document.getElementById('vDrv').value || null,
            facilities: document.getElementById('vFac').value.split(',').map((s) => s.trim()).filter(Boolean),
            description: document.getElementById('vDesc').value.trim(),
            imageUrl,
            isAvailable: document.getElementById('vAvail').value === 'true',
            isActive: document.getElementById('vActive').value === 'true',
            driverIncluded: true,
            updatedAt: serverTimestamp()
          };

          if (existing) {
            await updateDoc(doc(db, 'vehicles', existing.id), payload);
          } else {
            await addDoc(collection(db, 'vehicles'), { ...payload, createdAt: serverTimestamp() });
          }
          closeModal();
          showToast('Kendaraan berhasil disimpan.', 'success');
          load();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Simpan Kendaraan';
        }
      });
    };

    document.getElementById('addVehBtn').addEventListener('click', () => openForm(null));
    root.querySelectorAll('.edit-veh').forEach((b) =>
      b.addEventListener('click', () => openForm(items.find((x) => x.id === b.dataset.id)))
    );
    root.querySelectorAll('.del-veh').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Hapus kendaraan ini?')) return;
        await deleteDoc(doc(db, 'vehicles', b.dataset.id));
        showToast('Kendaraan dihapus.', 'success');
        load();
      })
    );
  }
  await load();
}

function renderPayments(root) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Verifikasi & Riwayat Pembayaran</h2></div>
    <div class="panel"><div class="table-wrap" id="payTableWrap"></div></div>
  `;

  listenAllPayments((list) => {
    const wrap = document.getElementById('payTableWrap');
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>Kode Booking</th><th>Customer</th><th>Metode</th><th>Nominal</th><th>Bukti Transfer</th><th>Status</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          ${list.length ? list.map((p) => `
            <tr>
              <td><strong>${escapeHtml(p.bookingCode)}</strong></td>
              <td>${escapeHtml(p.customerName)}</td>
              <td>${p.method === 'CASH' ? 'Tunai (Cash)' : 'Transfer Bank'}</td>
              <td>${formatIDR(p.amount)}</td>
              <td>${p.proofUrl ? `<a href="${escapeHtml(p.proofUrl)}" target="_blank" class="btn btn-outline btn-sm">Lihat Bukti</a>` : '-'}</td>
              <td>${renderStatusBadge(p.status)}</td>
              <td>
                ${p.status === 'WAITING_VERIFICATION' ? `
                  <div style="display:flex;gap:0.4rem;">
                    <button type="button" class="btn btn-primary btn-sm verify-pay" data-id="${p.id}" data-next="PAID">Konfirmasi Lunas</button>
                    <button type="button" class="btn btn-outline btn-sm verify-pay" data-id="${p.id}" data-next="REJECTED" style="border-color:var(--color-danger);color:var(--color-danger);">Tolak</button>
                  </div>
                ` : '<small style="color:var(--color-muted-text);">Terverifikasi</small>'}
              </td>
            </tr>
          `).join('') : '<tr><td colspan="7" style="text-align:center;padding:2rem;">Belum ada pembayaran masuk.</td></tr>'}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('.verify-pay').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.next;
        const note = next === 'REJECTED' ? prompt('Catatan penolakan bukti pembayaran:') || '' : 'Dikonfirmasi Admin';
        await verifyPayment(btn.dataset.id, next, note);
        showToast(`Pembayaran diperbarui menjadi ${next}.`, 'success');
      });
    });
  });
}

function renderChat(root, session) {
  let activeChatId = null;
  let unsubMsgs = null;

  root.innerHTML = `
    <div class="chat-shell">
      <div class="chat-list" id="adminChatList"><div style="padding:1rem;">Memuat ruang chat...</div></div>
      <div class="chat-window">
        <div class="chat-header" id="adminChatHeader"><strong>Pilih percakapan di sebelah kiri</strong></div>
        <div class="chat-messages" id="adminChatMessages"><div style="margin:auto;color:var(--color-muted-text);">Belum ada percakapan dipilih.</div></div>
        <form class="chat-input-bar" id="adminChatForm" style="display:none;">
          <input type="text" id="adminChatInput" class="form-control" placeholder="Tulis pesan sebagai Admin..." required>
          <button type="submit" class="btn btn-primary">Kirim</button>
        </form>
      </div>
    </div>
  `;

  listenChatRoomsForUser(session.user.uid, 'admin', (rooms) => {
    const listEl = document.getElementById('adminChatList');
    if (!rooms.length) {
      listEl.innerHTML = '<div style="padding:1.25rem;color:var(--color-muted-text);">Belum ada ruang percakapan.</div>';
      return;
    }
    listEl.innerHTML = rooms.map((r) => `
      <div class="chat-room-item ${r.id === activeChatId ? 'active' : ''}" data-id="${r.id}">
        <strong>${escapeHtml(r.bookingCode || r.id)}</strong>
        <div style="font-size:0.82rem;color:var(--color-muted-text);">${escapeHtml(r.customerName || '')} &harr; ${escapeHtml(r.driverName || 'Admin')}</div>
        <small style="color:var(--color-muted-text);">${escapeHtml((r.lastMessage || '').slice(0, 40))}</small>
      </div>
    `).join('');

    listEl.querySelectorAll('.chat-room-item').forEach((item) => {
      item.addEventListener('click', () => {
        activeChatId = item.dataset.id;
        const room = rooms.find((x) => x.id === activeChatId);
        document.getElementById('adminChatHeader').innerHTML = `<strong>${escapeHtml(room.bookingCode || room.id)} â€” ${escapeHtml(room.customerName)}</strong>`;
        document.getElementById('adminChatForm').style.display = 'flex';
        if (unsubMsgs) unsubMsgs();
        unsubMsgs = listenMessages(activeChatId, (msgs) => {
          const box = document.getElementById('adminChatMessages');
          box.innerHTML = msgs.map((m) => `
            <div class="chat-bubble ${m.senderId === session.user.uid ? 'outgoing' : 'incoming'}">
              <strong style="font-size:0.75rem;display:block;">${escapeHtml(m.senderName)} (${escapeHtml(m.senderRole)})</strong>
              ${escapeHtml(m.text)}
              <span class="chat-meta">${formatDateTime(m.createdAt)}</span>
            </div>
          `).join('');
          box.scrollTop = box.scrollHeight;
        });
      });
    });
  });

  document.getElementById('adminChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeChatId) return;
    const input = document.getElementById('adminChatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await sendChatMessage({
      chatId: activeChatId,
      senderId: session.user.uid,
      senderName: session.profile?.nama || 'Admin',
      senderRole: 'admin',
      text
    });
  });
}

function renderNotifications(root, session) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Notifikasi Operasional Realtime</h2></div>
    <div class="panel"><div class="panel-body" id="adminNotifList">Memuat notifikasi...</div></div>
  `;

  listenNotifications(session.user.uid, 'admin', (list) => {
    const box = document.getElementById('adminNotifList');
    if (!list.length) {
      box.innerHTML = '<p style="color:var(--color-muted-text);">Belum ada notifikasi.</p>';
      return;
    }
    box.innerHTML = list.map((n) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.9rem;border-bottom:1px solid var(--color-border);background:${n.isRead ? 'transparent' : 'var(--color-cream)'};">
        <div>
          <strong>${escapeHtml(n.title)}</strong>
          <p style="font-size:0.88rem;color:var(--color-muted-text);">${escapeHtml(n.message)}</p>
          <small style="color:var(--color-muted-text);">${formatDateTime(n.createdAt)}</small>
        </div>
        ${!n.isRead ? `<button type="button" class="btn btn-outline btn-sm mark-read-btn" data-id="${n.id}">Tandai Dibaca</button>` : '<span class="badge badge-success">Dibaca</span>'}
      </div>
    `).join('');

    box.querySelectorAll('.mark-read-btn').forEach((b) =>
      b.addEventListener('click', () => markNotificationRead(b.dataset.id))
    );
  });
}
