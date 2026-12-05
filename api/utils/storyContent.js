const SingleStory = require('../models/singleStory');
const Story = require('../models/stories');
const BrightBoxStory = require('../models/brightBoxStory');

const OBJECT_ID = /^[a-f\d]{24}$/i;

// Current title and type for each story id the app sends (single story,
// episode or Bright Box story), from the content collections.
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

module.exports = { findContent };
