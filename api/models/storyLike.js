const mongoose = require('mongoose');

// One document per user per liked story. The app keeps the user's liked list
// on the device; these records give admins a like count per story.
const storyLikeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Single story, episode or Bright Box story _id, as the app sends it
  contentId: {
    type: String,
    required: true
  },
  contentType: {
    type: String,
    enum: ['story', 'bright_box_story'],
    default: 'story'
  },
  // Title when liked; shown if the story is later deleted
  title: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

storyLikeSchema.index({ user: 1, contentId: 1 }, { unique: true });
storyLikeSchema.index({ contentId: 1 });

module.exports = mongoose.model('StoryLike', storyLikeSchema);
