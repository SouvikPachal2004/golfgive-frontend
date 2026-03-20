const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const Subscription = require('../models/Subscription');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const PRICES = {
  monthly: parseFloat(process.env.MONTHLY_PRICE) || 19.99,
  yearly: parseFloat(process.env.YEARLY_PRICE) || 191.90
};

router.get('/plans', (req, res) => {
  res.json({
    plans: [
      {
        id: 'monthly',
        name: 'Monthly',
        price: PRICES.monthly,
        period: 'month',
        features: [
          'Access to monthly prize draws',
          'Score tracking (last 5 rounds)',
          'Charity contribution (10%+)',
          'Winner verification support',
          'Email notifications'
        ]
      },
      {
        id: 'yearly',
        name: 'Yearly',
        price: PRICES.yearly,
        period: 'year',
        savings: Math.round((1 - PRICES.yearly / (PRICES.monthly * 12)) * 100),
        features: [
          'Everything in Monthly',
          '20% discount',
          'Priority winner verification',
          'Advanced analytics dashboard',
          'Exclusive member events',
          'Early access to new features'
        ]
      }
    ]
  });
});

router.get('/current', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ userId: req.user._id, status: 'active' });
    if (!subscription) return res.json({ active: false, subscription: null });

    res.json({
      active: true,
      subscription: {
        id: subscription._id,
        plan: subscription.plan,
        status: subscription.status,
        price: subscription.price,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        daysRemaining: Math.ceil((new Date(subscription.endDate) - new Date()) / (1000 * 60 * 60 * 24))
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get subscription' });
  }
});

router.post('/create', auth, [
  body('plan').isIn(['monthly', 'yearly']).withMessage('Invalid plan'),
  body('charityPercent').optional().isInt({ min: 10, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { plan, charityPercent = 10 } = req.body;

    const existing = await Subscription.findOne({ userId: req.user._id, status: 'active' });
    if (existing) return res.status(400).json({ error: 'You already have an active subscription' });

    const price = PRICES[plan];
    const endDate = new Date();
    if (plan === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    const subscription = await Subscription.create({
      userId: req.user._id,
      plan,
      status: 'active',
      price,
      startDate: new Date(),
      endDate
    });

    await User.findByIdAndUpdate(req.user._id, { charityPercent });

    await Transaction.create({
      userId: req.user._id,
      type: 'subscription',
      amount: price,
      status: 'completed',
      metadata: { plan, charityPercent }
    });

    res.status(201).json({
      message: 'Subscription created successfully',
      subscription: {
        id: subscription._id,
        plan: subscription.plan,
        status: subscription.status,
        price: subscription.price,
        endDate: subscription.endDate
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});

router.post('/cancel', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ userId: req.user._id, status: 'active' });
    if (!subscription) return res.status(404).json({ error: 'No active subscription found' });

    subscription.status = 'cancelled';
    subscription.cancelledAt = new Date();
    await subscription.save();

    res.json({ message: 'Subscription cancelled successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user._id, type: 'subscription' })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get payment history' });
  }
});

module.exports = router;
