const express = require("express");
const router = express.Router();

// Links into the kids app: https://<this host>/<type>/<id>. Android and iOS
// open them in the app once they have verified the two .well-known files
// below; anyone without the app gets a page with the store links.
const IOS_APP_ID = "4SL3SA6P9W.co.d4dx.zaitoon";
const ANDROID_PACKAGE = "co.d4dx.zaitoon";
const LINK_TYPES = ["story", "read", "brightbox", "video", "kidscorner"];
const APP_STORE_URL = "https://apps.apple.com/in/app/zai-toon-kids/id6737912105";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=co.d4dx.zaitoon";

// iOS Universal Links
router.get("/.well-known/apple-app-site-association", (req, res) => {
  res.json({
    applinks: {
      details: [
        {
          appIDs: [IOS_APP_ID],
          components: LINK_TYPES.map((type) => ({ "/": `/${type}/*` })),
        },
      ],
    },
  });
});

// Android App Links. ANDROID_CERT_SHA256 lists the SHA-256 fingerprints of
// the certificates that sign the app (the Play App Signing key, plus the
// upload key for builds installed outside Play), comma separated.
router.get("/.well-known/assetlinks.json", (req, res) => {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 || "")
    .split(",")
    .map((fingerprint) => fingerprint.trim())
    .filter(Boolean);
  res.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: ANDROID_PACKAGE,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
});

// Shown when a link is opened without the app installed.
router.get("/:type/:id", (req, res, next) => {
  const { type, id } = req.params;
  if (!LINK_TYPES.includes(type) || !/^[0-9a-fA-F]{24}$/.test(id)) {
    return next();
  }
  const appUrl = `zaitoon://${type}/${id}`;
  res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Zai Toon Kids</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
           font-family: -apple-system, system-ui, sans-serif; background: #faf5ff; color: #2d1b3d; text-align: center; }
    main { padding: 32px 24px; max-width: 360px; }
    h1 { font-size: 24px; margin: 0 0 8px; }
    p { margin: 0 0 24px; line-height: 1.5; }
    a { display: block; margin: 12px 0; padding: 14px; border-radius: 14px; font-weight: 600;
        text-decoration: none; background: #fff; color: #ac28dc; border: 2px solid #ac28dc; }
    a.primary { background: #ac28dc; color: #fff; }
  </style>
</head>
<body>
  <main>
    <h1>Zai Toon Kids</h1>
    <p>This story is waiting for you in the Zai Toon Kids app.</p>
    <a class="primary" href="${appUrl}">Open in the app</a>
    <a href="${APP_STORE_URL}">Get it on the App Store</a>
    <a href="${PLAY_STORE_URL}">Get it on Google Play</a>
  </main>
</body>
</html>`);
});

module.exports = router;
