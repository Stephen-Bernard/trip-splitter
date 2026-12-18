const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Trip = require('../models/Trip');
const Expense = require('../models/Expense');
const auth = require('../middleware/auth');
const { calculateSettlement } = require('../utils/settlement');

const router = express.Router();
router.use(auth);

const newJoinCode = () => crypto.randomBytes(3).toString('hex').toUpperCase();

// Loads a trip and makes sure the logged-in user is a member
async function getTripForMember(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid trip id' });
    return null;
  }
  const trip = await Trip.findById(req.params.id).populate('members', 'name email');
  if (!trip) {
    res.status(404).json({ message: 'Trip not found' });
    return null;
  }
  if (!trip.members.some((m) => m._id.equals(req.user._id))) {
    res.status(403).json({ message: 'You are not a member of this trip' });
    return null;
  }
  return trip;
}

// POST /api/trips  { name }
router.post('/', async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: 'Trip name is required' });

    let joinCode = newJoinCode();
    while (await Trip.exists({ joinCode })) joinCode = newJoinCode();

    const trip = await Trip.create({
      name,
      owner: req.user._id,
      members: [req.user._id],
      joinCode,
    });
    res.status(201).json(trip);
  } catch (err) {
    next(err);
  }
});

// GET /api/trips  -> trips I belong to
router.get('/', async (req, res, next) => {
  try {
    const trips = await Trip.find({ members: req.user._id })
      .sort({ createdAt: -1 })
      .populate('members', 'name email');
    res.json(trips);
  } catch (err) {
    next(err);
  }
});

// POST /api/trips/join  { joinCode }
router.post('/join', async (req, res, next) => {
  try {
    const code = (req.body.joinCode || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ message: 'Join code is required' });

    const trip = await Trip.findOne({ joinCode: code });
    if (!trip) return res.status(404).json({ message: 'Invalid join code' });

    if (!trip.members.some((m) => m.equals(req.user._id))) {
      trip.members.push(req.user._id);
      await trip.save();
    }
    res.json(trip);
  } catch (err) {
    next(err);
  }
});

// GET /api/trips/:id
router.get('/:id', async (req, res, next) => {
  try {
    const trip = await getTripForMember(req, res);
    if (trip) res.json(trip);
  } catch (err) {
    next(err);
  }
});

// GET /api/trips/:id/settlement
router.get('/:id/settlement', async (req, res, next) => {
  try {
    const trip = await getTripForMember(req, res);
    if (!trip) return;

    const expenses = await Expense.find({ trip: trip._id });
    const members = trip.members.map((m) => ({ id: m._id.toString(), name: m.name }));

    const result = calculateSettlement(
      members,
      expenses.map((e) => ({
        amount: e.amount,
        paidBy: e.paidBy.toString(),
        splitAmong: e.splitAmong.map(String),
      }))
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/trips/:id  (owner only)
router.delete('/:id', async (req, res, next) => {
  try {
    const trip = await getTripForMember(req, res);
    if (!trip) return;
    if (!trip.owner.equals(req.user._id))
      return res.status(403).json({ message: 'Only the trip owner can delete it' });

    await Expense.deleteMany({ trip: trip._id });
    await trip.deleteOne();
    res.json({ message: 'Trip deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
