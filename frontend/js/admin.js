/**
 * Admin Dashboard — fully dynamic via API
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
  // Guard: must be admin
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  if (!getToken() || user.role !== 'ADMIN') {
    window.location.href = 'login.html';
    return;
  }

  // Show admin name
  const nameEl = document.querySelector('.user-name');
  if (nameEl && user.name) nameEl.textContent = user.name;

  initSidebar();
  initSectionNavigation();
  loadDashboard();
  loadUsers();
  loadDrawSection();
  loadCharities();
  loadWinners();
  loadReports();
});

// =====================================================
// Sidebar
// =====================================================
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const logoutBtn = document.getElementById('logoutBtn');

  sidebarToggle?.addEventListener('click', () => sidebar.classList.add('active'));

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 968 && sidebar && !sidebar.contains(e.target) && !sidebarToggle?.contains(e.target)) {
      sidebar.classList.remove('active');
    }
  });

  logoutBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.clear();
    window.location.href = 'login.html';
  });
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
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      sections.forEach(s => {
        s.classList.remove('active');
        if (s.id === item.dataset.section) s.classList.add('active');
      });
      if (window.innerWidth <= 968) document.getElementById('sidebar')?.classList.remove('active');
    });
  });
}

window.navigateToSection = function (sectionId) {
  document.querySelector(`.nav-item[data-section="${sectionId}"]`)?.click();
};

// =====================================================
// Dashboard Stats
// =====================================================
async function loadDashboard() {
  try {
    const data = await apiFetch('/admin/dashboard');

    setText('[data-stat="totalUsers"]', data.users?.total ?? 0);
    setText('[data-stat="activeSubscribers"]', data.users?.activeSubscribers ?? 0);
    setText('[data-stat="newThisMonth"]', data.users?.newThisMonth ?? 0);
    setText('[data-stat="totalRevenue"]', '$' + (data.revenue?.total ?? 0).toLocaleString());
    setText('[data-stat="monthlyRevenue"]', '$' + (data.revenue?.monthly ?? 0).toLocaleString());
    setText('[data-stat="charityRaised"]', '$' + (data.charity?.totalRaised ?? 0).toLocaleString());
    setText('[data-stat="totalWinners"]', data.winners?.total ?? 0);
    setText('[data-stat="pendingVerifications"]', data.winners?.pendingVerifications ?? 0);
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

// =====================================================
// Users
// =====================================================
async function loadUsers(search = '') {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;

  try {
    const url = search ? `/admin/users?search=${encodeURIComponent(search)}` : '/admin/users';
    const data = await apiFetch(url);
    const users = data.users || [];

    if (users.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No users found</td></tr>';
      return;
    }

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>
          <div class="user-cell">
            <div class="user-avatar sm">${initials(u.name)}</div>
            <span>${esc(u.name)}</span>
          </div>
        </td>
        <td>${esc(u.email)}</td>
        <td>${u.subscription ? capitalize(u.subscription.plan) : 'None'}</td>
        <td><span class="badge badge-${u.subscription?.status === 'active' ? 'success' : 'warning'}">${u.subscription?.status === 'active' ? 'Active' : 'Inactive'}</span></td>
        <td>${formatDate(u.createdAt)}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="viewUser('${u._id}')">View</button>
          <button class="btn btn-ghost btn-sm" onclick="editUser('${u._id}', '${esc(u.name)}', '${esc(u.email)}', '${u.role}')">Edit</button>
        </td>
      </tr>
    `).join('');

    // Pagination info
    const paginationEl = document.getElementById('usersPagination');
    if (paginationEl && data.pagination) {
      paginationEl.textContent = `Showing ${users.length} of ${data.pagination.total} users`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">Failed to load users</td></tr>';
  }
}

// User search
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('userSearchInput');
  if (searchInput) {
    let timer;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => loadUsers(searchInput.value), 400);
    });
  }
});

window.viewUser = async function (id) {
  try {
    const user = await apiFetch(`/admin/users/${id}`);
    alert(`User: ${user.name}\nEmail: ${user.email}\nRole: ${user.role}\nPlan: ${user.subscription?.plan || 'None'}\nScores: ${user.scores?.length || 0}`);
  } catch (err) {
    window.GolfGive?.Notification?.error('Failed to load user');
  }
};

window.editUser = function (id, name, email, role) {
  const newName = prompt('Name:', name);
  if (!newName) return;
  apiFetch(`/admin/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name: newName })
  }).then(() => {
    window.GolfGive?.Notification?.success('User updated');
    loadUsers();
  }).catch(() => window.GolfGive?.Notification?.error('Update failed'));
};

// =====================================================
// Draws
// =====================================================
async function loadDrawSection() {
  try {
    const [currentData, allDraws] = await Promise.all([
      apiFetch('/draws/current'),
      apiFetch('/draws')
    ]);

    const draw = currentData.draw;
    if (draw) {
      setText('.draw-status-header h3', formatMonth(draw.month));
      const statusBadge = document.querySelector('.draw-status-header .badge');
      if (statusBadge) {
        statusBadge.textContent = capitalize(draw.status);
        statusBadge.className = `badge badge-${draw.status === 'completed' ? 'success' : 'info'}`;
      }
      const poolEl = document.querySelector('.config-item .value');
      if (poolEl) poolEl.textContent = '$' + (draw.prizePool || 0).toLocaleString();
    }

    // Past draws table
    const tbody = document.querySelector('#draws .data-table tbody');
    if (tbody) {
      const completed = allDraws.filter(d => d.status === 'completed');
      tbody.innerHTML = completed.length === 0
        ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No completed draws</td></tr>'
        : completed.map(d => `
          <tr>
            <td>${formatMonth(d.month)}</td>
            <td><div class="numbers-mini">${(d.numbers || []).map(n => `<span>${n}</span>`).join('')}</div></td>
            <td>$${(d.prizePool || 0).toLocaleString()}</td>
            <td>${d.participantCount || 0}</td>
            <td><span class="badge badge-success">Completed</span></td>
          </tr>
        `).join('');
    }

    initDrawActions(currentData.draw?.month);
  } catch (err) {
    console.error('Draw section error:', err);
  }
}

function initDrawActions(currentMonth) {
  const simulateBtn = document.getElementById('simulateDrawBtn');
  const runDrawBtn = document.getElementById('runDrawBtn');
  const simulationResults = document.getElementById('simulationResults');

  simulateBtn?.addEventListener('click', async () => {
    simulateBtn.disabled = true;
    simulateBtn.textContent = 'Simulating...';
    try {
      const data = await apiFetch('/draws/simulate', { method: 'POST', body: JSON.stringify({}) });

      // Update number balls
      const balls = simulationResults?.querySelectorAll('.number-ball');
      if (balls) data.numbers.forEach((n, i) => { if (balls[i]) balls[i].textContent = n; });

      // Update result values
      const items = simulationResults?.querySelectorAll('.result-item');
      if (items && items.length >= 4) {
        items[1].querySelector('.value').textContent = data.simulation['5-match'];
        items[2].querySelector('.value').textContent = data.simulation['4-match'];
        items[3].querySelector('.value').textContent = data.simulation['3-match'];
      }

      simulationResults?.classList.remove('hidden');
      window.GolfGive?.Notification?.success(`Simulation done — ${data.totalParticipants} participants`);
    } catch (err) {
      window.GolfGive?.Notification?.error(err.message || 'Simulation failed');
    } finally {
      simulateBtn.disabled = false;
      simulateBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg> Run Simulation`;
    }
  });

  runDrawBtn?.addEventListener('click', async () => {
    if (!currentMonth) return window.GolfGive?.Notification?.error('No active draw found');
    if (!confirm('Run the official draw? This cannot be undone.')) return;

    runDrawBtn.disabled = true;
    runDrawBtn.innerHTML = '<div class="spinner"></div> Running...';
    try {
      const data = await apiFetch('/draws/run', { method: 'POST', body: JSON.stringify({ month: currentMonth }) });
      window.GolfGive?.Notification?.success(`Draw complete! ${data.winnersCount} winner(s). Numbers: ${data.numbers.join(', ')}`);
      loadDrawSection();
      loadWinners();
    } catch (err) {
      window.GolfGive?.Notification?.error(err.message || 'Draw failed');
    } finally {
      runDrawBtn.disabled = false;
      runDrawBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg> Run Official Draw`;
    }
  });
}

// =====================================================
// Charities
// =====================================================
async function loadCharities() {
  const grid = document.querySelector('#charities .charities-grid');
  if (!grid) return;

  try {
    const charities = await apiFetch('/charities');

    grid.innerHTML = charities.map(c => `
      <div class="charity-manage-card">
        <div class="charity-image">${charityEmoji(c.cause)}</div>
        <div class="charity-content">
          <h4>${esc(c.name)}</h4>
          <span class="charity-cause">${esc(c.cause)}</span>
          <div class="charity-stats-mini">
            <span>$${(c.totalRaised || 0).toLocaleString()} raised</span>
          </div>
          <div class="charity-actions">
            <button class="btn btn-ghost btn-sm" onclick="editCharity('${c._id}', '${esc(c.name)}', '${esc(c.cause)}')">Edit</button>
            <button class="btn btn-ghost btn-sm" onclick="deleteCharity('${c._id}', '${esc(c.name)}')">Delete</button>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    grid.innerHTML = '<p style="color:var(--text-muted)">Failed to load charities</p>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('addCharityBtn')?.addEventListener('click', () => {
    const name = prompt('Charity name:');
    if (!name) return;
    const cause = prompt('Cause (e.g. Healthcare, Environment):');
    if (!cause) return;
    const description = prompt('Description:');
    if (!description) return;
    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    apiFetch('/admin/charities', {
      method: 'POST',
      body: JSON.stringify({ name, cause, description, slug })
    }).then(() => {
      window.GolfGive?.Notification?.success('Charity added');
      loadCharities();
    }).catch(err => window.GolfGive?.Notification?.error(err.message));
  });
});

window.editCharity = function (id, name, cause) {
  const newName = prompt('Name:', name);
  if (!newName) return;
  const newCause = prompt('Cause:', cause);
  apiFetch(`/admin/charities/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name: newName, cause: newCause || cause })
  }).then(() => {
    window.GolfGive?.Notification?.success('Charity updated');
    loadCharities();
  }).catch(() => window.GolfGive?.Notification?.error('Update failed'));
};

window.deleteCharity = function (id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  apiFetch(`/admin/charities/${id}`, { method: 'DELETE' })
    .then(() => { window.GolfGive?.Notification?.success('Charity deleted'); loadCharities(); })
    .catch(err => window.GolfGive?.Notification?.error(err.message));
};

// =====================================================
// Winners
// =====================================================
async function loadWinners() {
  const pendingTbody = document.getElementById('pendingWinnersBody');
  const verifiedTbody = document.getElementById('verifiedWinnersBody');
  const pendingBadge = document.querySelector('#winners .card-header .badge');

  try {
    const [pendingData, verifiedData] = await Promise.all([
      apiFetch('/admin/winners?status=pending'),
      apiFetch('/admin/winners?status=verified&limit=50')
    ]);

    const pending = pendingData.winners || [];
    const verified = verifiedData.winners || [];

    if (pendingBadge) pendingBadge.textContent = `${pending.length} pending`;

    if (pendingTbody) {
      pendingTbody.innerHTML = pending.length === 0
        ? '<tr><td colspan="7" style="text-align:center;color:var(--text-muted)">No pending verifications</td></tr>'
        : pending.map(w => `
          <tr>
            <td>
              <div class="user-cell">
                <div class="user-avatar sm">${initials(w.userId?.name || '?')}</div>
                <span>${esc(w.userId?.name || 'Unknown')}</span>
              </div>
            </td>
            <td>${w.drawId ? formatMonth(w.drawId.month) : '-'}</td>
            <td><span class="badge badge-info">${w.matchCount}/5</span></td>
            <td>$${w.prizeAmount.toFixed(2)}</td>
            <td><span class="badge badge-warning">Pending</span></td>
            <td><span class="badge badge-warning">Awaiting</span></td>
            <td>
              <button class="btn btn-primary btn-sm" onclick="verifyWinner('${w._id}')">Approve</button>
              <button class="btn btn-ghost btn-sm" onclick="rejectWinner('${w._id}')">Reject</button>
            </td>
          </tr>
        `).join('');
    }

    if (verifiedTbody) {
      verifiedTbody.innerHTML = verified.length === 0
        ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No verified winners yet</td></tr>'
        : verified.map(w => `
          <tr>
            <td>
              <div class="user-cell">
                <div class="user-avatar sm">${initials(w.userId?.name || '?')}</div>
                <span>${esc(w.userId?.name || 'Unknown')}</span>
              </div>
            </td>
            <td>${w.drawId ? formatMonth(w.drawId.month) : '-'}</td>
            <td><span class="badge badge-info">${w.matchCount}/5</span></td>
            <td>$${w.prizeAmount.toFixed(2)}</td>
            <td>
              <span class="badge badge-${w.status === 'paid' ? 'success' : 'info'}">${capitalize(w.status)}</span>
              ${w.status === 'verified' ? `<button class="btn btn-primary btn-sm" style="margin-left:8px" onclick="payWinner('${w._id}')">Mark Paid</button>` : ''}
            </td>
          </tr>
        `).join('');
    }
  } catch (err) {
    console.error('Winners load error:', err);
  }
}

window.verifyWinner = async function (id) {
  if (!confirm('Approve this winner?')) return;
  try {
    await apiFetch(`/winnings/${id}/verify`, { method: 'PUT' });
    window.GolfGive?.Notification?.success('Winner approved');
    loadWinners();
  } catch (err) {
    window.GolfGive?.Notification?.error(err.message);
  }
};

window.rejectWinner = async function (id) {
  if (!confirm('Reject this winner?')) return;
  try {
    await apiFetch(`/winnings/${id}/reject`, { method: 'PUT' });
    window.GolfGive?.Notification?.warning('Winner rejected');
    loadWinners();
  } catch (err) {
    window.GolfGive?.Notification?.error(err.message);
  }
};

window.payWinner = async function (id) {
  if (!confirm('Mark as paid and record payout?')) return;
  try {
    await apiFetch(`/winnings/${id}/pay`, { method: 'PUT' });
    window.GolfGive?.Notification?.success('Payout recorded');
    loadWinners();
  } catch (err) {
    window.GolfGive?.Notification?.error(err.message);
  }
};

// =====================================================
// Reports
// =====================================================
async function loadReports() {
  try {
    const [revenue, users] = await Promise.all([
      apiFetch('/admin/reports/revenue'),
      apiFetch('/admin/reports/users')
    ]);

    setText('[data-report="totalRevenue"]', '$' + (revenue.total || 0).toLocaleString());
    setText('[data-report="totalUsers"]', users.total || 0);
  } catch (err) {
    console.error('Reports load error:', err);
  }
}

// =====================================================
// Utilities
// =====================================================
function setText(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.textContent = value;
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMonth(m) {
  if (!m) return '-';
  const [y, mo] = m.split('-');
  return new Date(y, parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function initials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function esc(s) {
  return String(s || '').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function charityEmoji(cause) {
  const map = { Healthcare: '🏥', Environment: '🌳', Education: '🎓', Community: '🍲', Sports: '⛳', Veterans: '🎖️' };
  return map[cause] || '❤️';
}
