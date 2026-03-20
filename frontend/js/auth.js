/**
 * Authentication JavaScript
 */
document.addEventListener('DOMContentLoaded', () => {
  initAuthTabs();
  initPasswordToggle();
  initLoginForm();
  initRegisterForm();
  initPasswordStrength();
  loadCharitiesForRegister();
  checkAuthState();
});

function checkAuthState() {
  const user = window.GolfGive?.Auth?.getUser();
  const path = window.location.pathname;
  if (user && (path.includes('login.html') || path.includes('register.html'))) {
    window.location.href = user.role === 'ADMIN' ? 'admin.html' : 'dashboard.html';
  }
}

// =====================================================
// Auth Role Tabs
// =====================================================
function initAuthTabs() {
  const tabs = document.querySelectorAll('.auth-tab');
  if (!tabs.length) return;

  function applyRole(role) {
    // Update hidden input
    const roleInput = document.getElementById('loginRole') || document.getElementById('registerRole');
    if (roleInput) roleInput.value = role;

    // Admin notice
    let notice = document.querySelector('.admin-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.className = 'admin-notice';
      notice.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>Admin access requires an authorised admin account.</span>`;
      document.querySelector('.auth-tabs').insertAdjacentElement('afterend', notice);
    }
    notice.classList.toggle('visible', role === 'admin');

    // Update heading
    const heading = document.querySelector('.auth-form-header h2');
    const subtext = document.querySelector('.auth-form-header p');
    const isLogin = !!document.getElementById('loginForm');
    if (role === 'admin') {
      if (heading) heading.textContent = isLogin ? 'Admin Sign In' : 'Admin Register';
      if (subtext) subtext.textContent = isLogin ? 'Access the admin dashboard' : 'Create an admin account';
    } else {
      if (heading) heading.textContent = isLogin ? 'Sign In' : 'Create Account';
      if (subtext) subtext.textContent = isLogin ? 'Enter your credentials to access your account' : 'Fill in your details to get started';
    }

    // Show/hide charity field (register page only)
    const charityGroup = document.getElementById('charityGroup');
    if (charityGroup) {
      charityGroup.style.display = role === 'admin' ? 'none' : '';
      const charitySelect = document.getElementById('charity');
      if (charitySelect) charitySelect.required = role !== 'admin';
    }
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      applyRole(tab.dataset.role);
    });
  });

  // Apply default (user) on load
  applyRole('user');
}

// =====================================================
// Password Toggle
// =====================================================
function initPasswordToggle() {
  document.querySelectorAll('.password-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.parentElement.querySelector('input');
      const eyeOpen = btn.querySelector('.eye-open');
      const eyeClosed = btn.querySelector('.eye-closed');
      if (input.type === 'password') {
        input.type = 'text';
        eyeOpen?.classList.add('hidden');
        eyeClosed?.classList.remove('hidden');
      } else {
        input.type = 'password';
        eyeOpen?.classList.remove('hidden');
        eyeClosed?.classList.add('hidden');
      }
    });
  });
}

// =====================================================
// Login Form
// =====================================================
function initLoginForm() {
  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = form.querySelector('#email');
    const passwordInput = form.querySelector('#password');
    const submitBtn = form.querySelector('#loginBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoading = submitBtn.querySelector('.btn-loading');

    window.GolfGive.FormValidator.clearAllErrors(form);
    let isValid = true;

    if (!emailInput.value.trim()) {
      window.GolfGive.FormValidator.showError(emailInput, 'Email is required'); isValid = false;
    } else if (!window.GolfGive.FormValidator.validateEmail(emailInput.value)) {
      window.GolfGive.FormValidator.showError(emailInput, 'Please enter a valid email'); isValid = false;
    }
    if (!passwordInput.value) {
      window.GolfGive.FormValidator.showError(passwordInput, 'Password is required'); isValid = false;
    }
    if (!isValid) return;

    btnText.classList.add('hidden');
    btnLoading.classList.remove('hidden');
    submitBtn.disabled = true;

    try {
      const role = document.getElementById('loginRole')?.value || 'user';
      const data = await window.GolfGive.API.post('/auth/login', {
        email: emailInput.value,
        password: passwordInput.value,
        role
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.GolfGive.Notification.success('Login successful! Redirecting...');
      setTimeout(() => {
        window.location.href = data.user.role === 'ADMIN' ? 'admin.html' : 'dashboard.html';
      }, 1000);
    } catch (error) {
      window.GolfGive.Notification.error(error.message || 'Login failed. Is the backend running on port 5000?');
    } finally {
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      submitBtn.disabled = false;
    }
  });
}

// =====================================================
// Register Form
// =====================================================
function initRegisterForm() {
  const form = document.getElementById('registerForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = form.querySelector('#name');
    const emailInput = form.querySelector('#email');
    const passwordInput = form.querySelector('#password');
    const confirmPasswordInput = form.querySelector('#confirmPassword');
    const termsCheckbox = form.querySelector('#terms');
    const charitySelect = form.querySelector('#charity');
    const submitBtn = form.querySelector('#registerBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoading = submitBtn.querySelector('.btn-loading');

    window.GolfGive.FormValidator.clearAllErrors(form);
    let isValid = true;

    if (!nameInput.value.trim()) {
      window.GolfGive.FormValidator.showError(nameInput, 'Full name is required'); isValid = false;
    }
    if (!emailInput.value.trim()) {
      window.GolfGive.FormValidator.showError(emailInput, 'Email is required'); isValid = false;
    } else if (!window.GolfGive.FormValidator.validateEmail(emailInput.value)) {
      window.GolfGive.FormValidator.showError(emailInput, 'Please enter a valid email'); isValid = false;
    }
    if (!passwordInput.value) {
      window.GolfGive.FormValidator.showError(passwordInput, 'Password is required'); isValid = false;
    } else if (!window.GolfGive.FormValidator.validatePassword(passwordInput.value)) {
      window.GolfGive.FormValidator.showError(passwordInput, 'Password must be at least 8 characters'); isValid = false;
    }
    if (passwordInput.value !== confirmPasswordInput.value) {
      window.GolfGive.FormValidator.showError(confirmPasswordInput, 'Passwords do not match'); isValid = false;
    }
    if (!termsCheckbox.checked) {
      window.GolfGive.Notification.error('Please accept the terms and conditions'); isValid = false;
    }
    if (!isValid) return;

    btnText.classList.add('hidden');
    btnLoading.classList.remove('hidden');
    submitBtn.disabled = true;

    try {
      const role = document.getElementById('registerRole')?.value || 'user';
      const data = await window.GolfGive.API.post('/auth/register', {
        name: nameInput.value,
        email: emailInput.value,
        password: passwordInput.value,
        charityId: charitySelect?.value || null,
        role: role.toUpperCase()
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.GolfGive.Notification.success('Account created! Redirecting...');
      setTimeout(() => {
        window.location.href = data.user.role === 'ADMIN' ? 'admin.html' : 'subscription.html';
      }, 1000);
    } catch (error) {
      window.GolfGive.Notification.error(error.message || 'Registration failed. Is the backend running on port 5000?');
    } finally {
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      submitBtn.disabled = false;
    }
  });
}

// =====================================================
// Password Strength
// =====================================================
function initPasswordStrength() {
  const passwordInput = document.getElementById('password');
  const strengthContainer = document.getElementById('passwordStrength');
  if (!passwordInput || !strengthContainer) return;

  passwordInput.addEventListener('input', () => {
    const pw = passwordInput.value;
    const fill = strengthContainer.querySelector('.strength-fill');
    const text = strengthContainer.querySelector('.strength-text');
    fill.className = 'strength-fill';
    if (!pw) { text.textContent = ''; return; }

    let score = 0;
    if (pw.length >= 8) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(pw)) score++;

    const levels = ['weak', 'fair', 'good', 'strong'];
    const labels = ['Weak password', 'Fair password', 'Good password', 'Strong password'];
    const idx = Math.min(score - 1, 3);
    if (idx >= 0) { fill.classList.add(levels[idx]); text.textContent = labels[idx]; }
  });
}

// =====================================================
// Load Charities for Register Dropdown
// =====================================================
async function loadCharitiesForRegister() {
  const select = document.getElementById('charity');
  if (!select) return;

  try {
    const res = await fetch(`${typeof API_BASE_URL !== 'undefined' ? API_BASE_URL : 'http://localhost:5000/api'}/charities`);
    const charities = await res.json();
    select.innerHTML = '<option value="">Choose a charity to support</option>' +
      charities.map(c => `<option value="${c._id}">${c.name} — ${c.cause}</option>`).join('');
  } catch (err) {
    select.innerHTML = '<option value="">Could not load charities</option>';
  }
}
