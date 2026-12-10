const express = require('express');
const path = require('path');
const router = express.Router();
const AudioStory = require('../models/audioStory');
const { authenticateAdmin } = require('../middleware/auth');
const { upload, deleteFile, getFileKeyFromUrl } = require('../utils/cdn');

const TITLE_FIELDS = ['title', 'mlTitle', 'hinTitle', 'urTitle'];
const AUDIO_FIELDS = ['audio', 'mlAudio', 'hinAudio', 'urAudio'];
const PUBLIC_FIELDS = [...TITLE_FIELDS, ...AUDIO_FIELDS, 'coverImage', 'createdAt'].join(' ');

// Formats the app can play on both Android and iOS
const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.wav'];

// coverImage: image file. audio, mlAudio, hinAudio, urAudio: narration per language.
const uploadFields = upload.fields([
  { name: 'coverImage', maxCount: 1 },
  ...AUDIO_FIELDS.map(name => ({ name, maxCount: 1 }))
]);

const uploadedFile = (req, field) => req.files && req.files[field] && req.files[field][0];

const uploadedUrls = (req) =>
  Object.values(req.files || {}).flat().map(file => file.location);

// Best-effort removal of files from Spaces; failures are only logged.
async function removeFiles(urls) {
  await Promise.all(urls.filter(Boolean).map(async (url) => {
    try {
      await deleteFile(getFileKeyFromUrl(url));
    } catch (err) {
      console.error('Delete audio story file error:', err.message);
    }
  }));
}

// Applies titles, uploaded files and the active flag from the request to
// `story` (new or existing). An audio field sent empty, with no file,
// removes that language's narration. Returns { error } or { replaced }:
// the URLs of files that are no longer used, to delete once saved.
function applyChanges(story, req) {
  const body = req.body || {};
  const replaced = [];

  for (const field of TITLE_FIELDS) {
    if (body[field] !== undefined && body[field] !== null) {
      story[field] = String(body[field]).trim();
    }
  }
  if (!story.title) return { error: 'English title is required' };

  const cover = uploadedFile(req, 'coverImage');
  if (cover) {
    if (!(cover.mimetype || '').startsWith('image/')) {
      return { error: 'Cover must be an image' };
    }
    replaced.push(story.coverImage);
    story.coverImage = cover.location;
  }
  if (!story.coverImage) return { error: 'Cover image is required' };

  for (const field of AUDIO_FIELDS) {
    const file = uploadedFile(req, field);
    if (file) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!AUDIO_EXTENSIONS.includes(ext)) {
        return { error: `Audio must be one of: ${AUDIO_EXTENSIONS.join(', ')}` };
      }
      replaced.push(story[field]);
      story[field] = file.location;
    } else if (body[field] === '') {
      replaced.push(story[field]);
      story[field] = '';
    }
  }
  if (!AUDIO_FIELDS.some(field => story[field])) {
    return { error: 'Add the story audio in at least one language' };
  }

  if (body.active !== undefined) {
    story.active = body.active === true || body.active === 'true';
  }
  return { replaced: replaced.filter(Boolean) };
}

// Public: active audio stories, newest first
router.get('/audio-stories', async (req, res) => {
  try {
    const stories = await AudioStory.find({ active: true })
      .sort({ createdAt: -1 })
      .select(PUBLIC_FIELDS)
      .lean();
    res.json({ success: true, data: stories });
  } catch (err) {
    console.error('Get audio stories error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: all audio stories, newest first
router.get('/admin/audio-stories', authenticateAdmin, async (req, res) => {
  try {
    const stories = await AudioStory.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: stories });
  } catch (err) {
    console.error('List audio stories error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: create audio story (multipart form)
router.post('/admin/audio-stories', authenticateAdmin, uploadFields, async (req, res) => {
  try {
    const story = new AudioStory();
    const { error } = applyChanges(story, req);
    if (error) {
      await removeFiles(uploadedUrls(req));
      return res.status(400).json({ success: false, message: error });
    }

    await story.save();
    res.status(201).json({ success: true, data: story });
  } catch (err) {
    console.error('Create audio story error:', err);
    await removeFiles(uploadedUrls(req));
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: update audio story (multipart form, or JSON for titles/active)
router.put('/admin/audio-stories/:id', authenticateAdmin, uploadFields, async (req, res) => {
  try {
    const story = await AudioStory.findById(req.params.id);
    if (!story) {
      await removeFiles(uploadedUrls(req));
      return res.status(404).json({ success: false, message: 'Audio story not found' });
    }

    const { error, replaced } = applyChanges(story, req);
    if (error) {
      await removeFiles(uploadedUrls(req));
      return res.status(400).json({ success: false, message: error });
    }

    await story.save();
    await removeFiles(replaced);
    res.json({ success: true, data: story });
  } catch (err) {
    console.error('Update audio story error:', err);
    await removeFiles(uploadedUrls(req));
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: delete audio story and its files
router.delete('/admin/audio-stories/:id', authenticateAdmin, async (req, res) => {
  try {
    const story = await AudioStory.findByIdAndDelete(req.params.id);
    if (!story) return res.status(404).json({ success: false, message: 'Audio story not found' });

    await removeFiles([story.coverImage, ...AUDIO_FIELDS.map(field => story[field])]);
    res.json({ success: true, message: 'Audio story deleted' });
  } catch (err) {
    console.error('Delete audio story error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
