const StoryRead = require('../models/storyRead');

// Analytics events that mean a story was opened, and the type saved for each
const OPEN_EVENTS = {
  story_open: 'story',
  single_story_open: 'single_story',
  brightbox_open: 'brightbox',
};

// Count the story opens among logged analytics events into StoryRead: one
// record per user per story, with the number of opens. Never throws, so
// event logging does not fail because of it.
async function recordStoryOpens(firebaseUid, events) {
  const byStory = new Map();
  for (const e of events) {
    const contentType = OPEN_EVENTS[e.eventType];
    if (!contentType || !e.contentId) continue;

    const at = e.createdAt instanceof Date && !isNaN(e.createdAt) ? e.createdAt : new Date();
    const id = String(e.contentId);
    const entry = byStory.get(id) || { contentType, title: '', opens: 0, first: at, last: at };
    entry.opens += 1;
    if (at < entry.first) entry.first = at;
    if (at > entry.last) entry.last = at;
    if (e.contentTitle) entry.title = String(e.contentTitle).trim().slice(0, 300);
    byStory.set(id, entry);
  }
  if (!byStory.size) return;

  const ops = [...byStory].map(([contentId, s]) => ({
    updateOne: {
      filter: { firebaseUid, contentId },
      update: {
        $inc: { opens: s.opens },
        $min: { firstOpenedAt: s.first },
        $max: { lastOpenedAt: s.last },
        $set: s.title ? { contentType: s.contentType, title: s.title } : { contentType: s.contentType },
      },
      upsert: true,
    },
  }));

  try {
    await StoryRead.bulkWrite(ops, { ordered: false });
  } catch (err) {
    console.error('[StoryReads] Could not record story opens:', err.message);
  }
}

module.exports = { recordStoryOpens };
