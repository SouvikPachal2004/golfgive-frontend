const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Transaction = require('../models/Transaction');
const Winning = require('../models/Winning');
const Charity = require('../models/Charity');
const { auth, isAdmin } = require('../middleware/auth');

router.use(auth, isAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const startOfMonth = new Date(new Date().setDate(1));
    startOfMonth.setHours(0, 0, 0, 0);

    const [totalUsers, activeSubscribers, newUsersThisMonth, revenueAgg, monthlyRevenueAgg, charityAgg, totalWinners, pendingVerifications] =
      await Promise.all([
        User.countDocuments(),
        Subscription.countDocuments({ status: 'active' }),
        User.countDocuments({ createdAt: { $gte: startOfMonth } }),
        Transaction.aggregate([
          { $match: { type: 'subscription', status: 'completed' } },
          { $group: { _id: null, total: { $sum: '$amount' } } }
        ]),
        Transaction.aggregate([
          { $match: { type: 'subscription', status: 'completed', createdAt: { $gte: startOfMonth } } },
          { $group: { _id: null, total: { $sum: '$amount' } } }
        ]),
        Charity.aggregate([{ $group: { _id: null, total: { $sum: '$totalRaised' } } }]),
        Winning.countDocuments(),
        Winning.countDocuments({ status: 'pending' })
      ]);

    res.json({
      users: { total: totalUsers, activeSubscribers, newThisMonth: newUsersThisMonth },
      revenue: { total: revenueAgg[0]?.total || 0, monthly: monthlyRevenueAgg[0]?.total || 0 },
      charity: { totalRaised: charityAgg[0]?.total || 0 },
      winners: { total: totalWinners, pendingVerifications }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get dashboard stats' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).select('-password').populate('selectedCharityId', 'name').skip(skip).limit(parseInt(limit)).sort({ createdAt: -1 }),
      User.countDocuments(filter)
    ]);

    const usersWithSubs = await Promise.all(users.map(async (u) => {
      const sub = await Subscription.findOne({ userId: u._id, status: 'active' });
      return { ...u.toObject(), subscription: sub };
    }));

    res.json({
      users: usersWithSubs,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// GET /api/admin/users/:id
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password').populate('selectedCharityId');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const subscription = await Subscription.findOne({ userId: user._id, status: 'active' });
    res.json({ ...user.toObject(), subscription });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// PUT /api/admin/users/:id
router.put('/users/:id', async (req, res) => {
  try {
    const { name, email, role } = req.body;
    const update = {};
    if (name) update.name = name;
    if (email) update.email = email;
    if (role) update.role = role;

    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true }).select('-password');
    res.json({ message: 'User updated', user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// GET /api/admin/winners
router.get('/winners', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;
    const filter = {};
    if (status) filter.status = status;

    const [winners, total] = await Promise.all([
      Winning.find(filter)
        .populate('userId', 'name email')
        .populate('drawId', 'month year')
        .skip(skip).limit(parseInt(limit)).sort({ createdAt: -1 }),
      Winning.countDocuments(filter)
    ]);

    res.json({
      winners,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get winners' });
  }
});

// POST /api/admin/charities
router.post('/charities', [
  body('name').notEmpty(),
  body('slug').notEmpty(),
  body('cause').notEmpty(),
  body('description').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, slug, cause, description, image, featured } = req.body;
    const charity = await Charity.create({ name, slug, cause, description, image, featured: featured || false });
    res.status(201).json({ message: 'Charity created successfully', charity });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create charity' });
  }
});

// PUT /api/admin/charities/:id
router.put('/charities/:id', async (req, res) => {
  try {
    const { name, cause, description, image, featured } = req.body;
    const update = {};
    if (name) update.name = name;
    if (cause) update.cause = cause;
    if (description) update.description = description;
    if (image !== undefined) update.image = image;
    if (featured !== undefined) update.featured = featured;

    const charity = await Charity.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json({ message: 'Charity updated', charity });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update charity' });
  }
});

// DELETE /api/admin/charities/:id
router.delete('/charities/:id', async (req, res) => {
  try {
    const usersCount = await User.countDocuments({ selectedCharityId: req.params.id });
    if (usersCount > 0) {
      return res.status(400).json({ error: 'Cannot delete charity with users. Please reassign users first.' });
    }
    await Charity.findByIdAndDelete(req.params.id);
    res.json({ message: 'Charity deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete charity' });
  }
});

// GET /api/admin/reports/revenue
router.get('/reports/revenue', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = { type: 'subscription', status: 'completed' };
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const transactions = await Transaction.find(filter).sort({ createdAt: 1 });

    const monthlyData = {};
    transactions.forEach(t => {
      const month = t.createdAt.toISOString().slice(0, 7);
      if (!monthlyData[month]) monthlyData[month] = { total: 0, count: 0 };
      monthlyData[month].total += t.amount;
      monthlyData[month].count++;
    });

    res.json({
      total: transactions.reduce((sum, t) => sum + t.amount, 0),
      count: transactions.length,
      monthly: monthlyData
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get revenue report' });
  }
});

module.exports = router;
