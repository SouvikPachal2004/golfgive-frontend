/**
 * GolfGive - Core App JS
 * Handles: navbar, scroll animations, countdown, particles, modals, notifications
 */

const API_BASE = typeof API_BASE_URL !== 'undefined' ? API_BASE_URL : 'http://localhost:5000/api';

// =====================================================
// Global GolfGive namespace
// =====================================================
window.GolfGive = {
  API_BASE,

  // Auth helpers
  Auth: {
    getToken: () => localStorage.getItem('token'),
    getUser: () => {
      try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
    },
    isLoggedIn: () => !!localStorage.getItem('token'),
    logout: () => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
    }
  },

  // API helper
  API: {
    async request(endpoint, options = {}) {
      const token = window.GolfGive.Auth.getToken();
      const headers = { 'Content-Type': 'application/json', ...options.headers };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
      return data;
    },
    get: (endpoint) => window.GolfGive.API.request(endpoint),
    post: (endpoint, body) => window.GolfGive.API.request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
    put: (endpoint, body) => window.GolfGive.API.request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (endpoint) => window.GolfGive.API.request(endpoint, { method: 'DELETE' })
  },

  // Notification system
  Notification: {
    show(message, type = 'info') {
      const existing = document.querySelector('.gg-notification');
      if (existing) existing.remove();

      const el = document.createElement('div');
      el.className = `gg-notification gg-notification-${type}`;
      el.innerHTML = `<span>${message}</span><button onclick="this.parentElement.remove()">✕</button>`;
      document.body.appendChild(el);

      setTimeout(() => el.classList.add('show'), 10);
      setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 4000);
    },
    success: (msg) => window.GolfGive.Notification.show(msg, 'success'),
    error: (msg) => window.GolfGive.Notification.show(msg, 'error'),
    info: (msg) => window.GolfGive.Notification.show(msg, 'info'),
    warning: (msg) => window.GolfGive.Notification.show(msg, 'warning')
  },

  // Modal system
  Modal: {
    open(id) {
      const modal = document.getElementById(id);
      if (modal) { modal.classList.add('active'); document.body.style.overflow = 'hidden'; }
    },
    close(id) {
      const modal = document.getElementById(id);
      if (modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
    }
  },

  // Form validator
  FormValidator: {
    validateEmail: (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    validatePassword: (pw) => pw.length >= 8,
    showError(input, message) {
      input.classList.add('error');
      let err = input.parentElement.querySelector('.form-error');
      if (!err) { err = document.createElement('div'); err.className = 'form-error'; input.parentElement.appendChild(err); }
      err.textContent = message;
    },
    clearError(input) {
      input.classList.remove('error');
      const err = input.parentElement.querySelector('.form-error');
      if (err) err.remove();
    },
    clearAllErrors(form) {
      form.querySelectorAll('.form-error').forEach(e => e.remove());
      form.querySelectorAll('.error').forEach(e => e.classList.remove('error'));
    }
  }
};

// =====================================================
// DOM Ready
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initScrollAnimations();
  initMobileMenu();
  initModalClose();
  initCountdown();
  initParticles();
  injectNotificationStyles();
});

// =====================================================
// Navbar
// =====================================================
function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
  });
}

// =====================================================
// Mobile Menu
// =====================================================
function initMobileMenu() {
  const btn = document.getElementById('mobileMenuBtn');
  const links = document.getElementById('navLinks');
  if (!btn || !links) return;
  btn.addEventListener('click', () => {
    links.classList.toggle('active');
    const spans = btn.querySelectorAll('span');
    btn.classList.toggle('open');
    if (btn.classList.contains('open')) {
      spans[0].style.transform = 'rotate(45deg) translate(5px, 6px)';
      spans[1].style.opacity = '0';
      spans[2].style.transform = 'rotate(-45deg) translate(5px, -6px)';
    } else {
      spans.forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
    }
  });
  // Close on link click
  links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    links.classList.remove('active');
    btn.classList.remove('open');
    btn.querySelectorAll('span').forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
  }));
}

// =====================================================
// Scroll Animations
// =====================================================
function initScrollAnimations() {
  const elements = document.querySelectorAll('.animate-on-scroll');
  if (!elements.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 80);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  elements.forEach(el => observer.observe(el));
}

// =====================================================
// Countdown Timer
// =====================================================
function initCountdown() {
  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minutesEl = document.getElementById('minutes');
  const secondsEl = document.getElementById('seconds');
  if (!daysEl) return;

  function update() {
    const now = new Date();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const diff = endOfMonth - now;
    if (diff <= 0) return;

    const pad = n => String(Math.floor(n)).padStart(2, '0');
    daysEl.textContent = pad(diff / (1000 * 60 * 60 * 24));
    hoursEl.textContent = pad((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    minutesEl.textContent = pad((diff % (1000 * 60 * 60)) / (1000 * 60));
    secondsEl.textContent = pad((diff % (1000 * 60)) / 1000);
  }
  update();
  setInterval(update, 1000);
}

// =====================================================
// Particles
// =====================================================
function initParticles() {
  const container = document.getElementById('particles');
  if (!container) return;
  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      top: ${Math.random() * 100}%;
      animation-delay: ${Math.random() * 15}s;
      animation-duration: ${10 + Math.random() * 10}s;
      width: ${2 + Math.random() * 4}px;
      height: ${2 + Math.random() * 4}px;
      opacity: ${0.2 + Math.random() * 0.4};
    `;
    container.appendChild(p);
  }
}

// =====================================================
// Modal Close
// =====================================================
function initModalClose() {
  document.querySelectorAll('[data-modal-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-overlay');
      if (modal) window.GolfGive.Modal.close(modal.id);
    });
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) window.GolfGive.Modal.close(overlay.id);
    });
  });
}

// =====================================================
// Notification Styles (injected once)
// =====================================================
function injectNotificationStyles() {
  if (document.getElementById('gg-notif-styles')) return;
  const style = document.createElement('style');
  style.id = 'gg-notif-styles';
  style.textContent = `
    .gg-notification {
      position: fixed; bottom: 24px; right: 24px; z-index: 9999;
      display: flex; align-items: center; gap: 12px;
      padding: 16px 20px; border-radius: 12px; max-width: 380px;
      font-family: var(--font-primary, sans-serif); font-size: 0.95rem;
      box-shadow: 0 8px 32px rgba(0,0,0,0.3);
      transform: translateY(20px); opacity: 0;
      transition: all 0.3s ease; pointer-events: all;
    }
    .gg-notification.show { transform: translateY(0); opacity: 1; }
    .gg-notification span { flex: 1; }
    .gg-notification button { background: none; border: none; cursor: pointer; font-size: 1rem; opacity: 0.7; color: inherit; }
    .gg-notification-success { background: #064e3b; color: #6ee7b7; border: 1px solid #065f46; }
    .gg-notification-error   { background: #4c0519; color: #fda4af; border: 1px solid #881337; }
    .gg-notification-info    { background: #1e1b4b; color: #a5b4fc; border: 1px solid #312e81; }
    .gg-notification-warning { background: #451a03; color: #fcd34d; border: 1px solid #78350f; }
  `;
  document.head.appendChild(style);
}
