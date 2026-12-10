const mongoose = require('mongoose');

const optionalText = () => ({ type: String, trim: true, default: '' });

const dailyQuoteSchema = new mongoose.Schema({
  // English text is required; other languages fall back to it in the app.
  text: { type: String, required: true, trim: true },
  mlText: optionalText(),
  hinText: optionalText(),
  urText: optionalText(),
  author: optionalText(),
  mlAuthor: optionalText(),
  hinAuthor: optionalText(),
  urAuthor: optionalText(),
  // 'YYYY-MM-DD': shown on that day. null: part of the pool that rotates
  // daily on days with no scheduled quote.
  date: {
    type: String,
    default: null,
    match: /^\d{4}-\d{2}-\d{2}$/
  },
  active: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

dailyQuoteSchema.index({ active: 1, date: 1 });

module.exports = mongoose.model('DailyQuote', dailyQuoteSchema);
