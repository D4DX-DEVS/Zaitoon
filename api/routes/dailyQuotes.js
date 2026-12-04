const express = require('express');
const router = express.Router();
const DailyQuote = require('../models/dailyQuote');
const { authenticateAdmin } = require('../middleware/auth');
const { isValidDate, todayInIndia, rotationIndex } = require('../utils/dailyQuote');

const TEXT_FIELDS = [
  'text', 'mlText', 'hinText', 'urText',
  'author', 'mlAuthor', 'hinAuthor', 'urAuthor'
];
const PUBLIC_FIELDS = [...TEXT_FIELDS, 'date'].join(' ');

// Reads the editable fields from a request body. Returns { data } or { error }.
function readQuoteBody(body, { isCreate }) {
  const data = {};
  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined && body[field] !== null) {
      data[field] = String(body[field]).trim();
    }
  }
  if ((isCreate || data.text !== undefined) && !data.text) {
    return { error: 'English quote text is required' };
  }
  if (body.date !== undefined) {
    const date = body.date ? String(body.date).trim() : null;
    if (date && !isValidDate(date)) {
      return { error: 'date must be a valid YYYY-MM-DD date' };
    }
    data.date = date;
  }
  if (body.active !== undefined) {
    data.active = body.active === true || body.active === 'true';
  }
  return { data };
}

// Public: the quote for a day (?date=YYYY-MM-DD, the app's local day;
// defaults to today in India). Picks, in order: a quote scheduled for that
// date, a quote from the undated pool (rotates daily), the latest past
// scheduled quote. data is null when there are no active quotes.
router.get('/daily-quote', async (req, res) => {
  try {
    const date = isValidDate(req.query.date) ? req.query.date : todayInIndia();

    let quote = await DailyQuote.findOne({ active: true, date })
      .sort({ updatedAt: -1 })
      .select(PUBLIC_FIELDS);

    if (!quote) {
      const pool = await DailyQuote.find({ active: true, date: null })
        .sort({ createdAt: 1, _id: 1 })
        .select(PUBLIC_FIELDS);
      if (pool.length) quote = pool[rotationIndex(date, pool.length)];
    }

    if (!quote) {
      quote = await DailyQuote.findOne({ active: true, date: { $ne: null, $lt: date } })
        .sort({ date: -1 })
        .select(PUBLIC_FIELDS);
    }

    res.json({ success: true, date, data: quote || null });
  } catch (err) {
    console.error('Get daily quote error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: all quotes, scheduled ones (newest date first) before the pool
router.get('/admin/daily-quotes', authenticateAdmin, async (req, res) => {
  try {
    const quotes = await DailyQuote.find().sort({ date: -1, createdAt: -1 });
    res.json({ success: true, data: quotes });
  } catch (err) {
    console.error('List daily quotes error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: create quote
router.post('/admin/daily-quotes', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = readQuoteBody(req.body || {}, { isCreate: true });
    if (error) return res.status(400).json({ success: false, message: error });

    const quote = await DailyQuote.create(data);
    res.status(201).json({ success: true, data: quote });
  } catch (err) {
    console.error('Create daily quote error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: update quote
router.put('/admin/daily-quotes/:id', authenticateAdmin, async (req, res) => {
  try {
    const { data, error } = readQuoteBody(req.body || {}, { isCreate: false });
    if (error) return res.status(400).json({ success: false, message: error });

    const quote = await DailyQuote.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true
    });
    if (!quote) return res.status(404).json({ success: false, message: 'Quote not found' });
    res.json({ success: true, data: quote });
  } catch (err) {
    console.error('Update daily quote error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: delete quote
router.delete('/admin/daily-quotes/:id', authenticateAdmin, async (req, res) => {
  try {
    const quote = await DailyQuote.findByIdAndDelete(req.params.id);
    if (!quote) return res.status(404).json({ success: false, message: 'Quote not found' });
    res.json({ success: true, message: 'Quote deleted' });
  } catch (err) {
    console.error('Delete daily quote error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
