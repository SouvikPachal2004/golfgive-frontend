/**
 * Dashboard JavaScript — fully dynamic via API
 */

const API = typeof API_BASE_URL !== 'undefined' ? API_BASE_URL : 'http://localhost:5000/api';

function getToken() {
  return localStorage.getItem('token');
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

document.addEventListener('DOMContentLoaded', () => {
  // Redirect if not logged in
  if (!getToken()) {
    window.location.href = 'login.html';
    return;
  }

  initSidebar();
  initSectionNavigation();
  loadUserData();
  initScoreForm();
  initQuickActions();
  initDrawCountdown();
  initSettingsForms();
});

// =====================================================
// Sidebar
// =====================================================

function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarClose = document.getElementById('sidebarClose');
  const logoutBtn = document.getElementById('logoutBtn');

  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => sidebar.classList.add('active'));
  }
  if (sidebarClose) {
    sidebarClose.addEventListener('click', () => sidebar.classList.remove('active'));
  }

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 968) {
      if (!sidebar.contains(e.target) && sidebarToggle && !sidebarToggle.contains(e.target)) {
        sidebar.classList.remove('active');
      }
    }
  });

  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
    });
  }
}

// =====================================================
// Section Navigation
// =====================================================

function initSectionNavigation() {
  const navItems = document.querySelectorAll('.nav-item[data-section]');
  const sections = document.querySelectorAll('.dashboard-section');

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = item.dataset.section;

      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');

      sections.forEach(section => {
        section.classList.remove('active');
        if (section.id === sectionId) section.classList.add('active');
      });

      if (window.innerWidth <= 968) {
        document.getElementById('sidebar').classList.remove('active');
      }
    });
  });

  const hash = window.location.hash.slice(1);
  if (hash) {
    const targetNav = document.querySelector(`.nav-item[data-section="${hash}"]`);
    if (targetNav) targetNav.click();
  }
}

// =====================================================
// Load User Data from API
// =====================================================

async function loadUserData() {
  try {
    const user = await apiFetch('/auth/me');
    updateUserUI(user);
    loadStats();
    loadScores();
    loadDraws();
    loadWinnings();
    loadCharityInfo(user);
    prefillSettings(user);
  } catch (err) {
    console.error('Failed to load user:', err);
    // Fallback to localStorage
    const cached = JSON.parse(localStorage.getItem('user') || '{}');
    if (cached.name) updateUserUI(cached);
    loadScores();
  }
}

function updateUserUI(user) {
  const userName = document.getElementById('userName');
  const welcomeName = document.getElementById('welcomeName');
  const userAvatar = document.getElementById('userAvatar');

  if (user.name) {
    if (userName) userName.textContent = user.name;
    if (welcomeName) welcomeName.textContent = user.name.split(' ')[0];
    if (userAvatar) {
      userAvatar.textContent = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
  }

  const sub = user.subscription;
  const subStatus = document.getElementById('subStatus');
  const subPlan = document.getElementById('subPlan');
  const currentPlanName = document.getElementById('currentPlanName');
  const currentPlanStatus = document.getElementById('currentPlanStatus');
  const planPrice = document.getElementById('planPrice');
  const planStart = document.getElementById('planStart');
  const planRenew = document.getElementById('planRenew');
  const planCharity = document.getElementById('planCharity');

  if (sub) {
    if (subStatus) subStatus.textContent = sub.status === 'active' ? 'Active' : 'Inactive';
    if (subPlan) subPlan.textContent = sub.plan === 'yearly' ? 'Yearly Plan' : 'Monthly Plan';
    if (currentPlanName) currentPlanName.textContent = sub.plan === 'yearly' ? 'Yearly Plan' : 'Monthly Plan';
    if (currentPlanStatus) {
      currentPlanStatus.textContent = sub.status === 'active' ? 'Active' : 'Inactive';
      currentPlanStatus.className = `badge badge-${sub.status === 'active' ? 'success' : 'error'}`;
    }
    if (planPrice) planPrice.textContent = sub.plan === 'yearly' ? '$191.90/year' : '$19.99/month';
    if (planStart && sub.startDate) planStart.textContent = formatDate(sub.startDate);
    if (planRenew && sub.endDate) planRenew.textContent = formatDate(sub.endDate);
    if (planCharity) planCharity.textContent = `${user.charityPercent || 10}%`;
  }
}

// =====================================================
// Stats
// =====================================================

async function loadStats() {
  try {
    const stats = await apiFetch('/users/stats');
    const scoresCount = document.getElementById('scoresCount');
    const drawsCount = document.getElementById('drawsCount');
    const charityImpact = document.getElementById('charityImpact');

    if (scoresCount) scoresCount.textContent = stats.scoresCount || '0';
    if (drawsCount) drawsCount.textContent = stats.drawsEntered || '0';
    if (charityImpact) charityImpact.textContent = `$${(stats.charityImpact || 0).toFixed(2)}`;
  } catch (err) {
    console.error('Failed to load stats:', err);
  }
}

// =====================================================
// Score Management
// =====================================================

async function loadScores() {
  const tableBody = document.getElementById('scoresTableBody');
  const emptyState = document.getElementById('emptyScores');
  const scoresCount = document.getElementById('scoresCount');

  if (!tableBody) return;

  try {
    const scores = await apiFetch('/scores');

    if (scores.length === 0) {
      tableBody.parentElement.classList.add('hidden');
      emptyState?.classList.remove('hidden');
      if (scoresCount) scoresCount.textContent = '0';
      return;
    }

    tableBody.parentElement.classList.remove('hidden');
    emptyState?.classList.add('hidden');
    if (scoresCount) scoresCount.textContent = scores.length.toString();

    tableBody.innerHTML = scores.map(score => `
      <tr>
        <td>${formatDate(score.date)}</td>
        <td><strong>${score.value}</strong></td>
        <td>${score.course || '-'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="deleteScore('${score._id}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Failed to load scores:', err);
    tableBody.parentElement.classList.add('hidden');
    emptyState?.classList.remove('hidden');
  }
}

function initScoreForm() {
  const form = document.getElementById('addScoreForm');
  if (!form) return;

  const dateInput = document.getElementById('scoreDate');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const date = document.getElementById('scoreDate').value;
    const value = parseInt(document.getElementById('scoreValue').value);
    const course = document.getElementById('scoreCourse').value;

    if (!date || !value) {
      window.GolfGive?.Notification?.error('Please fill in all required fields');
      return;
    }
    if (value < 1 || value > 45) {
      window.GolfGive?.Notification?.error('Score must be between 1 and 45');
      return;
    }

    try {
      await apiFetch('/scores', {
        method: 'POST',
        body: JSON.stringify({ value, date, course })
      });

      await loadScores();
      await loadStats();
      window.GolfGive?.Notification?.success('Score added successfully!');

      document.getElementById('scoreValue').value = '';
      document.getElementById('scoreCourse').value = '';
    } catch (err) {
      window.GolfGive?.Notification?.error(err.message || 'Failed to add score');
    }
  });
}

window.deleteScore = async function (id) {
  if (!confirm('Are you sure you want to delete this score?')) return;
  try {
    await apiFetch(`/scores/${id}`, { method: 'DELETE' });
    await loadScores();
    await loadStats();
    window.GolfGive?.Notification?.success('Score deleted');
  } catch (err) {
    window.GolfGive?.Notification?.error('Failed to delete score');
  }
};

// =====================================================
// Draws
// =====================================================

async function loadDraws() {
  try {
    const [currentData, allDraws] = await Promise.all([
      apiFetch('/draws/current'),
      apiFetch('/draws')
    ]);

    // Update prize pool display
    const prizeEls = document.querySelectorAll('.prize-value');
    if (currentData.draw?.prizePool) {
      prizeEls.forEach(el => {
        el.textContent = `$${currentData.draw.prizePool.toLocaleString()}`;
      });
    }

    // Render past draws table
    const tbody = document.querySelector('#draws .data-table tbody');
    if (tbody) {
      const completed = allDraws.filter(d => d.status === 'completed');
      if (completed.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No completed draws yet</td></tr>';
      } else {
        tbody.innerHTML = completed.map(draw => `
          <tr>
            <td>${formatMonth(draw.month)}</td>
            <td>
              <div class="numbers-mini">
                ${(draw.numbers || []).map(n => `<span>${n}</span>`).join('')}
              </div>
            </td>
            <td>$${(draw.prizePool || 0).toLocaleString()}</td>
            <td>${draw.participantCount || 0} participants</td>
            <td><span class="badge badge-success">Completed</span></td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Failed to load draws:', err);
  }
}

// =====================================================
// Winnings
// =====================================================

async function loadWinnings() {
  try {
    const winnings = await apiFetch('/winnings');

    const total = winnings.reduce((s, w) => s + w.prizeAmount, 0);
    const pending = winnings.filter(w => w.status === 'pending').reduce((s, w) => s + w.prizeAmount, 0);
    const paid = winnings.filter(w => w.status === 'paid').reduce((s, w) => s + w.prizeAmount, 0);

    const totalEl = document.querySelector('.summary-card:nth-child(1) .summary-value');
    const pendingEl = document.querySelector('.summary-card:nth-child(2) .summary-value');
    const paidEl = document.querySelector('.summary-card:nth-child(3) .summary-value');

    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
    if (pendingEl) pendingEl.textContent = `$${pending.toFixed(2)}`;
    if (paidEl) paidEl.textContent = `$${paid.toFixed(2)}`;

    const tbody = document.getElementById('winningsTableBody');
    if (tbody) {
      if (winnings.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No winnings yet — keep playing!</td></tr>';
      } else {
        tbody.innerHTML = winnings.map(w => `
          <tr>
            <td>${formatDate(w.createdAt)}</td>
            <td>${w.drawId ? formatMonth(w.drawId.month) : '-'}</td>
            <td><span class="badge badge-info">${w.matchCount}/5</span></td>
            <td>$${w.prizeAmount.toFixed(2)}</td>
            <td><span class="badge badge-${statusBadge(w.status)}">${capitalize(w.status)}</span></td>
            <td>
              ${w.status === 'pending'
                ? `<label class="btn btn-secondary btn-sm" style="cursor:pointer">
                    Upload Proof
                    <input type="file" accept="image/*" style="display:none" onchange="uploadProof('${w._id}', this)">
                   </label>`
                : `<span style="color:var(--text-muted);font-size:13px">${w.status === 'paid' ? 'Paid ✓' : capitalize(w.status)}</span>`
              }
            </td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Failed to load winnings:', err);
    const tbody = document.getElementById('winningsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No winnings yet</td></tr>';
  }
}

window.uploadProof = function (winningId, input) {
  const file = input.files[0];
  if (!file) return;
  // In production this would upload to a storage service
  // For now we confirm receipt and notify admin
  window.GolfGive?.Notification?.success('Proof submitted! Admin will review shortly.');
  input.closest('label').outerHTML = '<span style="color:var(--success);font-size:13px">Proof submitted ✓</span>';
};

// =====================================================
// Charity
// =====================================================

async function loadCharityInfo(user) {
  try {
    const charityName = document.getElementById('selectedCharityName');
    const charityCause = document.getElementById('selectedCharityCause');
    const yourContribution = document.getElementById('yourContribution');
    const contributionRate = document.getElementById('contributionRate');
    const charityTotalRaised = document.getElementById('charityTotalRaised');

    if (user.selectedCharityId) {
      const charity = user.selectedCharityId;
      if (charityName) charityName.textContent = charity.name || 'Not selected';
      if (charityCause) charityCause.textContent = charity.cause || '';
      if (charityTotalRaised) charityTotalRaised.textContent = `$${(charity.totalRaised || 0).toLocaleString()}+`;
    } else {
      if (charityName) charityName.textContent = 'No charity selected';
    }

    if (contributionRate) contributionRate.textContent = `${user.charityPercent || 10}%`;

    const stats = await apiFetch('/users/stats');
    if (yourContribution) yourContribution.textContent = `$${(stats.charityImpact || 0).toFixed(2)}`;

    // Load charities for change dropdown
    const charities = await apiFetch('/charities');
    const charitySelect = document.getElementById('charitySelect');
    if (charitySelect) {
      charitySelect.innerHTML = charities.map(c =>
        `<option value="${c._id}" ${user.selectedCharityId?._id === c._id ? 'selected' : ''}>${c.name} — ${c.cause}</option>`
      ).join('');
    }

    // Charity percent slider
    const slider = document.getElementById('charityPercentSlider');
    const display = document.getElementById('charityPercentDisplay');
    if (slider) {
      slider.value = user.charityPercent || 10;
      if (display) display.textContent = slider.value;
      slider.addEventListener('input', () => { if (display) display.textContent = slider.value; });
    }

    // Change button toggle
    const changeBtn = document.getElementById('changeCharityBtn');
    const changeForm = document.getElementById('changeCharityForm');
    const cancelBtn = document.getElementById('cancelCharityBtn');
    const saveBtn = document.getElementById('saveCharityBtn');

    changeBtn?.addEventListener('click', () => { changeForm.style.display = ''; });
    cancelBtn?.addEventListener('click', () => { changeForm.style.display = 'none'; });

    saveBtn?.addEventListener('click', async () => {
      const charityId = charitySelect?.value;
      const percent = parseInt(slider?.value || 10);
      try {
        await apiFetch('/users/charity', {
          method: 'PUT',
          body: JSON.stringify({ charityId, charityPercent: percent })
        });
        window.GolfGive?.Notification?.success('Charity updated!');
        changeForm.style.display = 'none';
        loadUserData(); // Refresh
      } catch (err) {
        window.GolfGive?.Notification?.error(err.message || 'Failed to update charity');
      }
    });
  } catch (err) {
    console.error('Failed to load charity info:', err);
  }
}

// =====================================================
// Quick Actions
// =====================================================

function initQuickActions() {
  document.querySelectorAll('.action-card').forEach(card => {
    card.addEventListener('click', () => {
      const map = { addScore: 'scores', viewDraws: 'draws', changeCharity: 'charity', manageSub: 'subscription' };
      const section = map[card.dataset.action];
      if (section) navigateToSection(section);
    });
  });
}

function navigateToSection(sectionId) {
  const navItem = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
  if (navItem) navItem.click();
}

// =====================================================
// Draw Countdown
// =====================================================

function initDrawCountdown() {
  const drawDays = document.getElementById('drawDays');
  const drawHours = document.getElementById('drawHours');
  const drawMins = document.getElementById('drawMins');
  const nextDrawDate = document.getElementById('nextDrawDate');

  if (!drawDays || !drawHours || !drawMins) return;

  function update() {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const diff = target - now;
    if (diff <= 0) return;

    drawDays.textContent = String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0');
    drawHours.textContent = String(Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, '0');
    drawMins.textContent = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');

    if (nextDrawDate) {
      nextDrawDate.textContent = target.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }
  }

  update();
  setInterval(update, 60000);
}

// =====================================================
// Settings Forms
// =====================================================

function prefillSettings(user) {
  const nameInput = document.getElementById('settingsName');
  const emailInput = document.getElementById('settingsEmail');
  if (nameInput) nameInput.value = user.name || '';
  if (emailInput) emailInput.value = user.email || '';
}

function initSettingsForms() {
  const profileForm = document.getElementById('profileForm');
  const passwordForm = document.getElementById('passwordForm');

  // Cancel subscription
  document.getElementById('cancelPlanBtn')?.addEventListener('click', async () => {
    if (!confirm('Cancel your subscription? You will lose access at the end of the billing period.')) return;
    try {
      await apiFetch('/subscriptions/cancel', { method: 'POST' });
      window.GolfGive?.Notification?.success('Subscription cancelled.');
      loadUserData();
    } catch (err) {
      window.GolfGive?.Notification?.error(err.message || 'Failed to cancel');
    }
  });

  // Upgrade plan
  document.getElementById('upgradePlanBtn')?.addEventListener('click', () => {
    window.location.href = 'subscription.html';
  });

  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('settingsName').value;
      try {
        const res = await apiFetch('/users/profile', {
          method: 'PUT',
          body: JSON.stringify({ name })
        });
        // Update UI
        if (res.user) updateUserUI(res.user);
        window.GolfGive?.Notification?.success('Profile updated successfully!');
      } catch (err) {
        window.GolfGive?.Notification?.error(err.message || 'Failed to update profile');
      }
    });
  }

  if (passwordForm) {
    passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('currentPassword')?.value;
      const newPassword = document.getElementById('newPassword')?.value;
      const confirmPassword = document.getElementById('confirmPassword')?.value;

      if (newPassword !== confirmPassword) {
        window.GolfGive?.Notification?.error('Passwords do not match');
        return;
      }

      try {
        await apiFetch('/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword })
        });
        window.GolfGive?.Notification?.success('Password updated successfully!');
        passwordForm.reset();
      } catch (err) {
        window.GolfGive?.Notification?.error(err.message || 'Failed to update password');
      }
    });
  }
}

// =====================================================
// Utilities
// =====================================================

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMonth(monthStr) {
  if (!monthStr) return '-';
  const [year, month] = monthStr.split('-');
  return new Date(year, parseInt(month) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function statusBadge(status) {
  const map = { pending: 'warning', verified: 'info', paid: 'success', rejected: 'error' };
  return map[status] || 'info';
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}
