const mongoose = require('mongoose');

const optionalText = () => ({ type: String, trim: true, default: '' });

// A story kids listen to. Each language has its own title and narration:
// English title is required, and at least one language needs audio. The app
// plays the reader's language, falling back to English, then any language.
const audioStorySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  mlTitle: optionalText(),
  hinTitle: optionalText(),
  urTitle: optionalText(),
  // CDN URLs of the narration files ('' when that language has none)
  audio: optionalText(),
  mlAudio: optionalText(),
  hinAudio: optionalText(),
  urAudio: optionalText(),
  coverImage: { type: String, required: true, trim: true },
  active: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

audioStorySchema.index({ active: 1, createdAt: -1 });

module.exports = mongoose.model('AudioStory', audioStorySchema);
