const router = require('express').Router();
const Winning = require('../models/Winning');
const Transaction = require('../models/Transaction');
const { auth, isAdmin } = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const winnings = await Winning.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('drawId', 'month year numbers');
    res.json(winnings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get winnings' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const winning = await Winning.findOne({ _id: req.params.id, userId: req.user._id })
      .populate('drawId');
    if (!winning) return res.status(404).json({ error: 'Winning not found' });
    res.json(winning);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get winning' });
  }
});

router.put('/:id/verify', auth, isAdmin, async (req, res) => {
  try {
    const winning = await Winning.findByIdAndUpdate(
      req.params.id,
      { status: 'verified', verifiedAt: new Date() },
      { new: true }
    );
    res.json({ message: 'Winning verified', winning });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify winning' });
  }
});

router.put('/:id/pay', auth, isAdmin, async (req, res) => {
  try {
    const winning = await Winning.findByIdAndUpdate(
      req.params.id,
      { status: 'paid', paidAt: new Date() },
      { new: true }
    );

    await Transaction.create({
      userId: winning.userId,
      type: 'payout',
      amount: winning.prizeAmount,
      status: 'completed',
      metadata: { winningId: winning._id }
    });

    res.json({ message: 'Winning marked as paid', winning });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark as paid' });
  }
});

router.put('/:id/reject', auth, isAdmin, async (req, res) => {
  try {
    const winning = await Winning.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected' },
      { new: true }
    );
    res.json({ message: 'Winning rejected', winning });
  } catch (error) {
    res.status(500).json({ error: 'Failed to reject winning' });
  }
});

module.exports = router;
