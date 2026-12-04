const express = require('express');
const router = express.Router();
const StoryLike = require('../models/storyLike');
const SingleStory = require('../models/singleStory');
const Story = require('../models/stories');
const BrightBoxStory = require('../models/brightBoxStory');
const { authenticateAdmin, authenticateFirebaseToken } = require('../middleware/auth');

const CONTENT_TYPES = ['story', 'bright_box_story'];
const OBJECT_ID = /^[a-f\d]{24}$/i;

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

// Current title and type for each liked id, from the content collections.
// Ids not found (deleted content) are missing from the returned map.
async function findContent(ids) {
  const objectIds = ids.filter((id) => OBJECT_ID.test(id));
  const found = new Map();
  if (!objectIds.length) return found;

  const [singles, brightBox, series] = await Promise.all([
    SingleStory.find({ _id: { $in: objectIds } }).select('title').lean(),
    BrightBoxStory.find({ _id: { $in: objectIds } }).select('title').lean(),
    Story.find({ 'seasons.episodes._id': { $in: objectIds } })
      .select('title seasons.seasonNumber seasons.episodes._id seasons.episodes.title')
      .lean(),
  ]);

  for (const s of singles) found.set(String(s._id), { title: s.title, type: 'single_story' });
  for (const s of brightBox) found.set(String(s._id), { title: s.title, type: 'bright_box_story' });

  const wanted = new Set(objectIds);
  for (const story of series) {
    for (const season of story.seasons || []) {
      for (const episode of season.episodes || []) {
        const id = String(episode._id);
        if (!wanted.has(id)) continue;
        found.set(id, {
          title: `${episode.title} (${story.title}, Season ${season.seasonNumber})`,
          type: 'episode',
        });
      }
    }
  }
  return found;
}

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
