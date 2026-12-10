const express = require('express');
const router = express.Router();
const StoryLike = require('../models/storyLike');
const { findContent } = require('../utils/storyContent');
const { authenticateAdmin, authenticateFirebaseToken } = require('../middleware/auth');

const CONTENT_TYPES = ['story', 'bright_box_story'];

// App: like a story. Liking again keeps a single record.
router.put('/story-likes/:contentId', authenticateFirebaseToken, async (req, res) => {
  try {
    const contentType = CONTENT_TYPES.includes(req.body?.contentType)
      ? req.body.contentType
      : 'story';
    const title = typeof req.body?.title === 'string'
      ? req.body.title.trim().slice(0, 300)
      : '';
    await StoryLike.updateOne(
      { user: req.userId, contentId: req.params.contentId },
      { $set: { contentType, title } },
      { upsert: true }
    );
    res.json({ success: true });
  } catch (err) {
    // Two likes for the same story raced; the record exists either way
    if (err.code === 11000) return res.json({ success: true });
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// App: unlike a story
router.delete('/story-likes/:contentId', authenticateFirebaseToken, async (req, res) => {
  try {
    await StoryLike.deleteOne({ user: req.userId, contentId: req.params.contentId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: like count per story, most liked first
router.get('/admin/story-likes', authenticateAdmin, async (req, res) => {
  try {
    const counts = await StoryLike.aggregate([
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: '$contentId',
          likes: { $sum: 1 },
          title: { $last: '$title' },
          lastLikedAt: { $max: '$createdAt' },
        },
      },
      { $sort: { likes: -1, lastLikedAt: -1 } },
    ]);

    const content = await findContent(counts.map((c) => c._id));
    const data = counts.map((c) => {
      const current = content.get(c._id);
      return {
        contentId: c._id,
        title: current?.title || c.title || 'Untitled',
        type: current?.type || 'removed',
        likes: c.likes,
        lastLikedAt: c.lastLikedAt,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
