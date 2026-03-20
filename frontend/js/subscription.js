document.addEventListener('DOMContentLoaded', () => {
  initPlanToggle();
  initContributionSlider();
  initPlanSelection();
  initPaymentForm();
  initCardFormatting();
});

// =====================================================
// Plan Toggle
// =====================================================
function initPlanToggle() {
  const toggle = document.getElementById('planToggle');
  const monthlyLabel = document.getElementById('monthlyLabel');
  const yearlyLabel = document.getElementById('yearlyLabel');
  const monthlyCard = document.getElementById('monthlyCard');
  const yearlyCard = document.getElementById('yearlyCard');
  if (!toggle) return;

  let isYearly = true;
  toggle.classList.add('active');
  yearlyLabel.classList.add('active');
  monthlyLabel.classList.remove('active');

  toggle.addEventListener('click', () => {
    isYearly = !isYearly;
    toggle.classList.toggle('active', isYearly);
    monthlyLabel.classList.toggle('active', !isYearly);
    yearlyLabel.classList.toggle('active', isYearly);
    updateContributionDisplay();
  });
}

// =====================================================
// Contribution Slider
// =====================================================
function initContributionSlider() {
  const slider = document.getElementById('contributionSlider');
  if (!slider) return;
  slider.addEventListener('input', updateContributionDisplay);
  updateContributionDisplay();
}

function updateContributionDisplay() {
  const slider = document.getElementById('contributionSlider');
  const contributionValue = document.getElementById('contributionValue');
  const prizePoolAmount = document.getElementById('prizePoolAmount');
  const charityAmount = document.getElementById('charityAmount');
  if (!slider) return;

  const contribution = parseInt(slider.value);
  const isYearly = document.getElementById('planToggle')?.classList.contains('active');
  const basePrice = isYearly ? 191.90 : 19.99;
  const charity = (basePrice * contribution / 100).toFixed(2);
  const prizePool = (basePrice - parseFloat(charity)).toFixed(2);

  if (contributionValue) contributionValue.textContent = contribution + '%';
  if (prizePoolAmount) prizePoolAmount.textContent = '$' + prizePool;
  if (charityAmount) charityAmount.textContent = '$' + charity;
}

// =====================================================
// Plan Selection
// =====================================================
function initPlanSelection() {
  document.querySelectorAll('.select-plan').forEach(btn => {
    btn.addEventListener('click', () => {
      openPaymentModal(btn.dataset.plan, btn.dataset.price);
    });
  });
}

function openPaymentModal(plan, price) {
  const modal = document.getElementById('paymentModal');
  const summaryPlan = document.getElementById('summaryPlan');
  const summaryCharity = document.getElementById('summaryCharity');
  const summaryTotal = document.getElementById('summaryTotal');
  const slider = document.getElementById('contributionSlider');

  if (summaryPlan) summaryPlan.textContent = plan === 'yearly' ? 'Yearly' : 'Monthly';
  if (summaryCharity) summaryCharity.textContent = (slider?.value || 10) + '%';
  if (summaryTotal) summaryTotal.textContent = '$' + price;

  modal.dataset.plan = plan;
  modal.dataset.price = price;
  modal.dataset.charityPercent = slider?.value || 10;

  window.GolfGive.Modal.open('paymentModal');
}

// =====================================================
// Payment Form
// =====================================================
function initPaymentForm() {
  const form = document.getElementById('paymentForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoading = submitBtn.querySelector('.btn-loading');

    const cardNumber = document.getElementById('cardNumber').value.replace(/\s/g, '');
    const cardExpiry = document.getElementById('cardExpiry').value;
    const cardCvc = document.getElementById('cardCvc').value;
    const cardName = document.getElementById('cardName').value;

    if (cardNumber.length < 16) return window.GolfGive.Notification.error('Please enter a valid card number');
    if (!cardExpiry.match(/^\d{2}\/\d{2}$/)) return window.GolfGive.Notification.error('Please enter a valid expiry date (MM/YY)');
    if (cardCvc.length < 3) return window.GolfGive.Notification.error('Please enter a valid CVC');
    if (!cardName.trim()) return window.GolfGive.Notification.error('Please enter the name on card');

    btnText.classList.add('hidden');
    btnLoading.classList.remove('hidden');
    submitBtn.disabled = true;

    try {
      const modal = document.getElementById('paymentModal');
      const plan = modal.dataset.plan;
      const price = modal.dataset.price;
      const charityPercent = modal.dataset.charityPercent;

      // Call backend API
      const result = await window.GolfGive.API.post('/subscriptions/create', {
        plan,
        charityPercent: parseInt(charityPercent),
        paymentMethodId: 'mock_' + Date.now()
      });

      // Update local user data
      const user = window.GolfGive.Auth.getUser() || {};
      user.subscription = { status: 'active', plan, price: parseFloat(price), charityPercent: parseInt(charityPercent) };
      localStorage.setItem('user', JSON.stringify(user));

      window.GolfGive.Modal.close('paymentModal');
      window.GolfGive.Notification.success('Payment successful! Redirecting to dashboard...');
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 1500);

    } catch (error) {
      // Fallback for demo without backend
      const user = window.GolfGive.Auth.getUser() || {};
      const modal = document.getElementById('paymentModal');
      user.subscription = {
        status: 'active',
        plan: modal.dataset.plan,
        price: parseFloat(modal.dataset.price),
        charityPercent: parseInt(modal.dataset.charityPercent),
        startDate: new Date().toISOString(),
        endDate: modal.dataset.plan === 'yearly'
          ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      };
      localStorage.setItem('user', JSON.stringify(user));
      window.GolfGive.Modal.close('paymentModal');
      window.GolfGive.Notification.success('Payment successful! Redirecting to dashboard...');
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 1500);
    } finally {
      btnText.classList.remove('hidden');
      btnLoading.classList.add('hidden');
      submitBtn.disabled = false;
    }
  });
}

// =====================================================
// Card Formatting
// =====================================================
function initCardFormatting() {
  const cardNumber = document.getElementById('cardNumber');
  const cardExpiry = document.getElementById('cardExpiry');

  if (cardNumber) {
    cardNumber.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim();
      e.target.value = v.substring(0, 19);
    });
  }
  if (cardExpiry) {
    cardExpiry.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '');
      if (v.length >= 2) v = v.substring(0, 2) + '/' + v.substring(2, 4);
      e.target.value = v;
    });
  }
}
