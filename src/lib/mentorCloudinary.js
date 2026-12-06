// Large mentor photo helper.
//
// Mentor photos live in the existing profile/mentor Cloudinary account — do NOT
// reuse the events Cloudinary helpers (events use a separate account). This
// helper only rewrites plain Cloudinary upload URLs and returns anything else
// untouched.

const UPLOAD_PREFIX = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//
const LARGE_TRANSFORM = 'c_limit,w_1000,f_auto,q_auto'

export function mentorPhotoUrl(url) {
  if (typeof url !== 'string' || !url) return ''
  if (!UPLOAD_PREFIX.test(url)) return url
  if (url.startsWith(`${url.match(UPLOAD_PREFIX)[0]}${LARGE_TRANSFORM}/`)) return url
  return url.replace(UPLOAD_PREFIX, (match) => `${match}${LARGE_TRANSFORM}/`)
}
