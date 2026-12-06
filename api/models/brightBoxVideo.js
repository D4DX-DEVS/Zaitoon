const mongoose = require('mongoose');

const optionalText = () => ({ type: String, trim: true, default: '' });

// A portrait video for the app's Bright Box Videos section. Each language has
// its own title and video: an uploaded file (CDN URL) or a YouTube link.
// English title is required, and at least one language needs a video. The
// app plays the reader's language, falling back to English, then any language.
const brightBoxVideoSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  mlTitle: optionalText(),
  hinTitle: optionalText(),
  urTitle: optionalText(),
  // CDN URL or YouTube link per language ('' when that language has none)
  video: optionalText(),
  mlVideo: optionalText(),
  hinVideo: optionalText(),
  urVideo: optionalText(),
  coverImage: { type: String, required: true, trim: true },
  active: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

brightBoxVideoSchema.index({ active: 1, createdAt: -1 });

module.exports = mongoose.model('BrightBoxVideo', brightBoxVideoSchema);
