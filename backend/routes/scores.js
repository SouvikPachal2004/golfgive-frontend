const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const prisma = require('../config/database');
const { auth } = require('../middleware/auth');

/**
 * @route   GET /api/scores
 * @desc    Get user's scores
 * @access  Private
 */
router.get('/', auth, async (req, res) => {
  try {
    const scores = await prisma.score.findMany({
      where: { userId: req.user.id },
      orderBy: { date: 'desc' },
      take: 5
    });
    
    res.json(scores);
  } catch (error) {
    console.error('Get scores error:', error);
    res.status(500).json({ error: 'Failed to get scores' });
  }
});

/**
 * @route   POST /api/scores
 * @desc    Add a new score
 * @access  Private
 */
router.post('/', auth, [
  body('value').isInt({ min: 1, max: 45 }).withMessage('Score must be between 1 and 45'),
  body('date').isISO8601().withMessage('Valid date is required'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { value, date, course } = req.body;
    
    // Get current scores count
    const existingScores = await prisma.score.count({
      where: { userId: req.user.id }
    });
    
    // If 5 scores exist, delete the oldest one
    if (existingScores >= 5) {
      const oldestScore = await prisma.score.findFirst({
        where: { userId: req.user.id },
        orderBy: { date: 'asc' }
      });
      
      if (oldestScore) {
        await prisma.score.delete({
          where: { id: oldestScore.id }
        });
      }
    }
    
    // Create new score
    const score = await prisma.score.create({
      data: {
        userId: req.user.id,
        value,
        date: new Date(date),
        course: course || null
      }
    });
    
    res.status(201).json({
      message: 'Score added successfully',
      score
    });
  } catch (error) {
    console.error('Add score error:', error);
    res.status(500).json({ error: 'Failed to add score' });
  }
});

/**
 * @route   DELETE /api/scores/:id
 * @desc    Delete a score
 * @access  Private
 */
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify score belongs to user
    const score = await prisma.score.findFirst({
      where: { id, userId: req.user.id }
    });
    
    if (!score) {
      return res.status(404).json({ error: 'Score not found' });
    }
    
    await prisma.score.delete({
      where: { id }
    });
    
    res.json({ message: 'Score deleted successfully' });
  } catch (error) {
    console.error('Delete score error:', error);
    res.status(500).json({ error: 'Failed to delete score' });
  }
});

/**
 * @route   PUT /api/scores/:id
 * @desc    Update a score
 * @access  Private
 */
router.put('/:id', auth, [
  body('value').optional().isInt({ min: 1, max: 45 }),
  body('date').optional().isISO8601(),
], async (req, res) => {
  try {
    const { id } = req.params;
    const { value, date, course } = req.body;
    
    // Verify score belongs to user
    const score = await prisma.score.findFirst({
      where: { id, userId: req.user.id }
    });
    
    if (!score) {
      return res.status(404).json({ error: 'Score not found' });
    }
    
    const updateData = {};
    if (value !== undefined) updateData.value = value;
    if (date !== undefined) updateData.date = new Date(date);
    if (course !== undefined) updateData.course = course;
    
    const updatedScore = await prisma.score.update({
      where: { id },
      data: updateData
    });
    
    res.json({
      message: 'Score updated successfully',
      score: updatedScore
    });
  } catch (error) {
    console.error('Update score error:', error);
    res.status(500).json({ error: 'Failed to update score' });
  }
});

module.exports = router;
