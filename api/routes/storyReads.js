const express = require('express');
const router = express.Router();
const StoryRead = require('../models/storyRead');
const { findContent } = require('../utils/storyContent');
const { authenticateAdmin } = require('../middleware/auth');

// Admin: unique readers per story, most read first. A user who opens a story
// again still counts once in `readers`; `readAgain` counts the users who
// opened it more than once and `opens` counts every open.
router.get('/admin/story-reads', authenticateAdmin, async (req, res) => {
  try {
    const [stories, totalsResult] = await Promise.all([
      StoryRead.aggregate([
        { $sort: { lastOpenedAt: 1 } },
        {
          $group: {
            _id: '$contentId',
            readers: { $sum: 1 },
            readAgain: { $sum: { $cond: [{ $gt: ['$opens', 1] }, 1, 0] } },
            opens: { $sum: '$opens' },
            title: { $last: '$title' },
            lastReadAt: { $max: '$lastOpenedAt' },
          },
        },
        { $sort: { readers: -1, opens: -1 } },
      ]),
      // Across all stories: each user once
      StoryRead.aggregate([
        {
          $group: {
            _id: '$firebaseUid',
            opens: { $sum: '$opens' },
            readAgain: { $max: { $cond: [{ $gt: ['$opens', 1] }, 1, 0] } },
          },
        },
        {
          $group: {
            _id: null,
            readers: { $sum: 1 },
            readAgain: { $sum: '$readAgain' },
            opens: { $sum: '$opens' },
          },
        },
      ]),
    ]);

    const content = await findContent(stories.map((s) => s._id));
    const data = stories.map((s) => {
      const current = content.get(s._id);
      return {
        contentId: s._id,
        title: current?.title || s.title || 'Untitled',
        type: current?.type || 'removed',
        readers: s.readers,
        readAgain: s.readAgain,
        opens: s.opens,
        lastReadAt: s.lastReadAt,
      };
    });

    const totals = totalsResult[0] || { readers: 0, readAgain: 0, opens: 0 };
    res.json({
      success: true,
      data: {
        totals: {
          readers: totals.readers,
          readAgain: totals.readAgain,
          opens: totals.opens,
          stories: data.length,
        },
        stories: data,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
