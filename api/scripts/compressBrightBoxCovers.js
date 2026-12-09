// One-off: compress existing Bright Box story covers to WebP.
//
// Covers used to be stored exactly as uploaded: many are 3-7 MB animated
// GIFs (e.g. the "News Paper" category), slow to load in the app. Uploads
// are now compressed (routes/brightBoxStory.js); this converts the ones
// already saved the same way: 1200 px wide, WebP quality 75, GIFs as a
// still of their first frame.
//
//   node scripts/compressBrightBoxCovers.js              # preview only
//   node scripts/compressBrightBoxCovers.js --apply      # convert + save
//   node scripts/compressBrightBoxCovers.js --apply --delete-old
//
// The preview changes nothing. --apply uploads the WebP and points the story
// at it, without touching updatedAt (the app sorts episodes by it). Old files
// are kept unless --delete-old is given.

require('dotenv').config();

const mongoose = require('mongoose');
const axios = require('axios');
const sharp = require('sharp');

const BrightBoxStory = require('../models/brightBoxStory');
const { uploadBuffer, getFileKeyFromUrl, deleteFile } = require('../utils/cdn');

const APPLY = process.argv.includes('--apply');
const DELETE_OLD = process.argv.includes('--delete-old');

// Uploads over 5 MB were saved as "region.digitaloceanspaces.com/bucket/key"
// (no https://); turn that into a URL that can be downloaded.
function downloadUrl(url) {
  if (/^https?:\/\//i.test(url)) return url;
  const m = url.match(/^([a-z0-9-]+\.digitaloceanspaces\.com)\/([^/]+)\/(.+)$/i);
  return m ? `https://${m[2]}.${m[1]}/${m[3]}` : `https://${url}`;
}

async function download(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 60000,
    maxContentLength: 50 * 1024 * 1024,
  });
  return Buffer.from(res.data);
}

const kb = (n) => `${Math.round(n / 1024)} KB`;

async function main() {
  const mongoUri = process.env.MONGODB_URI || process.env.DB_URL || process.env.MONGO_URL;
  if (!mongoUri) {
    console.error('Missing MongoDB connection string (MONGODB_URI / DB_URL / MONGO_URL).');
    process.exit(1);
  }
  await mongoose.connect(mongoUri);

  const stories = await BrightBoxStory.find(
    { image: { $exists: true, $nin: [null, ''] } },
    { title: 1, image: 1 },
  ).lean();
  const todo = stories.filter((s) => !s.image.toLowerCase().split('?')[0].endsWith('.webp'));
  console.log(`${stories.length} Bright Box covers, ${todo.length} not WebP yet.`);
  console.log(APPLY ? 'Converting...' : 'Preview only (add --apply to convert).');

  let before = 0, after = 0, done = 0, failed = 0;
  for (const story of todo) {
    const url = downloadUrl(story.image);
    try {
      const original = await download(url);
      const webp = await sharp(original)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
      before += original.length;
      after += webp.length;
      console.log(`${kb(original.length).padStart(8)} -> ${kb(webp.length).padStart(7)}  ${story.title}`);
      if (!APPLY) continue;

      const name = (url.split('/').pop() || 'cover').replace(/\.[^.]+$/, '');
      const uploaded = await uploadBuffer(webp, `${name}.webp`, 'image/webp');
      await BrightBoxStory.updateOne(
        { _id: story._id },
        { $set: { image: uploaded.url } },
        { timestamps: false },
      );
      if (DELETE_OLD) {
        const key = getFileKeyFromUrl(story.image);
        if (key) await deleteFile(key).catch((e) => console.error('  could not delete old file:', e.message));
      }
      done++;
    } catch (e) {
      failed++;
      console.error(`  FAILED ${story.title}: ${e.message}`);
    }
  }

  console.log(`\nTotal ${kb(before)} -> ${kb(after)}` + (APPLY ? `; converted ${done}, failed ${failed}.` : `; failed to read ${failed}.`));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
