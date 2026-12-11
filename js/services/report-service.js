// ==========================================================================
// TOUR PENUJAK â€” Reports & Analytics Service (Real Firestore Aggregations)
// ==========================================================================

import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import { db } from '../firebase/config.js';

export async function buildAnalyticsReport({ startDate = '', endDate = '' } = {}) {
  const [bookingsSnap, paymentsSnap, driversSnap, vehiclesSnap, usersSnap] = await Promise.all([
    getDocs(collection(db, 'bookings')),
    getDocs(collection(db, 'payments')),
    getDocs(collection(db, 'drivers')),
    getDocs(collection(db, 'vehicles')),
    getDocs(collection(db, 'users'))
  ]);

  const inRange = (dateStr) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  const bookings = bookingsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((b) => inRange(b.travelDate));

  const payments = paymentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const drivers = driversSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const vehicles = vehiclesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const paidPayments = payments.filter((p) => p.status === 'PAID');
  const totalRevenue = paidPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const transferRevenue = paidPayments
    .filter((p) => p.method === 'BANK_TRANSFER')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const cashRevenue = paidPayments
    .filter((p) => p.method === 'CASH')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Top vehicles
  const vehicleCounts = {};
  bookings.forEach((b) => {
    const key = b.vehicleName || 'Lainnya';
    vehicleCounts[key] = (vehicleCounts[key] || 0) + 1;
  });

  // Top drivers
  const topDrivers = [...drivers].sort(
    (a, b) => Number(b.completedTrips || 0) - Number(a.completedTrips || 0)
  );

  // Monthly booking buckets
  const monthlyCounts = {};
  bookings.forEach((b) => {
    const monthKey = (b.travelDate || '').slice(0, 7) || 'N/A';
    monthlyCounts[monthKey] = (monthlyCounts[monthKey] || 0) + 1;
  });

  return {
    totalBookings: bookings.length,
    pendingBookings: bookings.filter((b) => b.status === 'PENDING_APPROVAL').length,
    approvedBookings: bookings.filter((b) => ['APPROVED_WAITING_DRIVER', 'DRIVER_ASSIGNED'].includes(b.status)).length,
    ongoingBookings: bookings.filter((b) => ['HEADING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PASSENGER_PICKED_UP', 'ON_TRIP'].includes(b.status)).length,
    completedBookings: bookings.filter((b) => b.status === 'COMPLETED').length,
    cancelledBookings: bookings.filter((b) => ['CANCELLED', 'REJECTED'].includes(b.status)).length,
    totalCustomers: users.filter((u) => u.role === 'customer').length,
    activeCustomers: users.filter((u) => u.role === 'customer' && u.status !== 'inactive').length,
    totalDrivers: drivers.length,
    availableDrivers: drivers.filter((d) => d.availabilityStatus === 'AVAILABLE' && d.accountStatus !== 'inactive').length,
    totalVehicles: vehicles.length,
    totalRevenue,
    transferRevenue,
    cashRevenue,
    pendingPaymentsCount: payments.filter((p) => p.status === 'WAITING_VERIFICATION').length,
    vehicleCounts,
    topDrivers,
    monthlyCounts,
    bookings,
    payments
  };
}
