require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Charity = require('./models/Charity');
const Subscription = require('./models/Subscription');
const Score = require('./models/Score');
const Draw = require('./models/Draw');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/golfgive');
  console.log('Connected to MongoDB');

  // Clear existing data
  await Promise.all([
    User.deleteMany({}),
    Charity.deleteMany({}),
    Subscription.deleteMany({}),
    Score.deleteMany({}),
    Draw.deleteMany({})
  ]);

  // Seed charities
  const charities = await Charity.insertMany([
    { name: "Children's Health Foundation", slug: 'childrens-health', cause: 'Healthcare', description: 'Supporting children with critical illnesses', featured: true, totalRaised: 85000 },
    { name: 'Golf for Good', slug: 'golf-for-good', cause: 'Sports', description: 'Making golf accessible to underprivileged youth', featured: true, totalRaised: 42000 },
    { name: 'Green Fairways', slug: 'green-fairways', cause: 'Environment', description: 'Environmental conservation through golf communities', featured: false, totalRaised: 28000 },
    { name: 'Veterans on the Green', slug: 'veterans-green', cause: 'Veterans', description: 'Golf therapy programs for veterans', featured: false, totalRaised: 19500 }
  ]);

  // Seed admin user
  const adminPassword = await bcrypt.hash('Admin1234!', 12);
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@golfgive.com',
    password: adminPassword,
    role: 'ADMIN'
  });

  // Seed regular user
  const userPassword = await bcrypt.hash('User1234!', 12);
  const user = await User.create({
    name: 'John Doe',
    email: 'john@example.com',
    password: userPassword,
    role: 'USER',
    charityPercent: 10,
    selectedCharityId: charities[0]._id
  });

  // Seed subscription
  const endDate = new Date();
  endDate.setMonth(endDate.getMonth() + 1);
  await Subscription.create({
    userId: user._id,
    plan: 'monthly',
    status: 'active',
    price: 19.99,
    startDate: new Date(),
    endDate
  });

  // Seed scores
  await Score.insertMany([
    { userId: user._id, value: 32, date: new Date('2026-03-10'), course: 'Pebble Beach' },
    { userId: user._id, value: 28, date: new Date('2026-02-22'), course: 'Augusta National' },
    { userId: user._id, value: 35, date: new Date('2026-02-05'), course: 'St Andrews' }
  ]);

  // Seed a completed draw
  const now = new Date();
  const lastMonth = `${now.getFullYear()}-${String(now.getMonth()).padStart(2, '0')}`;
  await Draw.create({
    month: lastMonth,
    year: now.getFullYear(),
    numbers: [12, 18, 25, 31, 42],
    prizePool: 42150,
    drawDate: new Date(now.getFullYear(), now.getMonth(), 0),
    status: 'completed',
    participantCount: 3245,
    completedAt: new Date(now.getFullYear(), now.getMonth(), 0)
  });

  console.log('\n✅ Seed complete!');
  console.log('Admin: admin@golfgive.com / Admin1234!');
  console.log('User:  john@example.com / User1234!');

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
