// ==========================================================================
// TOUR PENUJAK â€” Customer Dashboard Controller
// ==========================================================================

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';
import { requireRole } from '../utils/role-guard.js';
import {
  escapeHtml,
  formatDateTime,
  formatIDR,
  initDashboardShell,
  renderStatusBadge,
  uploadFileToStorage
} from '../utils/dashboard-utils.js';
import { showToast } from '../components/toast.js';
import {
  createBooking,
  listenCustomerBookings,
  requestCancelBooking,
  TRIP_STATUS_FLOW
} from '../services/booking-service.js';
import { updateCustomerProfile } from '../services/customer-service.js';
import { listenCustomerPayments, submitPayment } from '../services/payment-service.js';
import {
  ensureSupportChatRoom,
  listenChatRoomsForUser,
  listenMessages,
  sendChatMessage
} from '../services/chat-service.js';
import { listenNotifications, markNotificationRead } from '../services/notification-service.js';
import { listCustomerReviews, submitReview } from '../services/review-service.js';
import { getSiteSettings } from '../services/site-settings.js';

export const CUSTOMER_NAV_ITEMS = [
  { id: 'overview', href: 'index.html', icon: '&#127968;', i18n: 'dash.overview' },
  { id: 'booking', href: 'booking.html', icon: '&#128663;', i18n: 'dash.bookVehicle' },
  { id: 'my-bookings', href: 'my-bookings.html', icon: '&#128197;', i18n: 'dash.myBookings' },
  { id: 'booking-detail', href: 'booking-detail.html', icon: '&#128205;', i18n: 'dash.tripDetail' },
  { id: 'chat', href: 'chat.html', icon: '&#128172;', i18n: 'dash.liveChat' },
  { id: 'payments', href: 'payments.html', icon: '&#128179;', i18n: 'dash.payments' },
  { id: 'notifications', href: 'notifications.html', icon: '&#128276;', i18n: 'dash.notifications' },
  { id: 'reviews', href: 'reviews.html', icon: '&#11088;', i18n: 'dash.reviews' },
  { id: 'profile', href: 'profile.html', icon: '&#128100;', i18n: 'dash.profile' }
];

export async function initCustomerPage(pageId) {
  const session = await requireRole('customer');
  const root = document.getElementById('customerMain');

  let unreadNotifs = 0;
  listenNotifications(session.user.uid, 'customer', (list) => {
    unreadNotifs = list.filter((n) => !n.isRead).length;
    const badgeEl = document.querySelector('.topbar-notif');
    if (badgeEl) {
      badgeEl.innerHTML = `&#128276;${unreadNotifs > 0 ? `<span class="notif-dot">${unreadNotifs}</span>` : ''}`;
    }
  });

  await initDashboardShell({
    roleTitleKey: 'dash.customerPanel',
    navItems: CUSTOMER_NAV_ITEMS,
    activeId: pageId,
    session,
    unreadCount: unreadNotifs
  });

  switch (pageId) {
    case 'overview':
      return renderOverview(root, session);
    case 'booking':
      return renderNewBooking(root, session);
    case 'my-bookings':
      return renderMyBookings(root, session);
    case 'booking-detail':
      return renderBookingDetail(root, session);
    case 'chat':
      return renderChat(root, session);
    case 'payments':
      return renderPayments(root, session);
    case 'notifications':
      return renderNotifications(root, session);
    case 'reviews':
      return renderReviews(root, session);
    case 'profile':
      return renderProfile(root, session);
    default:
      return renderOverview(root, session);
  }
}

function renderOverview(root, session) {
  listenCustomerBookings(session.user.uid, (bookings) => {
    const active = bookings.filter((b) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status));
    const completed = bookings.filter((b) => b.status === 'COMPLETED');
    const pending = bookings.filter((b) => b.status === 'PENDING_APPROVAL');
    const upcoming = active[0];

    root.innerHTML = `
      <div class="welcome-banner">
        <div>
          <h2>Halo, ${escapeHtml(session.profile?.nama || 'Traveler')}!</h2>
          <p>Selamat datang di Dashboard Customer TOUR PENUJAK. Siap menjelajahi Lombok hari ini?</p>
        </div>
        <a href="booking.html" class="btn btn-gold">+ Booking Kendaraan</a>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div><div class="stat-label">Total Booking</div><div class="stat-value">${bookings.length}</div></div><div class="stat-icon">&#128197;</div></div>
        <div class="stat-card"><div><div class="stat-label">Booking Aktif</div><div class="stat-value">${active.length}</div></div><div class="stat-icon">&#128664;</div></div>
        <div class="stat-card"><div><div class="stat-label">Perjalanan Selesai</div><div class="stat-value">${completed.length}</div></div><div class="stat-icon">&#9989;</div></div>
        <div class="stat-card"><div><div class="stat-label">Menunggu Persetujuan</div><div class="stat-value">${pending.length}</div></div><div class="stat-icon">&#9203;</div></div>
      </div>

      ${upcoming ? `
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">Perjalanan Mendatang (${escapeHtml(upcoming.bookingCode)})</h3>
            ${renderStatusBadge(upcoming.status)}
          </div>
          <div class="panel-body" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
            <div>
              <strong>${escapeHtml(upcoming.vehicleName)}</strong> &bull; ${escapeHtml(upcoming.travelDate)} (${escapeHtml(upcoming.pickupTime || '-')})
              <div style="color:var(--color-muted-text);font-size:0.9rem;">${escapeHtml(upcoming.pickupLocation)} &rarr; ${escapeHtml(upcoming.destination)}</div>
              <div style="font-size:0.88rem;margin-top:0.25rem;">
                Driver: <strong>${upcoming.driverId ? escapeHtml(upcoming.driverName) : 'Menunggu penunjukan Admin'}</strong>
              </div>
            </div>
            <a href="booking-detail.html?id=${upcoming.id}" class="btn btn-primary btn-sm">Lihat Detail Perjalanan</a>
          </div>
        </div>
      ` : ''}

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Riwayat Booking Terbaru</h3>
          <a href="my-bookings.html" class="btn btn-outline btn-sm">Semua Riwayat</a>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Kode</th><th>Kendaraan</th><th>Tanggal</th><th>Driver</th><th>Harga</th><th>Status</th></tr></thead>
            <tbody>
              ${bookings.length ? bookings.slice(0, 5).map((b) => `
                <tr>
                  <td><a href="booking-detail.html?id=${b.id}" style="font-weight:700;color:var(--color-primary);">${escapeHtml(b.bookingCode)}</a></td>
                  <td>${escapeHtml(b.vehicleName)}</td>
                  <td>${escapeHtml(b.travelDate)}</td>
                  <td>${b.driverId ? escapeHtml(b.driverName) : '<small style="color:var(--color-muted-text);">Belum ditetapkan</small>'}</td>
                  <td>${formatIDR(b.finalPrice || b.estimatedPrice)}</td>
                  <td>${renderStatusBadge(b.status)}</td>
                </tr>
              `).join('') : '<tr><td colspan="6" style="text-align:center;padding:2rem;">Belum ada riwayat booking.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  });
}

async function renderNewBooking(root, session) {
  const preselectedId = new URLSearchParams(window.location.search).get('vehicleId') || '';
  const snap = await getDocs(query(collection(db, 'vehicles'), where('isActive', '==', true)));
  const vehicles = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  root.innerHTML = `
    <div class="notice-banner">
      <span>&#128737;&#65039;</span>
      <div><strong>Penting:</strong> Semua penyewaan mobil & motor di TOUR PENUJAK wajib menggunakan Driver lokal berpengalaman (tidak menyediakan lepas kunci).</div>
    </div>

    <div class="grid grid-2" style="align-items:start;">
      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Formulir Pemesanan Rental</h2></div>
        <div class="panel-body">
          <form id="custBookingForm">
            <div class="form-group">
              <label class="form-label">Pilih Kendaraan *</label>
              <select id="cbVehicle" class="form-control" required>
                <option value="">-- Pilih Mobil / Motor --</option>
                ${vehicles.map((v) => `
                  <option value="${v.id}" data-price="${v.pricePerDay || 0}" data-cap="${v.capacity || 4}" ${v.id === preselectedId ? 'selected' : ''}>
                    ${escapeHtml(v.name)} (${v.type === 'motorcycle' ? 'Motor' : 'Mobil'}) â€” ${formatIDR(v.pricePerDay)}/hari
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Lokasi Penjemputan *</label>
              <input type="text" id="cbPickup" class="form-control" required placeholder="Contoh: Bandara LOP / Hotel Kuta Mandalika">
            </div>
            <div class="form-group">
              <label class="form-label">Tujuan Perjalanan *</label>
              <input type="text" id="cbDest" class="form-control" required placeholder="Contoh: Senggigi, Sembalun, Pantai Pink">
            </div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Tanggal Perjalanan *</label>
                <input type="date" id="cbDate" class="form-control" required>
              </div>
              <div class="form-group">
                <label class="form-label">Waktu Penjemputan *</label>
                <input type="time" id="cbTime" class="form-control" required value="08:00">
              </div>
            </div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Durasi (Hari) *</label>
                <input type="number" id="cbDuration" class="form-control" required min="1" value="1">
              </div>
              <div class="form-group">
                <label class="form-label">Jumlah Penumpang *</label>
                <input type="number" id="cbPax" class="form-control" required min="1" value="2">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Catatan Tambahan</label>
              <textarea id="cbNotes" class="form-control" rows="2" placeholder="Permintaan khusus..."></textarea>
            </div>
            <div style="background:var(--color-cream);padding:1rem;border-radius:12px;margin-bottom:1rem;display:flex;justify-content:space-between;align-items:center;">
              <span>Estimasi Biaya (Termasuk Driver):</span>
              <strong id="cbEstimate" style="font-size:1.25rem;color:var(--color-primary);">Rp 0</strong>
            </div>
            <button type="submit" id="cbSubmitBtn" class="btn btn-gold btn-lg" style="width:100%;">Kirim Permintaan Booking</button>
          </form>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Katalog Armada Tersedia</h2></div>
        <div class="panel-body" style="display:grid;gap:1rem;">
          ${vehicles.length ? vehicles.map((v) => `
            <div style="display:flex;gap:0.9rem;align-items:center;padding-bottom:0.85rem;border-bottom:1px solid var(--color-border);">
              <img src="${escapeHtml(v.imageUrl || '')}" alt="" style="width:82px;height:60px;border-radius:10px;object-fit:cover;background:#eee;">
              <div style="flex:1;">
                <strong>${escapeHtml(v.name)}</strong>
                <div style="font-size:0.82rem;color:var(--color-muted-text);">${v.type === 'motorcycle' ? 'Motor' : 'Mobil'} &bull; Kapasitas ${v.capacity || '-'} org</div>
                <div style="font-weight:700;color:var(--color-primary);font-size:0.9rem;">${formatIDR(v.pricePerDay)} / hari</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm pick-veh-btn" data-id="${v.id}">Pilih</button>
            </div>
          `).join('') : '<p style="color:var(--color-muted-text);">Belum ada armada aktif dari Admin.</p>'}
        </div>
      </div>
    </div>
  `;

  const dateEl = document.getElementById('cbDate');
  dateEl.min = new Date().toISOString().split('T')[0];

  const vehSel = document.getElementById('cbVehicle');
  const durEl = document.getElementById('cbDuration');
  const estEl = document.getElementById('cbEstimate');

  function updateEst() {
    const opt = vehSel.options[vehSel.selectedIndex];
    const price = Number(opt?.dataset?.price || 0);
    const days = Math.max(1, Number(durEl.value || 1));
    estEl.textContent = formatIDR(price * days);
  }

  vehSel.addEventListener('change', updateEst);
  durEl.addEventListener('input', updateEst);
  updateEst();

  root.querySelectorAll('.pick-veh-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      vehSel.value = btn.dataset.id;
      updateEst();
    });
  });

  document.getElementById('custBookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('cbSubmitBtn');
    const selectedVeh = vehicles.find((v) => v.id === vehSel.value);
    if (!selectedVeh) {
      showToast('Pilih kendaraan terlebih dahulu.', 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses Booking...';

    try {
      const res = await createBooking({
        customerId: session.user.uid,
        customerName: session.profile?.nama || session.user.email,
        customerPhone: session.profile?.phone || '',
        vehicleId: selectedVeh.id,
        vehicleName: selectedVeh.name,
        pickupLocation: document.getElementById('cbPickup').value.trim(),
        destination: document.getElementById('cbDest').value.trim(),
        travelDate: dateEl.value,
        pickupTime: document.getElementById('cbTime').value,
        durationDays: Number(durEl.value),
        passengers: Number(document.getElementById('cbPax').value),
        notes: document.getElementById('cbNotes').value.trim()
      });
      showToast(`Booking ${res.bookingCode} berhasil dikirim! Menunggu persetujuan Admin.`, 'success');
      window.location.href = `booking-detail.html?id=${res.id}`;
    } catch (err) {
      showToast(err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Kirim Permintaan Booking';
    }
  });
}

function renderMyBookings(root, session) {
  root.innerHTML = `
    <div class="toolbar">
      <h2 style="font-size:1.35rem;">Riwayat Booking Saya</h2>
      <a href="booking.html" class="btn btn-gold">+ Booking Baru</a>
    </div>
    <div class="panel"><div class="table-wrap" id="custBookingsWrap"></div></div>
  `;

  listenCustomerBookings(session.user.uid, (list) => {
    const wrap = document.getElementById('custBookingsWrap');
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>Kode</th><th>Kendaraan</th><th>Driver</th><th>Tanggal & Rute</th><th>Harga</th><th>Bayar</th><th>Status</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          ${list.length ? list.map((b) => `
            <tr>
              <td><strong>${escapeHtml(b.bookingCode)}</strong></td>
              <td>${escapeHtml(b.vehicleName)}</td>
              <td>${b.driverId ? escapeHtml(b.driverName) : '<small style="color:var(--color-muted-text);">Belum ditetapkan</small>'}</td>
              <td>${escapeHtml(b.travelDate)}<br><small>${escapeHtml(b.pickupLocation)} &rarr; ${escapeHtml(b.destination)}</small></td>
              <td>${formatIDR(b.finalPrice || b.estimatedPrice)}</td>
              <td>${renderStatusBadge(b.paymentStatus || 'UNPAID')}</td>
              <td>${renderStatusBadge(b.status)}</td>
              <td>
                <div style="display:flex;gap:0.4rem;">
                  <a href="booking-detail.html?id=${b.id}" class="btn btn-primary btn-sm">Detail</a>
                  ${['PENDING_APPROVAL', 'APPROVED_WAITING_DRIVER'].includes(b.status) ? `
                    <button type="button" class="btn btn-outline btn-sm cancel-bk" data-id="${b.id}" style="border-color:var(--color-danger);color:var(--color-danger);">Batal</button>
                  ` : ''}
                </div>
              </td>
            </tr>
          `).join('') : '<tr><td colspan="8" style="text-align:center;padding:2rem;">Belum ada riwayat booking.</td></tr>'}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('.cancel-bk').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const reason = prompt('Masukkan alasan pembatalan booking:');
        if (!reason) return;
        try {
          await requestCancelBooking(btn.dataset.id, reason, 'customer');
          showToast('Booking berhasil dibatalkan.', 'info');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  });
}

async function renderBookingDetail(root, session) {
  let bookingId = new URLSearchParams(window.location.search).get('id');

  listenCustomerBookings(session.user.uid, async (bookings) => {
    if (!bookings.length) {
      root.innerHTML = `<div class="empty-state"><h3>Belum Ada Perjalanan</h3><p>Silakan buat booking kendaraan terlebih dahulu.</p><a href="booking.html" class="btn btn-gold" style="margin-top:1rem;">Booking Kendaraan</a></div>`;
      return;
    }

    const b = bookings.find((x) => x.id === bookingId) || bookings[0];
    bookingId = b.id;

    let driverDoc = null;
    if (b.driverId) {
      const dSnap = await getDoc(doc(db, 'drivers', b.driverId));
      if (dSnap.exists()) driverDoc = dSnap.data();
    }

    const stepIndex = TRIP_STATUS_FLOW.indexOf(b.status);
    const waPhone = (b.driverPhone || '').replace(/\D/g, '').replace(/^0/, '62');

    root.innerHTML = `
      <div class="toolbar">
        <div>
          <h2 style="font-size:1.35rem;">Detail Perjalanan â€” ${escapeHtml(b.bookingCode)}</h2>
          <small style="color:var(--color-muted-text);">Status terkini diperbarui secara realtime</small>
        </div>
        <select id="switchBookingSel" class="form-control" style="width:260px;">
          ${bookings.map((x) => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${escapeHtml(x.bookingCode)} â€” ${escapeHtml(x.vehicleName)}</option>`).join('')}
        </select>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Progres Perjalanan</h3>
          ${renderStatusBadge(b.status)}
        </div>
        <div class="panel-body">
          <div class="trip-stepper">
            ${TRIP_STATUS_FLOW.map((st, idx) => `
              <div class="trip-step ${stepIndex > idx ? 'done' : stepIndex === idx ? 'current' : ''}">
                ${st.replace(/_/g, ' ')}
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Informasi Perjalanan</h3></div>
          <div class="panel-body" style="display:grid;gap:0.65rem;">
            <div><strong>Kendaraan:</strong> ${escapeHtml(b.vehicleName)} (${escapeHtml(b.vehiclePlate || '-')})</div>
            <div><strong>Tanggal & Jam:</strong> ${escapeHtml(b.travelDate)} &bull; ${escapeHtml(b.pickupTime || '-')}</div>
            <div><strong>Durasi:</strong> ${b.durationDays} hari (${b.passengers || 1} penumpang)</div>
            <div><strong>Penjemputan:</strong> ${escapeHtml(b.pickupLocation)}</div>
            <div><strong>Tujuan:</strong> ${escapeHtml(b.destination)}</div>
            <div><strong>Total Biaya:</strong> ${formatIDR(b.finalPrice || b.estimatedPrice)} (${renderStatusBadge(b.paymentStatus || 'UNPAID')})</div>
            <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
              <a href="payments.html?bookingId=${b.id}" class="btn btn-gold btn-sm">Pembayaran</a>
              ${b.status === 'COMPLETED' && !b.hasReviewed ? `<a href="reviews.html?bookingId=${b.id}" class="btn btn-primary btn-sm">Beri Ulasan</a>` : ''}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Informasi Driver</h3></div>
          <div class="panel-body">
            ${b.driverId ? `
              <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1rem;">
                <img src="${escapeHtml(b.driverPhotoURL || driverDoc?.photoURL || '../assets/images/logo.svg')}" alt="Driver" style="width:64px;height:64px;border-radius:50%;object-fit:cover;background:#eee;">
                <div>
                  <strong style="font-size:1.1rem;">${escapeHtml(b.driverName)}</strong>
                  <div style="color:var(--color-gold);font-weight:700;">${driverDoc?.ratingAverage || 5} &#9733;</div>
                  <div style="font-size:0.86rem;color:var(--color-muted-text);">${escapeHtml(b.driverPhone || '-')}</div>
                </div>
              </div>
              <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
                <a href="chat.html?chatId=${b.id}" class="btn btn-primary">Live Chat Driver</a>
                ${waPhone ? `<a href="https://wa.me/${waPhone}" target="_blank" rel="noopener" class="btn btn-gold">WhatsApp Driver</a>` : ''}
              </div>
            ` : `
              <div class="empty-state" style="padding:1.5rem;">
                <p>Driver belum ditetapkan. Informasi Driver akan tampil di sini setelah Admin menyetujui dan menugaskan Driver.</p>
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    document.getElementById('switchBookingSel').addEventListener('change', (e) => {
      window.location.href = `booking-detail.html?id=${e.target.value}`;
    });
  });
}

async function renderChat(root, session) {
  let activeChatId = new URLSearchParams(window.location.search).get('chatId') || null;
  let unsubMsgs = null;

  root.innerHTML = `
    <div class="toolbar">
      <h2 style="font-size:1.35rem;">Live Chat Driver & Admin</h2>
      <button type="button" id="openSupportChatBtn" class="btn btn-outline btn-sm">Chat Admin Bantuan</button>
    </div>
    <div class="chat-shell">
      <div class="chat-list" id="custChatList"><div style="padding:1rem;">Memuat percakapan...</div></div>
      <div class="chat-window">
        <div class="chat-header" id="custChatHeader"><strong>Pilih ruang chat di sebelah kiri</strong></div>
        <div class="chat-messages" id="custChatMessages"><div style="margin:auto;color:var(--color-muted-text);">Pilih percakapan untuk mulai mengirim pesan.</div></div>
        <form class="chat-input-bar" id="custChatForm" style="display:none;">
          <input type="text" id="custChatInput" class="form-control" placeholder="Tulis pesan..." required>
          <button type="submit" class="btn btn-primary">Kirim</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('openSupportChatBtn').addEventListener('click', async () => {
    activeChatId = await ensureSupportChatRoom({
      customerId: session.user.uid,
      customerName: session.profile?.nama || 'Customer'
    });
  });

  let activeRoom = null;

  function openRoom(room) {
    activeRoom = room;
    activeChatId = room.id;
    document.getElementById('custChatHeader').innerHTML = `<strong>${escapeHtml(room.bookingCode || 'Chat')} â€” ${escapeHtml(room.driverName || 'Admin')}</strong>`;
    document.getElementById('custChatForm').style.display = 'flex';
    if (unsubMsgs) unsubMsgs();
    unsubMsgs = listenMessages(room.id, (msgs) => {
      const box = document.getElementById('custChatMessages');
      box.innerHTML = msgs.map((m) => `
        <div class="chat-bubble ${m.senderId === session.user.uid ? 'outgoing' : 'incoming'}">
          <strong style="font-size:0.74rem;display:block;">${escapeHtml(m.senderName)}</strong>
          ${escapeHtml(m.text)}
          <span class="chat-meta">${formatDateTime(m.createdAt)}</span>
        </div>
      `).join('');
      box.scrollTop = box.scrollHeight;
    });
  }

  listenChatRoomsForUser(session.user.uid, 'customer', (rooms) => {
    const listEl = document.getElementById('custChatList');
    if (!rooms.length) {
      listEl.innerHTML = '<div style="padding:1.25rem;color:var(--color-muted-text);">Belum ada chat booking. Klik "Chat Admin Bantuan" atau tunggu driver ditugaskan.</div>';
      return;
    }
    listEl.innerHTML = rooms.map((r) => `
      <div class="chat-room-item ${r.id === activeChatId ? 'active' : ''}" data-id="${r.id}">
        <strong>${escapeHtml(r.bookingCode || r.id)}</strong>
        <div style="font-size:0.82rem;color:var(--color-muted-text);">${escapeHtml(r.driverName || 'Admin')}</div>
        <small style="color:var(--color-muted-text);">${escapeHtml((r.lastMessage || '').slice(0, 35))}</small>
      </div>
    `).join('');

    listEl.querySelectorAll('.chat-room-item').forEach((item) => {
      item.addEventListener('click', () => openRoom(rooms.find((x) => x.id === item.dataset.id)));
    });

    if (activeChatId) {
      const target = rooms.find((x) => x.id === activeChatId);
      if (target && (!activeRoom || activeRoom.id !== target.id)) openRoom(target);
    }
  });

  document.getElementById('custChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeRoom) return;
    const input = document.getElementById('custChatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await sendChatMessage({
      chatId: activeRoom.id,
      senderId: session.user.uid,
      senderName: session.profile?.nama || 'Customer',
      senderRole: 'customer',
      text,
      recipientId: activeRoom.driverId || null,
      bookingCode: activeRoom.bookingCode
    });
  });
}

async function renderPayments(root, session) {
  const settings = await getSiteSettings();
  const preBookingId = new URLSearchParams(window.location.search).get('bookingId') || '';

  let myBookings = [];
  listenCustomerBookings(session.user.uid, (bList) => {
    myBookings = bList.filter((b) => !['REJECTED', 'CANCELLED'].includes(b.status));
    const sel = document.getElementById('payBookingSel');
    if (sel) {
      sel.innerHTML = myBookings.length
        ? myBookings.map((b) => `<option value="${b.id}" data-code="${escapeHtml(b.bookingCode)}" data-amt="${b.finalPrice || b.estimatedPrice}" ${b.id === preBookingId ? 'selected' : ''}>${escapeHtml(b.bookingCode)} â€” ${formatIDR(b.finalPrice || b.estimatedPrice)} (${b.paymentStatus || 'UNPAID'})</option>`).join('')
        : '<option value="">Belum ada booking aktif</option>';
      const opt = sel.options[sel.selectedIndex];
      if (opt?.dataset?.amt) document.getElementById('payAmount').value = opt.dataset.amt;
    }
  });

  root.innerHTML = `
    <div class="grid grid-2" style="align-items:start;">
      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Pembayaran Rental</h2></div>
        <div class="panel-body">
          <div style="background:var(--color-cream);padding:1rem;border-radius:12px;margin-bottom:1rem;font-size:0.9rem;">
            <strong>Rekening Resmi Transfer Bank:</strong><br>
            ${escapeHtml(settings.bankName)} â€” <strong>${escapeHtml(settings.bankAccountNumber)}</strong><br>
            a.n. ${escapeHtml(settings.bankAccountHolder)}
            <hr style="margin:0.6rem 0;border:none;border-top:1px solid var(--color-border);">
            <strong>Pembayaran Tunai:</strong><br>
            ${escapeHtml(settings.cashInstructions)}
          </div>

          <form id="custPayForm">
            <div class="form-group">
              <label class="form-label">Pilih Booking *</label>
              <select id="payBookingSel" class="form-control" required></select>
            </div>
            <div class="form-group">
              <label class="form-label">Metode Pembayaran *</label>
              <select id="payMethod" class="form-control">
                <option value="BANK_TRANSFER">Transfer Bank</option>
                <option value="CASH">Pembayaran Tunai</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Nominal Pembayaran (Rp) *</label>
              <input type="number" id="payAmount" class="form-control" required min="1">
            </div>
            <div class="form-group" id="proofGroup">
              <label class="form-label">Upload Bukti Transfer (Gambar) *</label>
              <input type="file" id="payProof" class="form-control" accept="image/*">
            </div>
            <div class="form-group">
              <label class="form-label">Catatan (Opsional)</label>
              <input type="text" id="payNote" class="form-control" placeholder="Contoh: Transfer dari BCA a.n Budi">
            </div>
            <button type="submit" id="paySubmitBtn" class="btn btn-gold" style="width:100%;">Kirim Konfirmasi Pembayaran</button>
          </form>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">Riwayat Transaksi Saya</h2></div>
        <div class="table-wrap" id="custPayHistory"></div>
      </div>
    </div>
  `;

  document.getElementById('payMethod').addEventListener('change', (e) => {
    document.getElementById('proofGroup').style.display = e.target.value === 'BANK_TRANSFER' ? 'block' : 'none';
  });

  document.getElementById('payBookingSel').addEventListener('change', (e) => {
    const opt = e.target.options[e.target.selectedIndex];
    if (opt?.dataset?.amt) document.getElementById('payAmount').value = opt.dataset.amt;
  });

  document.getElementById('custPayForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sel = document.getElementById('payBookingSel');
    const opt = sel.options[sel.selectedIndex];
    if (!sel.value) {
      showToast('Tidak ada booking untuk dibayar.', 'error');
      return;
    }

    const btn = document.getElementById('paySubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Mengirim...';

    try {
      await submitPayment({
        bookingId: sel.value,
        bookingCode: opt.dataset.code,
        customerId: session.user.uid,
        customerName: session.profile?.nama || 'Customer',
        amount: Number(document.getElementById('payAmount').value),
        method: document.getElementById('payMethod').value,
        proofFile: document.getElementById('payProof').files[0] || null,
        note: document.getElementById('payNote').value.trim()
      });
      showToast('Konfirmasi pembayaran terkirim! Menunggu verifikasi Admin.', 'success');
      e.target.reset();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kirim Konfirmasi Pembayaran';
    }
  });

  listenCustomerPayments(session.user.uid, (list) => {
    const box = document.getElementById('custPayHistory');
    box.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Booking</th><th>Metode</th><th>Nominal</th><th>Status</th></tr></thead>
        <tbody>
          ${list.length ? list.map((p) => `
            <tr>
              <td><strong>${escapeHtml(p.bookingCode)}</strong><br><small>${formatDateTime(p.createdAt)}</small></td>
              <td>${p.method === 'CASH' ? 'Tunai' : 'Transfer'}</td>
              <td>${formatIDR(p.amount)}</td>
              <td>${renderStatusBadge(p.status)}</td>
            </tr>
          `).join('') : '<tr><td colspan="4" style="text-align:center;padding:1.5rem;">Belum ada riwayat pembayaran.</td></tr>'}
        </tbody>
      </table>
    `;
  });
}

function renderNotifications(root, session) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Notifikasi Saya</h2></div>
    <div class="panel"><div class="panel-body" id="custNotifList">Memuat notifikasi...</div></div>
  `;
  listenNotifications(session.user.uid, 'customer', (list) => {
    const box = document.getElementById('custNotifList');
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
        ${!n.isRead ? `<button type="button" class="btn btn-outline btn-sm mark-read" data-id="${n.id}">Tandai Dibaca</button>` : '<span class="badge badge-success">Dibaca</span>'}
      </div>
    `).join('');
    box.querySelectorAll('.mark-read').forEach((b) => b.addEventListener('click', () => markNotificationRead(b.dataset.id)));
  });
}

async function renderReviews(root, session) {
  const preBookingId = new URLSearchParams(window.location.search).get('bookingId') || '';
  const reviews = await listCustomerReviews(session.user.uid);

  listenCustomerBookings(session.user.uid, (bookings) => {
    const completedUnreviewed = bookings.filter((b) => b.status === 'COMPLETED' && !b.hasReviewed);

    root.innerHTML = `
      <div class="grid grid-2" style="align-items:start;">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Beri Ulasan Perjalanan</h2></div>
          <div class="panel-body">
            ${completedUnreviewed.length ? `
              <form id="reviewForm">
                <div class="form-group">
                  <label class="form-label">Pilih Perjalanan Selesai *</label>
                  <select id="revBooking" class="form-control" required>
                    ${completedUnreviewed.map((b) => `<option value="${b.id}" ${b.id === preBookingId ? 'selected' : ''}>${escapeHtml(b.bookingCode)} â€” ${escapeHtml(b.vehicleName)} (Driver: ${escapeHtml(b.driverName || '-')})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Rating Bintang (1â€“5) *</label>
                  <select id="revRating" class="form-control">
                    <option value="5">5 Bintang â€” Sangat Memuaskan</option>
                    <option value="4">4 Bintang â€” Bagus</option>
                    <option value="3">3 Bintang â€” Cukup</option>
                    <option value="2">2 Bintang â€” Kurang</option>
                    <option value="1">1 Bintang â€” Buruk</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Ulasan untuk Driver *</label>
                  <textarea id="revDriver" class="form-control" rows="2" required placeholder="Bagaimana keramahan dan ketepatan waktu Driver?"></textarea>
                </div>
                <div class="form-group">
                  <label class="form-label">Ulasan Layanan TOUR PENUJAK *</label>
                  <textarea id="revService" class="form-control" rows="3" required placeholder="Ceritakan pengalaman Anda bersama TOUR PENUJAK..."></textarea>
                </div>
                <button type="submit" class="btn btn-gold" style="width:100%;">Kirim Ulasan</button>
              </form>
            ` : '<p style="color:var(--color-muted-text);">Tidak ada perjalanan selesai yang menunggu ulasan Anda.</p>'}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Riwayat Ulasan Saya</h2></div>
          <div class="panel-body" style="display:grid;gap:0.85rem;">
            ${reviews.length ? reviews.map((r) => `
              <div style="padding:0.85rem;background:var(--color-cream);border-radius:12px;">
                <div style="color:var(--color-gold);">${'&#9733;'.repeat(r.rating || 5)}</div>
                <strong>${escapeHtml(r.bookingCode)}</strong> (Driver: ${escapeHtml(r.driverName || '-')})
                <p style="font-size:0.88rem;margin-top:0.25rem;">${escapeHtml(r.serviceReview || r.driverReview)}</p>
              </div>
            `).join('') : '<p style="color:var(--color-muted-text);">Belum ada ulasan yang dikirim.</p>'}
          </div>
        </div>
      </div>
    `;

    const form = document.getElementById('reviewForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = completedUnreviewed.find((x) => x.id === document.getElementById('revBooking').value);
        await submitReview({
          bookingId: b.id,
          bookingCode: b.bookingCode,
          customerId: session.user.uid,
          customerName: session.profile?.nama || 'Customer',
          driverId: b.driverId,
          driverName: b.driverName,
          rating: document.getElementById('revRating').value,
          driverReview: document.getElementById('revDriver').value.trim(),
          serviceReview: document.getElementById('revService').value.trim()
        });
        showToast('Terima kasih atas ulasan Anda!', 'success');
        renderReviews(root, session);
      });
    }
  });
}

function renderProfile(root, session) {
  let isEditing = false;

  function draw() {
    const p = session.profile || {};
    const initials = (p.nama || session.user?.email || 'C').trim().charAt(0).toUpperCase();

    root.innerHTML = `
      <div class="profile-card">
        <div class="profile-cover"></div>
        <div class="profile-header-row">
          <div class="profile-identity">
            <div class="profile-avatar-lg">
              ${p.photoURL ? `<img id="cpAvatarPreview" src="${escapeHtml(p.photoURL)}" alt="Foto Profil">` : `<span id="cpAvatarInitial">${initials}</span>`}
            </div>
            <div>
              <h2 style="font-size:1.4rem;margin-bottom:0.2rem;">${escapeHtml(p.nama || 'Customer')}</h2>
              <span class="badge badge-gold">CUSTOMER</span>
            </div>
          </div>
          ${!isEditing ? `<button type="button" id="cpEditToggleBtn" class="btn btn-primary btn-sm">&#9998; Edit Profil</button>` : ''}
        </div>

        ${!isEditing ? `
          <div class="biodata-grid">
            <div class="biodata-item"><span>Nama Lengkap</span><strong>${escapeHtml(p.nama || '-')}</strong></div>
            <div class="biodata-item"><span>Email</span><strong>${escapeHtml(session.user?.email || '-')}</strong></div>
            <div class="biodata-item"><span>Nomor Telepon / WhatsApp</span><strong>${escapeHtml(p.phone || 'Belum diisi')}</strong></div>
            <div class="biodata-item"><span>Alamat</span><strong>${escapeHtml(p.address || 'Belum diisi')}</strong></div>
            <div class="biodata-item"><span>Status Akun</span><strong>${renderStatusBadge(p.status === 'inactive' ? 'INACTIVE' : 'ACTIVE')}</strong></div>
          </div>
        ` : `
          <div style="padding:0 var(--space-xl) var(--space-xl);">
            <form id="custProfileForm">
              <div class="grid grid-2">
                <div class="form-group">
                  <label class="form-label">Nama Lengkap *</label>
                  <input type="text" id="cpName" class="form-control" required value="${escapeHtml(p.nama || '')}">
                </div>
                <div class="form-group">
                  <label class="form-label">Nomor Telepon / WhatsApp *</label>
                  <input type="tel" id="cpPhone" class="form-control" required value="${escapeHtml(p.phone || '')}">
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Alamat</label>
                <input type="text" id="cpAddr" class="form-control" value="${escapeHtml(p.address || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Upload Foto Profil Baru</label>
                <input type="file" id="cpPhoto" class="form-control" accept="image/*">
              </div>
              <div style="display:flex;gap:0.65rem;justify-content:flex-end;flex-wrap:wrap;">
                <button type="button" id="cpCancelBtn" class="btn btn-outline">Batal</button>
                <button type="submit" id="cpSaveBtn" class="btn btn-gold">Simpan Profil</button>
              </div>
            </form>
          </div>
        `}
      </div>
    `;

    if (!isEditing) {
      document.getElementById('cpEditToggleBtn').addEventListener('click', () => {
        isEditing = true;
        draw();
      });
    } else {
      document.getElementById('cpCancelBtn').addEventListener('click', () => {
        isEditing = false;
        draw();
      });

      document.getElementById('custProfileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('cpSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          let photoURL = p.photoURL || '';
          const file = document.getElementById('cpPhoto').files[0];
          if (file) photoURL = await uploadFileToStorage(file, `profiles/${session.user.uid}`);

          const updated = {
            nama: document.getElementById('cpName').value.trim(),
            phone: document.getElementById('cpPhone').value.trim(),
            address: document.getElementById('cpAddr').value.trim(),
            photoURL
          };

          await updateCustomerProfile(session.user.uid, updated);
          session.profile = { ...p, ...updated };

          const topAvatar = document.querySelector('.topbar-avatar');
          if (topAvatar && photoURL) topAvatar.innerHTML = `<img src="${escapeHtml(photoURL)}" alt="Avatar">`;
          const topName = document.querySelector('.topbar-user-info strong');
          if (topName) topName.textContent = updated.nama;

          isEditing = false;
          showToast('Profil berhasil diperbarui!', 'success');
          draw();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Simpan Profil';
        }
      });
    }
  }

  draw();
}
