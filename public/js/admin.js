/* admin.js — Ucab Admin Control Center logic */
(() => {
  'use strict';
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const fmtMoney = (n) => `₹${Number(n || 0).toFixed(2)}`;
  const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  function showToast(message, type = '') {
    const toast = $('#toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function statusBadgeClass(status) {
    if (status === 'completed') return 'badge-completed';
    if (status === 'cancelled') return 'badge-cancelled';
    return 'badge-other';
  }

  /* ---------------- Auth ---------------- */
  async function handleAdminLogin(e) {
    e.preventDefault();
    const email = $('#adminEmail').value.trim();
    const password = $('#adminPassword').value;
    try {
      const data = await Auth.apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, role: 'admin' }) });
      Auth.setSession(data.token, data.user);
      showAdminShell();
    } catch (err) {
      $('#adminLoginError').textContent = err.message;
    }
  }

  function showAdminShell() {
    $('#adminLoginWrap').classList.add('hidden');
    $('#adminShell').classList.remove('hidden');
    loadDashboard();
  }

  function logout() {
    Auth.clearSession();
    $('#adminShell').classList.add('hidden');
    $('#adminLoginWrap').classList.remove('hidden');
  }

  /* ---------------- Navigation ---------------- */
  function switchSection(name) {
    $$('.admin-nav-link[data-section]').forEach((b) => b.classList.toggle('active', b.dataset.section === name));
    $$('.admin-section').forEach((s) => s.classList.toggle('active', s.id === `section-${name}`));
    const loaders = { dashboard: loadDashboard, users: loadUsers, drivers: loadDrivers, bookings: loadBookings, payments: loadPayments, reports: loadDashboard };
    loaders[name]?.();
  }

  /* ---------------- Dashboard ---------------- */
  async function loadDashboard() {
    try {
      const data = await Auth.apiFetch('/admin/dashboard');
      const s = data.stats;
      $('#statGrid').innerHTML = `
        ${statCard('fa-users', s.totalUsers, 'Total Riders')}
        ${statCard('fa-id-card', s.totalDrivers, 'Total Drivers')}
        ${statCard('fa-car', s.totalBookings, 'Total Bookings')}
        ${statCard('fa-sack-dollar', fmtMoney(s.totalRevenue), 'Total Revenue')}
        ${statCard('fa-circle-check', s.completed, 'Completed Rides')}
        ${statCard('fa-ban', s.cancelled, 'Cancelled Rides')}
      `;
      $('#recentBookingsTable tbody').innerHTML = data.recentBookings.map((b) => `
        <tr>
          <td>${b.pickup.address} → ${b.destination.address}</td>
          <td>${b.cabType.toUpperCase()}</td>
          <td><span class="badge ${statusBadgeClass(b.status)}">${b.status.replace('_', ' ')}</span></td>
          <td>${fmtMoney(b.fare?.total)}</td>
          <td>${fmtDate(b.createdAt)}</td>
        </tr>
      `).join('') || emptyRow(5);

      // Reports section reuses this data
      const cabCounts = s.cabTypeBreakdown || {};
      const maxCount = Math.max(1, ...Object.values(cabCounts));
      $('#cabTypeBars').innerHTML = Object.keys(cabCounts).length
        ? Object.entries(cabCounts).map(([type, count]) => `
          <div class="bar-col">
            <span class="count">${count}</span>
            <div class="bar-fill" style="height:${(count / maxCount) * 100}%"></div>
            <label>${type}</label>
          </div>
        `).join('')
        : '<p class="muted">No booking data yet.</p>';

      $('#outcomeGrid').innerHTML = `
        <div class="outcome-item"><div class="num">${s.completed}</div><div class="lbl">Completed</div></div>
        <div class="outcome-item"><div class="num">${s.cancelled}</div><div class="lbl">Cancelled</div></div>
        <div class="outcome-item"><div class="num">${s.active}</div><div class="lbl">In Progress</div></div>
        <div class="outcome-item"><div class="num">${fmtMoney(s.totalRevenue)}</div><div class="lbl">Revenue</div></div>
      `;
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function statCard(icon, value, label) {
    return `<div class="stat-card"><i class="fa-solid ${icon}"></i><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`;
  }
  function emptyRow(cols) { return `<tr><td colspan="${cols}" class="muted">No data yet.</td></tr>`; }

  /* ---------------- Users ---------------- */
  async function loadUsers() {
    try {
      const data = await Auth.apiFetch('/admin/users');
      $('#usersTable tbody').innerHTML = data.users.map((u) => `
        <tr>
          <td>${u.name}</td><td>${u.email}</td><td>${u.phone}</td>
          <td><span class="badge ${u.isActive ? 'badge-active' : 'badge-inactive'}">${u.isActive ? 'Active' : 'Suspended'}</span></td>
          <td>${fmtDate(u.createdAt)}</td>
          <td><button class="btn btn-outline btn-sm btn-toggle-user" data-id="${u._id || u.id}">${u.isActive ? 'Suspend' : 'Activate'}</button></td>
        </tr>
      `).join('') || emptyRow(6);

      $$('.btn-toggle-user').forEach((btn) => btn.addEventListener('click', async () => {
        try { await Auth.apiFetch(`/admin/users/${btn.dataset.id}/toggle-active`, { method: 'PATCH' }); loadUsers(); }
        catch (err) { showToast(err.message, 'error'); }
      }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Drivers ---------------- */
  async function loadDrivers() {
    try {
      const data = await Auth.apiFetch('/admin/drivers');
      $('#driversTable tbody').innerHTML = data.drivers.map((d) => `
        <tr>
          <td>${d.name}</td><td>${d.vehicleModel} (${d.vehicleType})</td><td>${d.vehicleNumber}</td>
          <td><i class="fa-solid fa-star" style="color:var(--accent-amber)"></i> ${d.rating}</td>
          <td><span class="badge ${d.isAvailable ? 'badge-active' : 'badge-inactive'}">${d.isAvailable ? 'Available' : 'Offline'}</span></td>
        </tr>
      `).join('') || emptyRow(5);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Bookings ---------------- */
  async function loadBookings() {
    try {
      const data = await Auth.apiFetch('/admin/bookings');
      $('#bookingsTable tbody').innerHTML = data.bookings.map((b) => `
        <tr>
          <td>${b.pickup.address} → ${b.destination.address}</td>
          <td>${b.cabType.toUpperCase()}</td>
          <td><span class="badge ${statusBadgeClass(b.status)}">${b.status.replace('_', ' ')}</span></td>
          <td>${fmtMoney(b.fare?.total)}</td>
          <td>${(b.paymentMethod || '').replace('_', ' ')}</td>
          <td>${fmtDate(b.createdAt)}</td>
        </tr>
      `).join('') || emptyRow(6);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Payments ---------------- */
  async function loadPayments() {
    try {
      const data = await Auth.apiFetch('/admin/payments');
      $('#paymentsTable tbody').innerHTML = data.payments.map((p) => `
        <tr>
          <td>${p.invoiceNumber}</td><td>${fmtMoney(p.amount)}</td>
          <td>${(p.method || '').replace('_', ' ')}</td>
          <td><span class="badge badge-active">${p.status}</span></td>
          <td>${fmtDate(p.createdAt)}</td>
        </tr>
      `).join('') || emptyRow(5);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Init ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    $('#adminLoginForm').addEventListener('submit', handleAdminLogin);
    $('#btnAdminLogout').addEventListener('click', logout);
    $$('.admin-nav-link[data-section]').forEach((b) => b.addEventListener('click', () => switchSection(b.dataset.section)));

    const user = Auth.getUser();
    if (Auth.isLoggedIn() && user?.role === 'admin') showAdminShell();
  });
})();
