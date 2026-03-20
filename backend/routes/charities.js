const router = require('express').Router();
const Charity = require('../models/Charity');

router.get('/', async (req, res) => {
  try {
    const { cause, featured } = req.query;
    const filter = {};
    if (cause) filter.cause = cause;
    if (featured === 'true') filter.featured = true;

    const charities = await Charity.find(filter).sort({ featured: -1, name: 1 });
    res.json(charities);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get charities' });
  }
});

router.get('/meta/categories', async (req, res) => {
  try {
    const categories = await Charity.aggregate([
      { $group: { _id: '$cause', count: { $sum: 1 } } },
      { $project: { name: '$_id', count: 1, _id: 0 } }
    ]);
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const charity = await Charity.findById(req.params.id);
    if (!charity) return res.status(404).json({ error: 'Charity not found' });
    res.json(charity);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get charity' });
  }
});

module.exports = router;
