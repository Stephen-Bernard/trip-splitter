const express = require('express');
const mongoose = require('mongoose');
const Trip = require('../models/Trip');
const Expense = require('../models/Expense');
const auth = require('../middleware/auth');

const router = express.Router({ mergeParams: true });
router.use(auth);

async function loadTrip(req, res) {
  if (!mongoose.isValidObjectId(req.params.tripId)) {
    res.status(400).json({ message: 'Invalid trip id' });
    return null;
  }
  const trip = await Trip.findById(req.params.tripId);
  if (!trip) {
    res.status(404).json({ message: 'Trip not found' });
    return null;
  }
  if (!trip.members.some((m) => m.equals(req.user._id))) {
    res.status(403).json({ message: 'You are not a member of this trip' });
    return null;
  }
  return trip;
}

// GET /api/trips/:tripId/expenses
router.get('/', async (req, res, next) => {
  try {
    const trip = await loadTrip(req, res);
    if (!trip) return;
    const expenses = await Expense.find({ trip: trip._id })
      .sort({ date: -1 })
      .populate('paidBy', 'name')
      .populate('splitAmong', 'name');
    res.json(expenses);
  } catch (err) {
    next(err);
  }
});

// POST /api/trips/:tripId/expenses  { description, amount, paidBy?, splitAmong? }
router.post('/', async (req, res, next) => {
  try {
    const trip = await loadTrip(req, res);
    if (!trip) return;

    const { description, amount, paidBy, splitAmong, date } = req.body;
    const amt = Number(amount);
    if (!description || !amt || amt <= 0)
      return res.status(400).json({ message: 'Description and a positive amount are required' });

    const memberIds = trip.members.map(String);
    const payer = String(paidBy || req.user._id);
    if (!memberIds.includes(payer))
      return res.status(400).json({ message: 'Payer must be a trip member' });

    const split = (splitAmong && splitAmong.length ? splitAmong : memberIds).map(String);
    if (!split.every((id) => memberIds.includes(id)))
      return res.status(400).json({ message: 'All split members must belong to the trip' });

    const expense = await Expense.create({
      trip: trip._id,
      description,
      amount: amt,
      paidBy: payer,
      splitAmong: split,
      createdBy: req.user._id,
      date: date || Date.now(),
    });
    res.status(201).json(expense);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/trips/:tripId/expenses/:expenseId  (creator or trip owner)
router.delete('/:expenseId', async (req, res, next) => {
  try {
    const trip = await loadTrip(req, res);
    if (!trip) return;

    const expense = await Expense.findOne({ _id: req.params.expenseId, trip: trip._id });
    if (!expense) return res.status(404).json({ message: 'Expense not found' });

    const allowed = expense.createdBy.equals(req.user._id) || trip.owner.equals(req.user._id);
    if (!allowed) return res.status(403).json({ message: 'Not allowed to delete this expense' });

    await expense.deleteOne();
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
