const mongoose = require('mongoose');

// One document per user per story they opened, kept for good (raw analytics
// events are deleted after 7 days). Gives admins unique readers per story,
// and `opens` shows how many times that user opened it.
const storyReadSchema = new mongoose.Schema({
  firebaseUid: {
    type: String,
    required: true
  },
  // Single story, episode or Bright Box story _id, as the app sends it
  contentId: {
    type: String,
    required: true
  },
  // Open event category: story (series episode), single_story or brightbox
  contentType: {
    type: String,
    default: 'story'
  },
  // Title at the last open; shown if the story is later deleted
  title: {
    type: String,
    trim: true,
    default: ''
  },
  opens: {
    type: Number,
    default: 0
  },
  firstOpenedAt: Date,
  lastOpenedAt: Date
}, { timestamps: true });

storyReadSchema.index({ firebaseUid: 1, contentId: 1 }, { unique: true });
storyReadSchema.index({ contentId: 1 });

module.exports = mongoose.model('StoryRead', storyReadSchema);
