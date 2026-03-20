const router = require('express').Router();
const Draw = require('../models/Draw');
const Winning = require('../models/Winning');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Score = require('../models/Score');
const { auth, isAdmin } = require('../middleware/auth');

function generateDrawNumbers(count = 5, min = 1, max = 45) {
  const numbers = [];
  while (numbers.length < count) {
    const num = Math.floor(Math.random() * (max - min + 1)) + min;
    if (!numbers.includes(num)) numbers.push(num);
  }
  return numbers.sort((a, b) => a - b);
}

router.get('/', async (req, res) => {
  try {
    const draws = await Draw.find().sort({ drawDate: -1 }).limit(12);
    res.json(draws);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get draws' });
  }
});

router.get('/current', async (req, res) => {
  try {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let draw = await Draw.findOne({ month: currentMonth });

    if (!draw) {
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      draw = await Draw.create({
        month: currentMonth,
        year: now.getFullYear(),
        numbers: [],
        prizePool: 0,
        drawDate: endOfMonth,
        status: 'scheduled'
      });
    }

    res.json({
      draw: {
        ...draw.toObject(),
        numbers: draw.status === 'completed' ? draw.numbers : null
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get current draw' });
  }
});

router.post('/simulate', auth, isAdmin, async (req, res) => {
  try {
    const numbers = generateDrawNumbers();

    const activeSubs = await Subscription.find({ status: 'active' }).select('userId');
    const userIds = activeSubs.map(s => s.userId);

    const users = await User.find({ _id: { $in: userIds } });
    const results = { '5-match': 0, '4-match': 0, '3-match': 0, 'no-match': 0 };

    for (const user of users) {
      const scores = await Score.find({ userId: user._id }).sort({ date: -1 }).limit(5);
      const userScores = scores.map(s => s.value);
      const matchCount = numbers.filter(n => userScores.includes(n)).length;

      if (matchCount >= 5) results['5-match']++;
      else if (matchCount >= 4) results['4-match']++;
      else if (matchCount >= 3) results['3-match']++;
      else results['no-match']++;
    }

    res.json({ numbers, simulation: results, totalParticipants: users.length });
  } catch (error) {
    res.status(500).json({ error: 'Failed to simulate draw' });
  }
});

router.post('/run', auth, isAdmin, async (req, res) => {
  try {
    const { month } = req.body;
    const draw = await Draw.findOne({ month });
    if (!draw) return res.status(404).json({ error: 'Draw not found' });
    if (draw.status === 'completed') return res.status(400).json({ error: 'Draw already completed' });

    const numbers = generateDrawNumbers();

    const activeSubs = await Subscription.find({ status: 'active' }).select('userId');
    const userIds = activeSubs.map(s => s.userId);
    const users = await User.find({ _id: { $in: userIds } });

    const totalPool = draw.prizePool;
    const jackpotPool = totalPool * 0.40;
    const secondaryPool = totalPool * 0.35;
    const consolationPool = totalPool * 0.25;

    // Collect all winners per tier first
    const tierWinners = { 5: [], 4: [], 3: [] };

    for (const user of users) {
      const scores = await Score.find({ userId: user._id }).sort({ date: -1 }).limit(5);
      const userScores = scores.map(s => s.value);
      const matchCount = numbers.filter(n => userScores.includes(n)).length;
      if (matchCount >= 3) tierWinners[Math.min(matchCount, 5)].push(user._id);
    }

    // Split prizes equally within each tier
    const winners = [];

    const createWinnings = async (userIds, matchCount, pool) => {
      if (userIds.length === 0) return;
      const share = parseFloat((pool / userIds.length).toFixed(2));
      for (const userId of userIds) {
        const winning = await Winning.create({ userId, drawId: draw._id, matchCount, prizeAmount: share, status: 'pending' });
        winners.push({ userId, matchCount, prizeAmount: share, winningId: winning._id });
      }
    };

    // Jackpot rollover: if no 5-match winners, carry jackpot to next month
    let rolloverAmount = 0;
    if (tierWinners[5].length === 0) {
      rolloverAmount = jackpotPool;
    } else {
      await createWinnings(tierWinners[5], 5, jackpotPool);
    }

    await createWinnings(tierWinners[4], 4, secondaryPool);
    await createWinnings(tierWinners[3], 3, consolationPool);

    draw.numbers = numbers;
    draw.status = 'completed';
    draw.completedAt = new Date();
    draw.participantCount = users.length;
    await draw.save();

    // Apply rollover to next month's draw
    if (rolloverAmount > 0) {
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const nextMonthStr = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;
      await Draw.findOneAndUpdate(
        { month: nextMonthStr },
        { $inc: { prizePool: rolloverAmount } },
        { upsert: false }
      );
    }

    res.json({
      message: 'Draw completed successfully',
      numbers,
      winnersCount: winners.length,
      winners: winners.slice(0, 10),
      jackpotRolledOver: rolloverAmount > 0,
      rolloverAmount
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to run draw' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const draw = await Draw.findById(req.params.id);
    if (!draw) return res.status(404).json({ error: 'Draw not found' });

    const winnings = await Winning.find({ drawId: draw._id })
      .populate('userId', 'name');

    res.json({ ...draw.toObject(), winnings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get draw' });
  }
});

module.exports = router;
