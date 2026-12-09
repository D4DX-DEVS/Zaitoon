// Uploads over 5 MB used to be saved as "region.digitaloceanspaces.com/bucket/key"
// (no https://), which a browser reads as a path on this site. Turns that
// into the bucket's https address; anything else is returned as it is.
export function fileUrl(url) {
  if (!url || /^(https?:|data:|blob:|\/)/i.test(url)) return url
  const m = url.match(/^([a-z0-9-]+\.digitaloceanspaces\.com)\/([^/]+)\/(.+)$/i)
  return m ? `https://${m[2]}.${m[1]}/${m[3]}` : `https://${url}`
}
