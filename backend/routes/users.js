const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Score = require('../models/Score');
const Winning = require('../models/Winning');
const Charity = require('../models/Charity');
const Draw = require('../models/Draw');
const { auth } = require('../middleware/auth');

// GET /api/users/profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('selectedCharityId', 'name cause description');

    const [subscription, scores, winnings] = await Promise.all([
      Subscription.findOne({ userId: user._id, status: 'active' }),
      Score.find({ userId: user._id }).sort({ date: -1 }).limit(5),
      Winning.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10).populate('drawId', 'month year numbers')
    ]);

    res.json({ ...user.toObject(), subscription, scores, winnings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// PUT /api/users/profile
router.put('/profile', auth, [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('charityPercent').optional().isInt({ min: 10, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, charityId, charityPercent } = req.body;
    const update = {};
    if (name) update.name = name;
    if (charityId !== undefined) update.selectedCharityId = charityId || null;
    if (charityPercent !== undefined) update.charityPercent = charityPercent;

    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select('-password');
    res.json({ message: 'Profile updated', user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// GET /api/users/stats
router.get('/stats', auth, async (req, res) => {
  try {
    const [scoresCount, winningsAgg, subscription, drawsEntered] = await Promise.all([
      Score.countDocuments({ userId: req.user._id }),
      Winning.aggregate([
        { $match: { userId: req.user._id } },
        { $group: { _id: null, total: { $sum: '$prizeAmount' } } }
      ]),
      Subscription.findOne({ userId: req.user._id, status: 'active' }),
      Draw.countDocuments({ status: 'completed' })
    ]);

    let charityImpact = 0;
    if (subscription) {
      const months = Math.max(1, Math.ceil((Date.now() - new Date(subscription.startDate)) / (1000 * 60 * 60 * 24 * 30)));
      charityImpact = months * (subscription.price * (req.user.charityPercent || 10) / 100);
    }

    res.json({
      scoresCount,
      drawsEntered,
      totalWinnings: winningsAgg[0]?.total || 0,
      charityImpact: parseFloat(charityImpact.toFixed(2))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// PUT /api/users/charity
router.put('/charity', auth, [
  body('charityId').notEmpty().withMessage('Charity ID is required'),
  body('charityPercent').optional().isInt({ min: 10, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { charityId, charityPercent } = req.body;
    const charity = await Charity.findById(charityId);
    if (!charity) return res.status(404).json({ error: 'Charity not found' });

    const update = { selectedCharityId: charityId };
    if (charityPercent !== undefined) update.charityPercent = charityPercent;

    await User.findByIdAndUpdate(req.user._id, update);
    res.json({ message: 'Charity preference updated', charity: { id: charity._id, name: charity.name } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update charity' });
  }
});

module.exports = router;
