const express = require('express');
const path = require('path');
const router = express.Router();
const BrightBoxVideo = require('../models/brightBoxVideo');
const { authenticateAdmin } = require('../middleware/auth');
const { upload, deleteFile, getFileKeyFromUrl } = require('../utils/cdn');

const TITLE_FIELDS = ['title', 'mlTitle', 'hinTitle', 'urTitle'];
const VIDEO_FIELDS = ['video', 'mlVideo', 'hinVideo', 'urVideo'];
const PUBLIC_FIELDS = [...TITLE_FIELDS, ...VIDEO_FIELDS, 'coverImage', 'createdAt'].join(' ');

// Formats the app can play on both Android and iOS
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.m4v'];

// YouTube watch, Shorts, live, embed and youtu.be links with an 11-character video id
const YOUTUBE_URL = /^https?:\/\/(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{11}(?:[?&#/].*)?$/i;
const isYouTubeUrl = (url) => YOUTUBE_URL.test(url || '');

// coverImage: image file. video, mlVideo, hinVideo, urVideo: a video file per
// language, or the same field sent as text with a YouTube link.
const uploadFields = upload.fields([
  { name: 'coverImage', maxCount: 1 },
  ...VIDEO_FIELDS.map(name => ({ name, maxCount: 1 }))
]);

const uploadedFile = (req, field) => req.files && req.files[field] && req.files[field][0];

const uploadedUrls = (req) =>
  Object.values(req.files || {}).flat().map(file => file.location);

// Best-effort removal of uploaded files from Spaces; YouTube links are
// skipped and failures are only logged.
async function removeFiles(urls) {
  await Promise.all(urls.filter(url => url && !isYouTubeUrl(url)).map(async (url) => {
    try {
      await deleteFile(getFileKeyFromUrl(url));
    } catch (err) {
      console.error('Delete bright box video file error:', err.message);
    }
  }));
}

// Applies titles, uploaded files, YouTube links and the active flag from the
// request to `video` (new or existing). A video field sent empty, with no
// file, removes that language's video. Returns { error } or { replaced }:
// the URLs of files that are no longer used, to delete once saved.
function applyChanges(video, req) {
  const body = req.body || {};
  const replaced = [];

  for (const field of TITLE_FIELDS) {
    if (body[field] !== undefined && body[field] !== null) {
      video[field] = String(body[field]).trim();
    }
  }
  if (!video.title) return { error: 'English title is required' };

  const cover = uploadedFile(req, 'coverImage');
  if (cover) {
    if (!(cover.mimetype || '').startsWith('image/')) {
      return { error: 'Cover must be an image' };
    }
    replaced.push(video.coverImage);
    video.coverImage = cover.location;
  }
  if (!video.coverImage) return { error: 'Cover image is required' };

  for (const field of VIDEO_FIELDS) {
    const file = uploadedFile(req, field);
    const link = typeof body[field] === 'string' ? body[field].trim() : undefined;
    if (file) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!VIDEO_EXTENSIONS.includes(ext)) {
        return { error: `Video must be one of: ${VIDEO_EXTENSIONS.join(', ')}` };
      }
      replaced.push(video[field]);
      video[field] = file.location;
    } else if (link !== undefined && link !== video[field]) {
      if (link && !isYouTubeUrl(link)) {
        return { error: 'Video link must be a YouTube link' };
      }
      replaced.push(video[field]);
      video[field] = link;
    }
  }
  if (!VIDEO_FIELDS.some(field => video[field])) {
    return { error: 'Add the video in at least one language' };
  }

  if (body.active !== undefined) {
    video.active = body.active === true || body.active === 'true';
  }
  return { replaced: replaced.filter(Boolean) };
}

// Public: active bright box videos, newest first
router.get('/bright-box-videos', async (req, res) => {
  try {
    const videos = await BrightBoxVideo.find({ active: true })
      .sort({ createdAt: -1 })
      .select(PUBLIC_FIELDS)
      .lean();
    res.json({ success: true, data: videos });
  } catch (err) {
    console.error('Get bright box videos error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: all bright box videos, newest first
router.get('/admin/bright-box-videos', authenticateAdmin, async (req, res) => {
  try {
    const videos = await BrightBoxVideo.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: videos });
  } catch (err) {
    console.error('List bright box videos error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: create bright box video (multipart form)
router.post('/admin/bright-box-videos', authenticateAdmin, uploadFields, async (req, res) => {
  try {
    const video = new BrightBoxVideo();
    const { error } = applyChanges(video, req);
    if (error) {
      await removeFiles(uploadedUrls(req));
      return res.status(400).json({ success: false, message: error });
    }

    await video.save();
    res.status(201).json({ success: true, data: video });
  } catch (err) {
    console.error('Create bright box video error:', err);
    await removeFiles(uploadedUrls(req));
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: update bright box video (multipart form, or JSON for titles/links/active)
router.put('/admin/bright-box-videos/:id', authenticateAdmin, uploadFields, async (req, res) => {
  try {
    const video = await BrightBoxVideo.findById(req.params.id);
    if (!video) {
      await removeFiles(uploadedUrls(req));
      return res.status(404).json({ success: false, message: 'Bright box video not found' });
    }

    const { error, replaced } = applyChanges(video, req);
    if (error) {
      await removeFiles(uploadedUrls(req));
      return res.status(400).json({ success: false, message: error });
    }

    await video.save();
    await removeFiles(replaced);
    res.json({ success: true, data: video });
  } catch (err) {
    console.error('Update bright box video error:', err);
    await removeFiles(uploadedUrls(req));
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Admin: delete bright box video and its uploaded files
router.delete('/admin/bright-box-videos/:id', authenticateAdmin, async (req, res) => {
  try {
    const video = await BrightBoxVideo.findByIdAndDelete(req.params.id);
    if (!video) return res.status(404).json({ success: false, message: 'Bright box video not found' });

    await removeFiles([video.coverImage, ...VIDEO_FIELDS.map(field => video[field])]);
    res.json({ success: true, message: 'Bright box video deleted' });
  } catch (err) {
    console.error('Delete bright box video error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
