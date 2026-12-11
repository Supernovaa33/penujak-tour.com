// ==========================================================================
// TOUR PENUJAK — Driver Dashboard Controller (Operational Ride-Hailing UI)
// ==========================================================================

import {
  collection,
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
  listenDriverBookings,
  TRIP_STATUS_FLOW,
  updateTripStatus
} from '../services/booking-service.js';
import {
  getDriverById,
  setDriverAvailability,
  updateDriverProfile
} from '../services/driver-service.js';
import { listenChatRoomsForUser, listenMessages, sendChatMessage } from '../services/chat-service.js';
import { listenNotifications, markNotificationRead } from '../services/notification-service.js';
import { getSiteSettings } from '../services/site-settings.js';

export const DRIVER_NAV_ITEMS = [
  { id: 'overview', href: 'index.html', icon: '&#128664;', i18n: 'dash.overview' },
  { id: 'my-orders', href: 'my-orders.html', icon: '&#128203;', i18n: 'dash.myOrders' },
  { id: 'order-detail', href: 'order-detail.html', icon: '&#129517;', i18n: 'dash.orderDetail' },
  { id: 'chat', href: 'chat.html', icon: '&#128172;', i18n: 'dash.liveChat' },
  { id: 'schedule', href: 'schedule.html', icon: '&#128197;', i18n: 'dash.schedule' },
  { id: 'earnings', href: 'earnings.html', icon: '&#128176;', i18n: 'dash.earnings' },
  { id: 'notifications', href: 'notifications.html', icon: '&#128276;', i18n: 'dash.notifications' },
  { id: 'profile', href: 'profile.html', icon: '&#128100;', i18n: 'dash.profile' }
];

const TRIP_BUTTON_LABELS = {
  HEADING_TO_PICKUP: 'Menuju Lokasi Penjemputan',
  ARRIVED_AT_PICKUP: 'Tiba di Titik Jemput',
  PASSENGER_PICKED_UP: 'Penumpang Sudah Naik',
  ON_TRIP: 'Mulai Perjalanan (On Trip)',
  COMPLETED: 'Selesaikan Perjalanan (Complete Trip)'
};

export async function initDriverPage(pageId) {
  const session = await requireRole('driver');
  const root = document.getElementById('driverMain');

  let unreadNotifs = 0;
  listenNotifications(session.user.uid, 'driver', (list) => {
    unreadNotifs = list.filter((n) => !n.isRead).length;
    const badgeEl = document.querySelector('.topbar-notif');
    if (badgeEl) {
      badgeEl.innerHTML = `&#128276;${unreadNotifs > 0 ? `<span class="notif-dot">${unreadNotifs}</span>` : ''}`;
    }
  });

  await initDashboardShell({
    roleTitleKey: 'dash.driverPanel',
    navItems: DRIVER_NAV_ITEMS,
    activeId: pageId,
    session,
    unreadCount: unreadNotifs
  });

  switch (pageId) {
    case 'overview':
      return renderOverview(root, session);
    case 'my-orders':
      return renderMyOrders(root, session);
    case 'order-detail':
      return renderOrderDetail(root, session);
    case 'chat':
      return renderChat(root, session);
    case 'schedule':
      return renderSchedule(root, session);
    case 'earnings':
      return renderEarnings(root, session);
    case 'notifications':
      return renderNotifications(root, session);
    case 'profile':
      return renderProfile(root, session);
    default:
      return renderOverview(root, session);
  }
}

async function renderOverview(root, session) {
  const driverDoc = (await getDriverById(session.user.uid)) || {};
  const todayStr = new Date().toISOString().split('T')[0];

  listenDriverBookings(session.user.uid, (bookings) => {
    const activeOrders = bookings.filter((b) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status));
    const todayOrders = bookings.filter((b) => b.travelDate === todayStr && !['CANCELLED', 'REJECTED'].includes(b.status));
    const nextOrder = activeOrders[0];
    const currentStatus = driverDoc.availabilityStatus || 'AVAILABLE';

    root.innerHTML = `
      <div class="driver-status-bar">
        <div>
          <h2>Halo, Driver ${escapeHtml(session.profile?.nama || '')}</h2>
          <p style="color:rgba(255,255,255,0.8);font-size:0.9rem;">Atur status ketersediaan Anda untuk menerima penugasan dari Admin.</p>
        </div>
        <div class="driver-status-pills" id="driverAvailPills">
          ${['AVAILABLE', 'ASSIGNED', 'ON_TRIP', 'OFFLINE'].map((st) => `
            <button type="button" class="status-pill-btn ${currentStatus === st ? 'active' : ''}" data-status="${st}">
              ${st.replace(/_/g, ' ')}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div><div class="stat-label">Total Perjalanan</div><div class="stat-value">${driverDoc.completedTrips || 0}</div></div><div class="stat-icon">&#9989;</div></div>
        <div class="stat-card"><div><div class="stat-label">Perjalanan Hari Ini</div><div class="stat-value">${todayOrders.length}</div></div><div class="stat-icon">&#128197;</div></div>
        <div class="stat-card"><div><div class="stat-label">Pesanan Aktif</div><div class="stat-value">${activeOrders.length}</div></div><div class="stat-icon">&#128664;</div></div>
        <div class="stat-card"><div><div class="stat-label">Total Pendapatan</div><div class="stat-value">${formatIDR(driverDoc.totalEarnings || 0)}</div></div><div class="stat-icon">&#128176;</div></div>
        <div class="stat-card"><div><div class="stat-label">Rating Driver</div><div class="stat-value">${driverDoc.ratingAverage || 5.0} &#9733;</div></div><div class="stat-icon">&#11088;</div></div>
      </div>

      ${nextOrder ? `
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">Penugasan Aktif Berikutnya (${escapeHtml(nextOrder.bookingCode)})</h3>
            ${renderStatusBadge(nextOrder.status)}
          </div>
          <div class="panel-body" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
            <div>
              <strong>Customer: ${escapeHtml(nextOrder.customerName)}</strong> (${escapeHtml(nextOrder.customerPhone || '-')})
              <div>${escapeHtml(nextOrder.vehicleName)} &bull; ${escapeHtml(nextOrder.travelDate)} (${escapeHtml(nextOrder.pickupTime || '-')})</div>
              <div style="color:var(--color-muted-text);font-size:0.9rem;">Jemput: ${escapeHtml(nextOrder.pickupLocation)} &rarr; ${escapeHtml(nextOrder.destination)}</div>
            </div>
            <a href="order-detail.html?id=${nextOrder.id}" class="btn btn-gold">Buka Panel Perjalanan</a>
          </div>
        </div>
      ` : '<div class="empty-state"><h3>Belum Ada Penugasan Aktif</h3><p>Admin akan mengirimkan penugasan booking langsung ke dashboard Anda.</p></div>'}
    `;

    root.querySelectorAll('.status-pill-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextSt = btn.dataset.status;
        await setDriverAvailability(session.user.uid, nextSt);
        driverDoc.availabilityStatus = nextSt;
        root.querySelectorAll('.status-pill-btn').forEach((b) => b.classList.toggle('active', b.dataset.status === nextSt));
        showToast(`Status ketersediaan diubah ke ${nextSt}.`, 'success');
      });
    });
  });
}

function renderMyOrders(root, session) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Pesanan Ditugaskan ke Saya</h2></div>
    <div class="panel"><div class="table-wrap" id="drvOrdersWrap"></div></div>
  `;

  listenDriverBookings(session.user.uid, (list) => {
    const wrap = document.getElementById('drvOrdersWrap');
    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>Kode</th><th>Customer</th><th>Kendaraan</th><th>Jadwal</th><th>Jemput &rarr; Tujuan</th><th>Bayar</th><th>Status</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          ${list.length ? list.map((b) => {
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.pickupLocation || '')}`;
            return `
              <tr>
                <td><strong>${escapeHtml(b.bookingCode)}</strong></td>
                <td>${escapeHtml(b.customerName)}<br><small>${escapeHtml(b.customerPhone || '-')}</small></td>
                <td>${escapeHtml(b.vehicleName)}</td>
                <td>${escapeHtml(b.travelDate)}<br><small>${escapeHtml(b.pickupTime || '-')} (${b.durationDays}h)</small></td>
                <td>${escapeHtml(b.pickupLocation)} &rarr; ${escapeHtml(b.destination)}</td>
                <td>${renderStatusBadge(b.paymentStatus || 'UNPAID')}</td>
                <td>${renderStatusBadge(b.status)}</td>
                <td>
                  <div style="display:flex;gap:0.4rem;">
                    <a href="order-detail.html?id=${b.id}" class="btn btn-primary btn-sm">Kelola Trip</a>
                    <a href="${mapsUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Maps</a>
                  </div>
                </td>
              </tr>
            `;
          }).join('') : '<tr><td colspan="8" style="text-align:center;padding:2rem;">Belum ada penugasan dari Admin.</td></tr>'}
        </tbody>
      </table>
    `;
  });
}

async function renderOrderDetail(root, session) {
  let bookingId = new URLSearchParams(window.location.search).get('id');
  const settings = await getSiteSettings();

  listenDriverBookings(session.user.uid, (bookings) => {
    if (!bookings.length) {
      root.innerHTML = `<div class="empty-state"><h3>Belum Ada Perjalanan</h3><p>Menunggu penugasan booking dari Admin.</p></div>`;
      return;
    }

    const b = bookings.find((x) => x.id === bookingId) || bookings[0];
    bookingId = b.id;

    const currIdx = TRIP_STATUS_FLOW.indexOf(b.status);
    const nextStatus = currIdx !== -1 && currIdx < TRIP_STATUS_FLOW.length - 1
      ? TRIP_STATUS_FLOW[currIdx + 1]
      : null;

    const waPhone = (b.customerPhone || '').replace(/\D/g, '').replace(/^0/, '62');
    const pickupMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.pickupLocation || '')}`;
    const destMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.destination || '')}`;

    root.innerHTML = `
      <div class="toolbar">
        <h2 style="font-size:1.35rem;">Detail Perjalanan — ${escapeHtml(b.bookingCode)}</h2>
        <select id="drvSwitchOrder" class="form-control" style="width:260px;">
          ${bookings.map((x) => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${escapeHtml(x.bookingCode)} — ${escapeHtml(x.customerName)}</option>`).join('')}
        </select>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Kontrol Status Perjalanan (Realtime)</h3>
          ${renderStatusBadge(b.status)}
        </div>
        <div class="panel-body">
          <div class="trip-stepper">
            ${TRIP_STATUS_FLOW.map((st, idx) => `
              <div class="trip-step ${currIdx > idx ? 'done' : currIdx === idx ? 'current' : ''}">
                ${st.replace(/_/g, ' ')}
              </div>
            `).join('')}
          </div>

          ${nextStatus ? `
            <div style="margin-top:1rem;">
              <button type="button" id="drvAdvanceBtn" class="btn btn-gold btn-lg" style="width:100%;">
                ${TRIP_BUTTON_LABELS[nextStatus] || nextStatus}
              </button>
            </div>
          ` : '<div class="notice-banner" style="margin-top:1rem;margin-bottom:0;"><span>&#9989;</span><div>Perjalanan ini telah selesai.</div></div>'}
        </div>
      </div>

      <div class="grid grid-2">
        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Informasi Customer & Kontak</h3></div>
          <div class="panel-body" style="display:grid;gap:0.65rem;">
            <div><strong>Nama Customer:</strong> ${escapeHtml(b.customerName)}</div>
            <div><strong>Nomor Telepon:</strong> ${escapeHtml(b.customerPhone || '-')}</div>
            <div><strong>Jumlah Penumpang:</strong> ${b.passengers || 1} orang</div>
            <div><strong>Catatan Customer:</strong> ${escapeHtml(b.notes || '-')}</div>
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.5rem;">
              <a href="chat.html?chatId=${b.id}" class="btn btn-primary">Live Chat Customer</a>
              ${waPhone ? `<a href="https://wa.me/${waPhone}" target="_blank" rel="noopener" class="btn btn-gold">WhatsApp Customer</a>` : ''}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><h3 class="panel-title">Rute, Kendaraan & Pembayaran</h3></div>
          <div class="panel-body" style="display:grid;gap:0.65rem;">
            <div><strong>Kendaraan:</strong> ${escapeHtml(b.vehicleName)} (${escapeHtml(b.vehiclePlate || '-')})</div>
            <div><strong>Tanggal & Jam Jemput:</strong> ${escapeHtml(b.travelDate)} &bull; ${escapeHtml(b.pickupTime || '-')}</div>
            <div><strong>Lokasi Jemput:</strong> ${escapeHtml(b.pickupLocation)}</div>
            <div><strong>Tujuan:</strong> ${escapeHtml(b.destination)}</div>
            <div><strong>Tagihan / Pembayaran:</strong> ${formatIDR(b.finalPrice || b.estimatedPrice)} (${renderStatusBadge(b.paymentStatus || 'UNPAID')})</div>
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.5rem;">
              <a href="${pickupMap}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Navigasi Titik Jemput</a>
              <a href="${destMap}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Navigasi Tujuan</a>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('drvSwitchOrder').addEventListener('change', (e) => {
      window.location.href = `order-detail.html?id=${e.target.value}`;
    });

    const advBtn = document.getElementById('drvAdvanceBtn');
    if (advBtn && nextStatus) {
      advBtn.addEventListener('click', async () => {
        advBtn.disabled = true;
        try {
          await updateTripStatus(b.id, nextStatus, settings.driverCommissionRate || 20);
          showToast(`Status perjalanan diperbarui ke ${nextStatus.replace(/_/g, ' ')}!`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
          advBtn.disabled = false;
        }
      });
    }
  });
}

function renderChat(root, session) {
  let activeChatId = new URLSearchParams(window.location.search).get('chatId') || null;
  let activeRoom = null;
  let unsubMsgs = null;

  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Live Chat dengan Customer</h2></div>
    <div class="chat-shell">
      <div class="chat-list" id="drvChatList"><div style="padding:1rem;">Memuat percakapan...</div></div>
      <div class="chat-window">
        <div class="chat-header" id="drvChatHeader"><strong>Pilih booking di sebelah kiri</strong></div>
        <div class="chat-messages" id="drvChatMessages"><div style="margin:auto;color:var(--color-muted-text);">Belum ada percakapan dipilih.</div></div>
        <form class="chat-input-bar" id="drvChatForm" style="display:none;">
          <input type="text" id="drvChatInput" class="form-control" placeholder="Tulis pesan ke Customer..." required>
          <button type="submit" class="btn btn-primary">Kirim</button>
        </form>
      </div>
    </div>
  `;

  function openRoom(room) {
    activeRoom = room;
    activeChatId = room.id;
    document.getElementById('drvChatHeader').innerHTML = `<strong>${escapeHtml(room.bookingCode || 'Trip')} — ${escapeHtml(room.customerName)}</strong>`;
    document.getElementById('drvChatForm').style.display = 'flex';
    if (unsubMsgs) unsubMsgs();
    unsubMsgs = listenMessages(room.id, (msgs) => {
      const box = document.getElementById('drvChatMessages');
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

  listenChatRoomsForUser(session.user.uid, 'driver', (rooms) => {
    const listEl = document.getElementById('drvChatList');
    if (!rooms.length) {
      listEl.innerHTML = '<div style="padding:1.25rem;color:var(--color-muted-text);">Belum ada percakapan booking.</div>';
      return;
    }
    listEl.innerHTML = rooms.map((r) => `
      <div class="chat-room-item ${r.id === activeChatId ? 'active' : ''}" data-id="${r.id}">
        <strong>${escapeHtml(r.bookingCode || r.id)}</strong>
        <div style="font-size:0.82rem;color:var(--color-muted-text);">${escapeHtml(r.customerName)}</div>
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

  document.getElementById('drvChatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeRoom) return;
    const input = document.getElementById('drvChatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await sendChatMessage({
      chatId: activeRoom.id,
      senderId: session.user.uid,
      senderName: session.profile?.nama || 'Driver',
      senderRole: 'driver',
      text,
      recipientId: activeRoom.customerId,
      bookingCode: activeRoom.bookingCode
    });
  });
}

function renderSchedule(root, session) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Jadwal & Riwayat Perjalanan</h2></div>
    <div class="panel"><div class="table-wrap" id="drvScheduleWrap"></div></div>
  `;

  listenDriverBookings(session.user.uid, (list) => {
    const wrap = document.getElementById('drvScheduleWrap');
    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Tanggal & Jam</th><th>Kode</th><th>Customer</th><th>Kendaraan</th><th>Rute</th><th>Status</th></tr></thead>
        <tbody>
          ${list.length ? list.map((b) => `
            <tr>
              <td><strong>${escapeHtml(b.travelDate)}</strong><br><small>${escapeHtml(b.pickupTime || '-')} (${b.durationDays} hari)</small></td>
              <td>${escapeHtml(b.bookingCode)}</td>
              <td>${escapeHtml(b.customerName)}</td>
              <td>${escapeHtml(b.vehicleName)}</td>
              <td>${escapeHtml(b.pickupLocation)} &rarr; ${escapeHtml(b.destination)}</td>
              <td>${renderStatusBadge(b.status)}</td>
            </tr>
          `).join('') : '<tr><td colspan="6" style="text-align:center;padding:2rem;">Belum ada jadwal perjalanan.</td></tr>'}
        </tbody>
      </table>
    `;
  });
}

async function renderEarnings(root, session) {
  const [driverDoc, txSnap, settings] = await Promise.all([
    getDriverById(session.user.uid),
    getDocs(query(collection(db, 'transactions'), where('driverId', '==', session.user.uid))),
    getSiteSettings()
  ]);

  const txs = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  txs.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  root.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div><div class="stat-label">Total Perjalanan Selesai</div><div class="stat-value">${driverDoc?.completedTrips || 0}</div></div><div class="stat-icon">&#9989;</div></div>
      <div class="stat-card"><div><div class="stat-label">Total Pendapatan Driver</div><div class="stat-value">${formatIDR(driverDoc?.totalEarnings || 0)}</div></div><div class="stat-icon">&#128176;</div></div>
      <div class="stat-card"><div><div class="stat-label">Skema Komisi Driver</div><div class="stat-value">${settings.driverCommissionRate ?? 20}%</div></div><div class="stat-icon">&#128200;</div></div>
    </div>

    <div class="panel">
      <div class="panel-header"><h2 class="panel-title">Rincian Pendapatan per Perjalanan</h2></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Kode Booking</th><th>Nilai Trip</th><th>Komisi (%)</th><th>Pendapatan Driver</th><th>Tanggal</th></tr></thead>
          <tbody>
            ${txs.length ? txs.map((tx) => `
              <tr>
                <td><strong>${escapeHtml(tx.bookingCode)}</strong></td>
                <td>${formatIDR(tx.grossAmount)}</td>
                <td>${tx.commissionRate}%</td>
                <td><strong style="color:var(--color-success);">${formatIDR(tx.driverCommission)}</strong></td>
                <td>${formatDateTime(tx.createdAt)}</td>
              </tr>
            `).join('') : '<tr><td colspan="5" style="text-align:center;padding:2rem;">Belum ada riwayat pendapatan perjalanan selesai.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderNotifications(root, session) {
  root.innerHTML = `
    <div class="toolbar"><h2 style="font-size:1.35rem;">Notifikasi Driver</h2></div>
    <div class="panel"><div class="panel-body" id="drvNotifList">Memuat notifikasi...</div></div>
  `;

  listenNotifications(session.user.uid, 'driver', (list) => {
    const box = document.getElementById('drvNotifList');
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

async function renderProfile(root, session) {
  let driverDoc = (await getDriverById(session.user.uid)) || {};
  let isEditing = false;

  function draw() {
    const nama = driverDoc.nama || session.profile?.nama || 'Driver';
    const photoURL = driverDoc.photoURL || session.profile?.photoURL || '';
    const phone = driverDoc.phone || session.profile?.phone || '';
    const initials = nama.trim().charAt(0).toUpperCase();

    root.innerHTML = `
      <div class="profile-card">
        <div class="profile-cover"></div>
        <div class="profile-header-row">
          <div class="profile-identity">
            <div class="profile-avatar-lg">
              ${photoURL ? `<img src="${escapeHtml(photoURL)}" alt="Foto Driver">` : initials}
            </div>
            <div>
              <h2 style="font-size:1.4rem;margin-bottom:0.2rem;">${escapeHtml(nama)}</h2>
              <span class="badge badge-gold">DRIVER &bull; ${driverDoc.ratingAverage || 5.0} &#9733;</span>
            </div>
          </div>
          ${!isEditing ? `<button type="button" id="dpEditToggleBtn" class="btn btn-primary btn-sm">&#9998; Edit Profil</button>` : ''}
        </div>

        ${!isEditing ? `
          <div class="biodata-grid">
            <div class="biodata-item"><span>Nama Lengkap</span><strong>${escapeHtml(nama)}</strong></div>
            <div class="biodata-item"><span>Email</span><strong>${escapeHtml(session.user?.email || '-')}</strong></div>
            <div class="biodata-item"><span>Nomor WhatsApp</span><strong>${escapeHtml(phone || 'Belum diisi')}</strong></div>
            <div class="biodata-item"><span>Nomor SIM</span><strong>${escapeHtml(driverDoc.licenseNumber || 'Belum diisi')}</strong></div>
            <div class="biodata-item"><span>Kendaraan Utama</span><strong>${escapeHtml(driverDoc.vehicleName || 'Belum ditentukan Admin')}</strong></div>
            <div class="biodata-item"><span>Total Perjalanan</span><strong>${driverDoc.completedTrips || 0} perjalanan</strong></div>
          </div>
        ` : `
          <div style="padding:0 var(--space-xl) var(--space-xl);">
            <form id="drvProfileForm">
              <div class="grid grid-2">
                <div class="form-group">
                  <label class="form-label">Nama Lengkap *</label>
                  <input type="text" id="dpName" class="form-control" required value="${escapeHtml(nama)}">
                </div>
                <div class="form-group">
                  <label class="form-label">Nomor WhatsApp *</label>
                  <input type="tel" id="dpPhone" class="form-control" required value="${escapeHtml(phone)}">
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Nomor SIM</label>
                <input type="text" id="dpSim" class="form-control" value="${escapeHtml(driverDoc.licenseNumber || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Upload Foto Profil Baru</label>
                <input type="file" id="dpPhoto" class="form-control" accept="image/*">
              </div>
              <div style="display:flex;gap:0.65rem;justify-content:flex-end;flex-wrap:wrap;">
                <button type="button" id="dpCancelBtn" class="btn btn-outline">Batal</button>
                <button type="submit" id="dpSaveBtn" class="btn btn-gold">Simpan Profil</button>
              </div>
            </form>
          </div>
        `}
      </div>
    `;

    if (!isEditing) {
      document.getElementById('dpEditToggleBtn').addEventListener('click', () => {
        isEditing = true;
        draw();
      });
    } else {
      document.getElementById('dpCancelBtn').addEventListener('click', () => {
        isEditing = false;
        draw();
      });

      document.getElementById('drvProfileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('dpSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
        try {
          let nextPhoto = photoURL;
          const file = document.getElementById('dpPhoto').files[0];
          if (file) nextPhoto = await uploadFileToStorage(file, `drivers/${session.user.uid}`);

          const updated = {
            nama: document.getElementById('dpName').value.trim(),
            phone: document.getElementById('dpPhone').value.trim(),
            licenseNumber: document.getElementById('dpSim').value.trim(),
            photoURL: nextPhoto
          };

          await updateDriverProfile(session.user.uid, updated);
          driverDoc = { ...driverDoc, ...updated };
          session.profile = { ...(session.profile || {}), ...updated };

          const topAvatar = document.querySelector('.topbar-avatar');
          if (topAvatar && nextPhoto) topAvatar.innerHTML = `<img src="${escapeHtml(nextPhoto)}" alt="Avatar">`;
          const topName = document.querySelector('.topbar-user-info strong');
          if (topName) topName.textContent = updated.nama;

          isEditing = false;
          showToast('Profil Driver diperbarui!', 'success');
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
