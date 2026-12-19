// TRACE-170, Phase 8 S3 evidence E-3: synthetic stored values for the E-3 query and its checker.
// Every value is invented. Hosts are reserved example names (RFC 2606), documentation addresses
// (RFC 5737) or a synthetic 20-letter Supabase reference. The query must never print the paths,
// query strings, fragments or user names below; the synthetic check asserts that.
//
// expect: an origin; a rejection label; or "embedded" (a video the app embeds, so the query skips it).

export const SYNTHETIC_REF = "abcdefghijklmnopqrst";
const SB = `https://${SYNTHETIC_REF}.supabase.co`;
/** Synthetic references of other Supabase projects, in code-unit order (so aliases 1 and 2). */
export const OTHER_REFS = ["mnopqrstuvwxyzabcdef", "zyxwvutsrqponmlkjihg"];
const OTHER_SB = `https://${OTHER_REFS[1]}.supabase.co`;
// Other Supabase host forms: Storage and Functions subdomains, the legacy .supabase.in, and a port.
const SB_STORAGE = `https://${SYNTHETIC_REF}.storage.supabase.co`;
const SB_PORT = `http://${SYNTHETIC_REF}.supabase.co:54321`;
const OTHER_FUNCTIONS = `https://${OTHER_REFS[1]}.functions.supabase.co`;
const OTHER_IN = `https://${OTHER_REFS[1]}.supabase.in`;
const SECOND_STORAGE = `https://${OTHER_REFS[0]}.storage.supabase.co`;
// Storage signed URLs carry a token in the query string; assembled here so no literal looks like a key.
const signed = (base, path) => `${base}/storage/v1/object/sign/${path}?token=${["synthetic", "signature", "value"].join("-")}`;

export const FIXTURES = [
  // contractors.logo_url (img-src)
  { field: "contractors.logo_url", raw: signed(SB, "vendor-media/vendor-1/logo-1.png"), expect: SB },
  { field: "contractors.logo_url", raw: signed(SB, "vendor-media/vendor-2/logo-2.png"), expect: SB },
  { field: "contractors.logo_url", raw: signed(OTHER_SB, "old-bucket/logo-3.png"), expect: OTHER_SB },
  { field: "contractors.logo_url", raw: `${OTHER_FUNCTIONS}/render/logo-4.png`, expect: OTHER_FUNCTIONS },
  { field: "contractors.logo_url", raw: signed(SECOND_STORAGE, "logo-5.png"), expect: SECOND_STORAGE },
  { field: "contractors.logo_url", raw: "https://CDN.Example.COM:443/Logos/Logo.PNG#frag-secret", expect: "https://cdn.example.com" },
  { field: "contractors.logo_url", raw: "http://img.example.org:8080/a.png?x=private-query", expect: "http://img.example.org:8080" },
  { field: "contractors.logo_url", raw: "  https://padded.example.net/logo.png \n", expect: "https://padded.example.net" },
  { field: "contractors.logo_url", raw: "https://198.51.100.7/logo.png", expect: "https://198.51.100.7" },
  { field: "contractors.logo_url", raw: "https://img.example.com\\backslash-path.png", expect: "https://img.example.com" },
  { field: "contractors.logo_url", raw: "", expect: "blank" },
  { field: "contractors.logo_url", raw: "   ", expect: "blank" },
  { field: "contractors.logo_url", raw: "https://user-secret:pass-secret@creds.example.com/logo.png", expect: "userinfo" },
  { field: "contractors.logo_url", raw: "https://@empty-user.example.com/", expect: "userinfo" },
  { field: "contractors.logo_url", raw: "/mercurius-logo.png", expect: "relative" },
  { field: "contractors.logo_url", raw: "vendor-media/vendor-9/logo.png", expect: "relative" },
  { field: "contractors.logo_url", raw: "//protocol-relative.example.com/logo.png", expect: "scheme_relative" },
  { field: "contractors.logo_url", raw: "\\\\backslash-relative.example.com/logo.png", expect: "scheme_relative" },
  { field: "contractors.logo_url", raw: "data:image/png;base64,AAAA", expect: "scheme_data" },
  { field: "contractors.logo_url", raw: "blob:https://www.example.com/0000-1111", expect: "scheme_blob" },
  { field: "contractors.logo_url", raw: "javascript:alert(1)", expect: "scheme_other" },
  { field: "contractors.logo_url", raw: "ftp://files.example.com/logo.png", expect: "scheme_other" },
  { field: "contractors.logo_url", raw: "localhost:3000/logo.png", expect: "scheme_other" },
  { field: "contractors.logo_url", raw: "https:/one-slash.example.com/logo.png", expect: "nonstandard_slashes" },
  { field: "contractors.logo_url", raw: "https:no-slash.example.com/logo.png", expect: "nonstandard_slashes" },
  { field: "contractors.logo_url", raw: "https:///three-slashes.example.com/", expect: "nonstandard_slashes" },
  { field: "contractors.logo_url", raw: "https://", expect: "nonstandard_slashes" },
  { field: "contractors.logo_url", raw: "https://tab\tinside.example.com/", expect: "control_char" },
  { field: "contractors.logo_url", raw: "https://new\nline.example.com/", expect: "control_char" },

  // contractor_gallery.image_url (img-src)
  { field: "contractor_gallery.image_url", raw: signed(SB, "vendor-media/vendor-1/gallery-1.jpg"), expect: SB },
  { field: "contractor_gallery.image_url", raw: `${SB}/storage/v1/object/public/vendor-media/g.jpg`, expect: SB },
  { field: "contractor_gallery.image_url", raw: signed(SB_STORAGE, "vendor-media/vendor-1/gallery-2.jpg"), expect: SB_STORAGE },
  { field: "contractor_gallery.image_url", raw: "https://photos.example.com/p/1.jpg", expect: "https://photos.example.com" },
  { field: "contractor_gallery.image_url", raw: "https://xn--bcher-kva.example/p.jpg", expect: "https://xn--bcher-kva.example" },
  { field: "contractor_gallery.image_url", raw: "https://bücher.example/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://%65xample.com/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://[2001:db8::1]/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://under_score.example.com/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://trailing-dot.example.com./p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://1234/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://192.0.2.010/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://0x7f.0.0.1/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://exa mple.com/p.jpg", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://?q=1", expect: "host_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:/p.jpg", expect: "port_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:0/p.jpg", expect: "port_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:08443/p.jpg", expect: "port_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:65536/p.jpg", expect: "port_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:1:2/p.jpg", expect: "port_invalid" },
  { field: "contractor_gallery.image_url", raw: "https://port.example.com:65535/p.jpg", expect: "https://port.example.com:65535" },
  { field: "contractor_gallery.image_url", raw: null, expect: null },

  // job_photos.photo_url (img-src; the app stores storage paths and admin disputes renders them as is)
  { field: "job_photos.photo_url", raw: "11111111-2222-3333-4444-555555555555/evidence-1.jpg", expect: "relative" },
  { field: "job_photos.photo_url", raw: "homeowner-1/request-1/photo-2.png", expect: "relative" },
  { field: "job_photos.photo_url", raw: signed(SB, "job-photos/legacy.jpg"), expect: SB },
  { field: "job_photos.photo_url", raw: `${SB_PORT}/storage/v1/object/public/job-photos/local.jpg`, expect: SB_PORT },

  // contractors.video_url (media-src unless the app embeds it)
  { field: "contractors.video_url", raw: "https://www.youtube.com/watch?v=abc_DEF-123", expect: "embedded" },
  { field: "contractors.video_url", raw: "https://youtu.be/abc123", expect: "embedded" },
  { field: "contractors.video_url", raw: "https://www.youtube.com/embed/abc123", expect: "embedded" },
  { field: "contractors.video_url", raw: "https://vimeo.com/123456", expect: "embedded" },
  // the app's Vimeo pattern needs digits straight after "vimeo.com/", so a player URL is not embedded:
  // the app plays it in <video src> (observation O-E3-2)
  { field: "contractors.video_url", raw: "https://player.vimeo.com/video/123456", expect: "https://player.vimeo.com" },
  // the app's regexes are unanchored: a match anywhere embeds, so nothing loads from this host
  { field: "contractors.video_url", raw: "https://video.example.com/?next=youtu.be/abc", expect: "embedded" },
  { field: "contractors.video_url", raw: "https://www.youtube.com/shorts/abc123", expect: "https://www.youtube.com" },
  { field: "contractors.video_url", raw: "https://youtube.com/watch?feature=share&v=abc", expect: "https://youtube.com" },
  { field: "contractors.video_url", raw: "https://YOUTU.BE/abc123", expect: "https://youtu.be" },
  { field: "contractors.video_url", raw: "https://youtu.be/é", expect: "https://youtu.be" },
  { field: "contractors.video_url", raw: "https://vimeo.com/channels/staff", expect: "https://vimeo.com" },
  { field: "contractors.video_url", raw: "https://vimeo.com/٣٤٥", expect: "https://vimeo.com" },
  { field: "contractors.video_url", raw: `${SB}/storage/v1/object/public/vendor-media/promo.mp4`, expect: SB },
  { field: "contractors.video_url", raw: "https://media.example.com/promo.mp4?sig=private", expect: "https://media.example.com" },
  { field: "contractors.video_url", raw: `${OTHER_IN}/storage/v1/object/public/old-bucket/promo-2.mp4`, expect: OTHER_IN },
  // direct video the deployed policy blocks: no media-src, and default-src 'self' names no scheme
  { field: "contractors.video_url", raw: "data:video/mp4;base64,AAAA", expect: "scheme_data" },
  { field: "contractors.video_url", raw: "blob:https://www.example.com/2222-3333", expect: "scheme_blob" },
  { field: "contractors.video_url", raw: "  ", expect: "blank" },
  { field: "contractors.video_url", raw: "promo.mp4", expect: "relative" },
];

/** Substrings that must never appear in the query's output. */
export const FORBIDDEN_IN_OUTPUT = [
  "/storage/", "token=", "synthetic-signature", "?", "#", "@", "user-secret", "pass-secret", "frag-secret",
  "private-query", "sig=", "logo-1", "gallery-1", "evidence-1", "promo", "Logos", "vendor-media",
  "11111111-2222", "watch", "shorts", "channels", "creds.example", "protocol-relative", "bücher",
];
