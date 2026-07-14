/* app.js — Ucab frontend application logic */
(() => {
  'use strict';

  /* ---------------- State ---------------- */
  const state = {
    pickup: null,
    destination: null,
    estimates: [],
    selectedCab: null,
    booking: null,
    driver: null,
    rideTimerInterval: null,
    rideTimerSeconds: 0,
    statusSimTimeout: null,
    socket: null,
  };

  const STATUS_ORDER = ['searching', 'assigned', 'arriving', 'started', 'in_progress', 'completed'];
  const STATUS_LABELS = {
    searching: 'Searching Driver', assigned: 'Driver Assigned', arriving: 'Driver Arriving',
    started: 'Ride Started', in_progress: 'Ride In Progress', completed: 'Ride Completed',
  };

  /* ---------------- Utility ---------------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const fmtMoney = (n) => `₹${Number(n || 0).toFixed(2)}`;

  function showToast(message, type = '') {
    const toast = $('#toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function navigate(pageId) {
    $$('.page').forEach((p) => p.classList.remove('active'));
    const target = $(`#page-${pageId}`);
    if (target) target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (pageId === 'history') loadHistory();
    if (pageId === 'profile') loadProfile();
  }

  /* ---------------- Auth UI ---------------- */
  function refreshAuthUI() {
    const loggedIn = Auth.isLoggedIn();
    $('#navAuth').classList.toggle('hidden', loggedIn);
    $('#navUser').classList.toggle('hidden', !loggedIn);
    if (loggedIn) {
      const user = Auth.getUser();
      $('#navUserName').textContent = user?.name || 'Rider';
      $('#navUserPhoto').src = user?.photo || 'https://api.dicebear.com/7.x/notionists/svg?seed=rider';
    }
  }

  function openAuthModal(tab = 'login') {
    $('#authModal').classList.add('active');
    switchAuthTab(tab);
  }
  function closeAuthModal() { $('#authModal').classList.remove('active'); }

  function switchAuthTab(tab) {
    $$('#authModal .tab').forEach((t) => t.classList.toggle('active', t.dataset.authtab === tab));
    $('#loginForm').classList.toggle('hidden', tab !== 'login');
    $('#signupForm').classList.toggle('hidden', tab !== 'signup');
  }

  async function handleLogin(e) {
    e.preventDefault();
    const email = $('#loginEmail').value.trim();
    const password = $('#loginPassword').value;
    try {
      const data = await Auth.apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, role: 'rider' }) });
      Auth.setSession(data.token, data.user);
      refreshAuthUI();
      closeAuthModal();
      showToast(`Welcome back, ${data.user.name}!`, 'success');
    } catch (err) {
      $('#loginError').textContent = err.message;
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    const name = $('#signupName').value.trim();
    const email = $('#signupEmail').value.trim();
    const phone = $('#signupPhone').value.trim();
    const password = $('#signupPassword').value;
    try {
      const data = await Auth.apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password, role: 'rider' }),
      });
      Auth.setSession(data.token, data.user);
      refreshAuthUI();
      closeAuthModal();
      showToast(`Account created — welcome, ${data.user.name}!`, 'success');
    } catch (err) {
      $('#signupError').textContent = err.message;
    }
  }

  function logout() {
    Auth.clearSession();
    refreshAuthUI();
    navigate('home');
    showToast('Logged out');
  }

  /* ---------------- Booking: search & estimates ---------------- */
  async function handleBookingSearch(e) {
    e.preventDefault();
    const pickupVal = $('#pickupInput').value.trim();
    const destVal = $('#destinationInput').value.trim();
    if (!pickupVal || !destVal) return;

    state.pickup = { address: pickupVal };
    state.destination = { address: destVal };

    if (!Auth.isLoggedIn()) {
      showToast('Please log in to search for rides');
      openAuthModal('login');
      return;
    }

    try {
      const data = await Auth.apiFetch('/bookings/estimate', {
        method: 'POST',
        body: JSON.stringify({ pickup: state.pickup, destination: state.destination }),
      });
      state.estimates = data.estimates;
      renderCabOptions();
      renderAiStrip();
      $('#cabOptionsSection').classList.remove('hidden');
      $('#cabOptionsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderCabOptions() {
    $('#routeSummary').textContent = `${state.pickup.address} → ${state.destination.address} · ${state.estimates[0]?.distanceKm ?? '—'} km`;
    const grid = $('#cabGrid');
    grid.innerHTML = state.estimates.map((c) => `
      <div class="cab-card" data-cab="${c.cabType}">
        <div class="cab-emoji">${c.image}</div>
        <div class="cab-name">${c.name}</div>
        <div class="cab-sub">Up to ${c.capacity} passengers</div>
        <div class="cab-stats">
          <span><i class="fa-solid fa-clock"></i>${c.etaMin} min away</span>
          <span><i class="fa-solid fa-star"></i>${c.driverRating}</span>
        </div>
        <div class="cab-stats">
          <span><i class="fa-solid fa-route"></i>${c.distanceKm} km</span>
          <span><i class="fa-solid fa-hourglass"></i>${c.durationMin} min ride</span>
        </div>
        <div class="cab-fare">${fmtMoney(c.fare.total)} <small>estimated</small></div>
        <button class="btn btn-primary btn-block btn-book-cab" data-cab="${c.cabType}">Book Ride</button>
      </div>
    `).join('');

    $$('.btn-book-cab').forEach((btn) => btn.addEventListener('click', () => bookCab(btn.dataset.cab)));
  }

  async function renderAiStrip() {
    const strip = $('#aiStrip');
    strip.innerHTML = '';
    try {
      const [nearest, cheapest, share] = await Promise.all([
        Auth.apiFetch('/ai/nearest-cab', { method: 'POST', body: JSON.stringify({ pickup: state.pickup, destination: state.destination }) }),
        Auth.apiFetch('/ai/cheapest-ride', { method: 'POST', body: JSON.stringify({ pickup: state.pickup, destination: state.destination }) }),
        Auth.apiFetch('/ai/ride-sharing', { method: 'POST', body: JSON.stringify({ pickup: state.pickup, destination: state.destination }) }),
      ]);
      strip.innerHTML = `
        <span class="ai-chip"><i class="fa-solid fa-bolt"></i> Fastest: ${nearest.result.recommendation.name} (${nearest.result.recommendation.etaMin} min)</span>
        <span class="ai-chip"><i class="fa-solid fa-sack-dollar"></i> Cheapest: ${cheapest.result.recommendation.name} (${fmtMoney(cheapest.result.recommendation.fare.total)})</span>
        <span class="ai-chip"><i class="fa-solid fa-people-arrows"></i> Share & save ${share.result.estimatedSavingsPercent}%</span>
      `;
    } catch { /* AI strip is non-critical, fail silently */ }
  }

  function bookCab(cabType) {
    state.selectedCab = cabType;
    $$('.cab-card').forEach((c) => c.classList.toggle('selected', c.dataset.cab === cabType));
    openPaymentSelectPreBooking(cabType);
  }

  // Ask for payment method before confirming booking (kept simple: default to cash quick-book,
  // but let advanced users pick UPI/card via the same payment modal at ride completion too)
  async function openPaymentSelectPreBooking(cabType) {
    try {
      const data = await Auth.apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({ pickup: state.pickup, destination: state.destination, cabType, paymentMethod: 'cash' }),
      });
      state.booking = data.booking;
      state.driver = data.driver;
      startTracking();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Live tracking simulation ---------------- */
  function startTracking() {
    navigate('tracking');
    populateDriverCard(state.driver);
    populatePricing(state.booking.fare);
    $('#metaPickup').textContent = state.booking.pickup.address;
    $('#metaDestination').textContent = state.booking.destination.address;
    $('#metaDistance').textContent = `${state.booking.distanceKm} km`;
    $('#metaEta').textContent = `${state.booking.durationMin} min`;
    $('#metaPayment').textContent = labelForPayment(state.booking.paymentMethod);

    resetProgress();
    startRideTimer();
    simulateStatusProgression();

    if (window.io && !state.socket) {
      try {
        state.socket = io();
        state.socket.emit('joinRide', state.booking._id);
      } catch { /* socket optional for demo */ }
    }
  }

  function labelForPayment(method) {
    return { upi: 'UPI', debit_card: 'Debit Card', credit_card: 'Credit Card', cash: 'Cash' }[method] || 'Cash';
  }

  function populateDriverCard(driver) {
    if (!driver) return;
    $('#driverPhoto').src = driver.photo;
    $('#driverName').textContent = driver.name;
    $('#driverRating').textContent = driver.rating;
    $('#driverVehicleModel').textContent = `${driver.vehicleModel} (${driver.vehicleType})`;
    $('#driverVehicleNumber').textContent = driver.vehicleNumber;
    $('#driverPhone').textContent = driver.phone || '+91 98xxxxxxx';
  }

  function populatePricing(fare) {
    $('#priceBase').textContent = fmtMoney(fare.baseFare);
    $('#priceDistance').textContent = fmtMoney(fare.distanceCharge);
    $('#priceTax').textContent = fmtMoney(fare.taxes);
    $('#priceFee').textContent = fmtMoney(fare.platformFee);
    if (fare.discount > 0) {
      $('#priceDiscountRow').classList.remove('hidden');
      $('#priceDiscount').textContent = `-${fmtMoney(fare.discount)}`;
    } else {
      $('#priceDiscountRow').classList.add('hidden');
    }
    $('#priceTotal').textContent = fmtMoney(fare.total);
    $('#payModalAmount').textContent = fmtMoney(fare.total);
  }

  function resetProgress() {
    $$('.pstep').forEach((s) => s.classList.remove('done', 'current'));
    $('#progressFill').style.width = '0%';
    $('#cabMarker').style.left = '8%';
    $('#cabMarker').style.bottom = '12%';
  }

  function updateProgressUI(status) {
    const idx = STATUS_ORDER.indexOf(status);
    $$('.pstep').forEach((step) => {
      const stepIdx = STATUS_ORDER.indexOf(step.dataset.step);
      step.classList.toggle('done', stepIdx < idx);
      step.classList.toggle('current', stepIdx === idx);
    });
    const pct = (idx / (STATUS_ORDER.length - 1)) * 100;
    $('#progressFill').style.width = `${pct}%`;
    $('#rideStatusPill').innerHTML = `<i class="fa-solid fa-satellite-dish"></i> ${STATUS_LABELS[status]}`;

    // Move cab marker along the route as ride advances
    const positions = [
      { left: '8%', bottom: '12%' }, { left: '25%', bottom: '55%' }, { left: '45%', bottom: '68%' },
      { left: '62%', bottom: '48%' }, { left: '80%', bottom: '30%' }, { left: '88%', bottom: '15%' },
    ];
    const pos = positions[Math.min(idx, positions.length - 1)];
    $('#cabMarker').style.left = pos.left;
    $('#cabMarker').style.bottom = pos.bottom;

    const remainingKm = Math.max(0, (state.booking.distanceKm * (1 - pct / 100))).toFixed(1);
    $('#metaDistance').textContent = `${remainingKm} km`;
    $('#metaEta').textContent = idx >= STATUS_ORDER.length - 1 ? 'Arrived' : `${Math.max(1, Math.round(state.booking.durationMin * (1 - pct / 100)))} min`;
  }

  function simulateStatusProgression() {
    let i = 0;
    updateProgressUI(STATUS_ORDER[0]);
    const step = async () => {
      i += 1;
      if (i >= STATUS_ORDER.length) return;
      const status = STATUS_ORDER[i];
      updateProgressUI(status);
      try {
        await Auth.apiFetch(`/bookings/${state.booking._id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      } catch { /* non-blocking for demo */ }

      if (status === 'completed') {
        stopRideTimer();
        showToast('You have arrived! Please complete payment.', 'success');
        setTimeout(() => openPaymentModal(), 700);
        return;
      }
      const delay = 2600 + Math.random() * 1400;
      state.statusSimTimeout = setTimeout(step, delay);
    };
    state.statusSimTimeout = setTimeout(step, 2800);
  }

  function startRideTimer() {
    state.rideTimerSeconds = 0;
    clearInterval(state.rideTimerInterval);
    state.rideTimerInterval = setInterval(() => {
      state.rideTimerSeconds += 1;
      const m = String(Math.floor(state.rideTimerSeconds / 60)).padStart(2, '0');
      const s = String(state.rideTimerSeconds % 60).padStart(2, '0');
      $('#metaTimer').textContent = `${m}:${s}`;
    }, 1000);
  }
  function stopRideTimer() { clearInterval(state.rideTimerInterval); }

  /* ---------------- Cancel ride ---------------- */
  function openCancelModal() { $('#cancelModal').classList.add('active'); }
  function closeCancelModal() {
    $('#cancelModal').classList.remove('active');
    $$('#cancelOptions input').forEach((i) => (i.checked = false));
    $('#cancelOtherNote').classList.add('hidden');
    $('#cancelOtherNote').value = '';
  }

  async function confirmCancel() {
    const selected = $('input[name="cancelReason"]:checked');
    if (!selected) { showToast('Please select a reason', 'error'); return; }
    const reason = selected.value;
    const note = $('#cancelOtherNote').value.trim();

    clearTimeout(state.statusSimTimeout);
    stopRideTimer();

    try {
      await Auth.apiFetch(`/bookings/${state.booking._id}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason, note }) });
    } catch { /* still show success UX for demo continuity */ }

    closeCancelModal();
    navigate('cancelled');
  }

  /* ---------------- Payment ---------------- */
  function openPaymentModal() { $('#paymentModal').classList.add('active'); }
  function closePaymentModal() { $('#paymentModal').classList.remove('active'); }

  async function confirmPayment() {
    const method = $('input[name="payMethod"]:checked')?.value || 'cash';
    try {
      const data = await Auth.apiFetch('/payments', { method: 'POST', body: JSON.stringify({ bookingId: state.booking._id, method }) });
      closePaymentModal();
      $('#invoiceNumber').textContent = data.payment.invoiceNumber;
      $('#invoiceBox').innerHTML = `
        <div><span>Ride</span><strong>${state.booking.pickup.address} → ${state.booking.destination.address}</strong></div>
        <div><span>Cab type</span><strong>${state.booking.cabType.toUpperCase()}</strong></div>
        <div><span>Payment method</span><strong>${labelForPayment(method)}</strong></div>
        <div><span>Amount paid</span><strong>${fmtMoney(data.payment.amount)}</strong></div>
      `;
      state.lastInvoice = data.payment;
      navigate('payment-success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function downloadInvoice() {
    const inv = state.lastInvoice;
    if (!inv) return;
    const content = `UCAB — Payment Invoice
Invoice #: ${inv.invoiceNumber}
Amount: ₹${inv.amount}
Method: ${inv.method}
Status: ${inv.status}
Date: ${new Date().toLocaleString()}
`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${inv.invoiceNumber}.txt`; a.click();
    URL.revokeObjectURL(url);
  }

  /* ---------------- History ---------------- */
  async function loadHistory() {
    if (!Auth.isLoggedIn()) { $('#historyList').innerHTML = ''; $('#historyEmpty').classList.remove('hidden'); return; }
    try {
      const data = await Auth.apiFetch('/bookings/history');
      state.history = data.bookings;
      renderHistory(state.history);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderHistory(list) {
    const container = $('#historyList');
    $('#historyEmpty').classList.toggle('hidden', list.length > 0);
    container.innerHTML = list.map((b) => `
      <div class="history-item">
        <div class="history-route">
          <span class="r-from"><i class="fa-solid fa-circle-dot"></i> ${b.pickup.address}</span>
          <span class="r-to"><i class="fa-solid fa-location-dot"></i> ${b.destination.address}</span>
        </div>
        <div class="history-meta">
          <span class="history-status ${statusClass(b.status)}">${b.status.replace('_', ' ')}</span>
          <span class="history-fare">${fmtMoney(b.fare?.total)}</span>
        </div>
        <div class="history-actions">
          <button class="btn btn-outline btn-sm btn-repeat" data-id="${b._id}">Repeat</button>
        </div>
      </div>
    `).join('');
    $$('.btn-repeat').forEach((btn) => btn.addEventListener('click', () => repeatBooking(btn.dataset.id)));
  }

  function statusClass(status) {
    if (status === 'completed') return 'status-completed';
    if (status === 'cancelled') return 'status-cancelled';
    return 'status-other';
  }

  function repeatBooking(id) {
    const b = (state.history || []).find((x) => x._id === id);
    if (!b) return;
    $('#pickupInput').value = b.pickup.address;
    $('#destinationInput').value = b.destination.address;
    navigate('home');
    $('#bookingForm').dispatchEvent(new Event('submit', { cancelable: true }));
  }

  $('#historySearch')?.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const filtered = (state.history || []).filter((b) => b.destination.address.toLowerCase().includes(term) || b.pickup.address.toLowerCase().includes(term));
    renderHistory(filtered);
  });

  /* ---------------- Profile ---------------- */
  async function loadProfile() {
    if (!Auth.isLoggedIn()) { openAuthModal('login'); navigate('home'); return; }
    try {
      const data = await Auth.apiFetch('/auth/me');
      const user = data.user;
      $('#profilePhoto').src = user.photo;
      $('#profileName').textContent = user.name;
      $('#profileEmail').textContent = user.email;
      $('#profileNameInput').value = user.name;
      $('#profilePhoneInput').value = user.phone;
      renderSavedAddresses(user.savedAddresses || []);
      state.currentUser = user;
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderSavedAddresses(list) {
    $('#savedAddressesList').innerHTML = list.length
      ? list.map((a) => `<div class="saved-address-item"><span><span class="label">${a.label}</span>${a.address}</span></div>`).join('')
      : '<p class="muted" style="font-size:0.85rem;">No saved addresses yet.</p>';
  }

  async function saveProfile() {
    try {
      const data = await Auth.apiFetch('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: $('#profileNameInput').value, phone: $('#profilePhoneInput').value }),
      });
      Auth.setSession(Auth.getToken(), data.user);
      refreshAuthUI();
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function addAddress() {
    const label = $('#newAddressLabel').value.trim() || 'Address';
    const address = $('#newAddressInput').value.trim();
    if (!address) return;
    try {
      const data = await Auth.apiFetch('/users/me/addresses', { method: 'POST', body: JSON.stringify({ label, address }) });
      renderSavedAddresses(data.savedAddresses);
      $('#newAddressLabel').value = ''; $('#newAddressInput').value = '';
      showToast('Address saved', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ---------------- Misc UI wiring ---------------- */
  function useCurrentLocation() {
    if (!navigator.geolocation) { $('#pickupInput').value = 'My Current Location'; return; }
    navigator.geolocation.getCurrentPosition(
      () => { $('#pickupInput').value = 'My Current Location'; showToast('Using your current location'); },
      () => { $('#pickupInput').value = 'My Current Location'; }
    );
  }

  function swapLocations() {
    const p = $('#pickupInput').value;
    $('#pickupInput').value = $('#destinationInput').value;
    $('#destinationInput').value = p;
  }

  /* ---------------- Event bindings ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    refreshAuthUI();

    $$('[data-nav]').forEach((el) => el.addEventListener('click', () => navigate(el.dataset.nav)));
    $('#btnLogin').addEventListener('click', () => openAuthModal('login'));
    $('#btnSignup').addEventListener('click', () => openAuthModal('signup'));
    $('#btnLogout').addEventListener('click', logout);
    $('#btnLogoutProfile').addEventListener('click', logout);
    $('#closeAuthModal').addEventListener('click', closeAuthModal);
    $$('#authModal .tab').forEach((t) => t.addEventListener('click', () => switchAuthTab(t.dataset.authtab)));
    $('#loginForm').addEventListener('submit', handleLogin);
    $('#signupForm').addEventListener('submit', handleSignup);

    $('#bookingForm').addEventListener('submit', handleBookingSearch);
    $('#btnCurrentLocation').addEventListener('click', useCurrentLocation);
    $('#btnSwap').addEventListener('click', swapLocations);

    $('#btnBackHome').addEventListener('click', () => { clearTimeout(state.statusSimTimeout); stopRideTimer(); navigate('home'); });
    $('#btnCancelRide').addEventListener('click', openCancelModal);
    $('#closeCancelModal').addEventListener('click', closeCancelModal);
    $('#btnConfirmCancel').addEventListener('click', confirmCancel);
    $$('input[name="cancelReason"]').forEach((r) => r.addEventListener('change', () => {
      $('#cancelOtherNote').classList.toggle('hidden', r.value !== 'Other' || !r.checked);
    }));

    $('#closePaymentModal').addEventListener('click', closePaymentModal);
    $('#btnConfirmPayment').addEventListener('click', confirmPayment);
    $('#btnDownloadInvoice').addEventListener('click', downloadInvoice);

    $('#btnSaveProfile').addEventListener('click', saveProfile);
    $('#btnAddAddress').addEventListener('click', addAddress);

    // Close modals on backdrop click
    $$('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('active'); });
    });

    // Booking tabs (Ride / Rentals) — Rentals is a visual-only placeholder for this demo
    $$('.booking-tabs .tab').forEach((t) => t.addEventListener('click', () => {
      $$('.booking-tabs .tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      if (t.dataset.tab === 'rentals') showToast('Hourly rentals are coming soon!');
    }));
  });
})();
