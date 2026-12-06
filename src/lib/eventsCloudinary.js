// Client-side Cloudinary utilities for event image upload.
// Compresses images in the browser (canvas) before uploading directly to
// Cloudinary using a signed payload from /api/events-cloudinary.js.
// No image bytes pass through the Vercel function — only the signature.
//
// This module is for EVENT images only (events Cloudinary account).
// Profile/mentor photos use a separate Cloudinary account via
// src/services/auth.js (uploadImageToCloudinary). The two accounts never
// share config, env vars, or code.

const MAX_DIMENSION = 1600
const JPEG_QUALITY = 0.8
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB (Cloudinary free tier limit)
const SKIP_COMPRESSION_MAX_BYTES = 500 * 1024 // 500 KB

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

// ── Decision logic (testable) ─────────────────────────────────────────

// Decide whether an image needs compression/re-encoding.
// Re-encode when EITHER side exceeds MAX_DIMENSION, OR when the file is
// larger than SKIP_COMPRESSION_MAX_BYTES even if dimensions are fine.
// Skip only when both sides <= MAX_DIMENSION AND file is small enough.
export function shouldCompress(file, naturalWidth, naturalHeight) {
  if (!naturalWidth || !naturalHeight) return true
  const overDimension =
    naturalWidth > MAX_DIMENSION || naturalHeight > MAX_DIMENSION
  const tooLarge = file.size > SKIP_COMPRESSION_MAX_BYTES
  return overDimension || tooLarge
}

// Compute target output dimensions, preserving aspect ratio, capped at
// MAX_DIMENSION on the longest side.
export function getOutputDimensions(width, height) {
  if (!width || !height) return { width: 0, height: 0 }
  if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
    return { width, height }
  }
  const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height)
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
}

// ── Validation ─────────────────────────────────────────────────────────

export function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { ok: false, error: `Unsupported file type: ${file.type}. Use JPG, PNG, or WEBP.` }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 10 MB after compression.`,
    }
  }
  return { ok: true }
}

// ── EXIF orientation helpers ──────────────────────────────────────────

// Read the EXIF orientation tag (0x0112) from a JPEG buffer.
// Returns 1..8 or undefined if not present / not a JPEG.
export function readExifOrientation(buffer) {
  if (!(buffer instanceof Uint8Array || ArrayBuffer.isView(buffer))) {
    return undefined
  }
  const data = new Uint8Array(buffer)
  // JPEG starts with 0xFFD8
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return undefined

  let offset = 2
  while (offset < data.length - 1) {
    const marker = data[offset] << 8 | data[offset + 1]
    if (marker === 0xffd8) {
      offset += 2
      continue
    }
    if (marker < 0xffc0 || marker > 0xfffe) {
      // Not a marker with length; stop scanning
      break
    }
    const length = data[offset + 2] << 8 | data[offset + 3]
    if (offset + length > data.length) break

    // 0xFFE1 = APP1 (EXIF)
    if (marker === 0xffe1) {
      // APP1: length, then "Exif\0\0", then TIFF header
      const app1Start = offset + 2
      if (data.length < app1Start + 6) break
      const exifId = String.fromCharCode(
        data[app1Start + 4],
        data[app1Start + 5],
        data[app1Start + 6],
        data[app1Start + 7],
        data[app1Start + 8],
        data[app1Start + 9]
      )
      if (exifId !== 'Exif\0\0') break

      const tiffOffset = app1Start + 6
      const tiffHeader = data[tiffOffset] << 8 | data[tiffOffset + 1]
      const bigEndian = tiffHeader === 0x4d4d // "MM"

      const ifdOffset = bigEndian
        ? data[tiffOffset + 4] << 8 | data[tiffOffset + 5]
        : data[tiffOffset + 5] << 8 | data[tiffOffset + 4]

      const numEntries = bigEndian
        ? data[tiffOffset + ifdOffset] << 8 | data[tiffOffset + ifdOffset + 1]
        : data[tiffOffset + ifdOffset] << 8 | data[tiffOffset + ifdOffset + 1]
      // actually numEntries is little endian in both cases for the count
      const numEntriesLE =
        data[tiffOffset + ifdOffset] | (data[tiffOffset + ifdOffset + 1] << 8)

      for (let i = 0; i < numEntriesLE; i++) {
        const entryOffset = tiffOffset + ifdOffset + 2 + i * 12
        const tag = bigEndian
          ? data[entryOffset] << 8 | data[entryOffset + 1]
          : data[entryOffset] | (data[entryOffset + 1] << 8)
        const format = bigEndian
          ? data[entryOffset + 2] << 8 | data[entryOffset + 3]
          : data[entryOffset + 2] | (data[entryOffset + 3] << 8)
        const components = bigEndian
          ? data[entryOffset + 4] << 8 | data[entryOffset + 5]
          : data[entryOffset + 4] | (data[entryOffset + 5] << 8)
        const valueOffset = bigEndian
          ? data[entryOffset + 8] << 8 | data[entryOffset + 9]
          : data[entryOffset + 8] | (data[entryOffset + 9] << 8)

        // Tag 0x0112 = Orientation, format 3 = SHORT (2 bytes per component)
        if (tag === 0x0112 && format === 3 && components === 1) {
          const valOffset = valueOffset <= 4 ? entryOffset + 8 : tiffOffset + valueOffset
          if (valOffset + 1 <= data.length) {
            return bigEndian
              ? data[valOffset] << 8 | data[valOffset + 1]
              : data[valOffset] | (data[valOffset + 1] << 8)
          }
        }
      }
    }
    offset += length
  }
  return undefined
}

// Apply EXIF orientation when drawing to canvas.
// Handles orientations 1-8 (2,4,5,7 are mirrored variants).
export function drawImageWithOrientation(ctx, img, x, y, width, height) {
  const orientation = img._exifOrientation || 1
  ctx.save()
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0)
      break
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height)
      break
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height)
      break
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0)
      break
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0)
      break
    case 7:
      ctx.transform(0, -1, -1, 0, height, width)
      break
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width)
      break
    default:
      // 1: normal
      break
  }
  ctx.drawImage(img, x, y, width, height)
  ctx.restore()
}

// ── Image loading ──────────────────────────────────────────────────────

// Read a File as an ArrayBuffer
function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

// Load an image from a File into an HTMLImageElement and detect EXIF orientation
async function loadImageWithOrientation(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = URL.createObjectURL(file)
  }).then(async (img) => {
    const buffer = await readFileAsArrayBuffer(file)
    const orientation = readExifOrientation(buffer)
    img._exifOrientation = orientation
    URL.revokeObjectURL(img.src)
    return img
  })
}

// Compress an image file using canvas. Returns a compressed File (JPEG/WebP).
export async function compressImage(file) {
  const validation = validateFile(file)
  if (!validation.ok) throw new Error(validation.error)

  const img = await loadImageWithOrientation(file)
  const { width, height } = getOutputDimensions(img.naturalWidth, img.naturalHeight)
  const compressNeeded = shouldCompress(file, img.naturalWidth, img.naturalHeight)

  if (!compressNeeded) {
    return file
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  canvas.width = width
  canvas.height = height

  drawImageWithOrientation(ctx, img, 0, 0, width, height)

  // Determine output format: prefer WebP if supported, else JPEG
  const useWebP = canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0
  const mimeType = useWebP ? 'image/webp' : 'image/jpeg'
  const quality = JPEG_QUALITY

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Compression failed'))
        const compressedFile = new File([blob], file.name.replace(/\.[^/.]+$/, '.' + (useWebP ? 'webp' : 'jpg')), {
          type: mimeType,
          lastModified: Date.now(),
        })
        resolve(compressedFile)
      },
      mimeType,
      quality
    )
  })
}

// ── Cloudinary API helpers ───────────────────────────────────────────

// Get an authenticated config status from the Vercel function.
// Returns { configured: boolean, missing: string[] }.
export async function getCloudinaryStatus(idToken) {
  const res = await fetch('/api/events-cloudinary.js', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ action: 'status' }),
  })
  if (!res.ok) {
    let errorMsg = `Failed to fetch Cloudinary status (${res.status})`
    try {
      const err = await res.json()
      errorMsg = err.error || errorMsg
    } catch {
      errorMsg = `Failed to fetch Cloudinary status (${res.status}). Is the dev server running?`
    }
    const err = new Error(errorMsg)
    err.status = res.status
    throw err
  }
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Failed to fetch Cloudinary status')
  return { configured: !!data.configured, missing: data.missing || [] }
}

// Get a signed upload payload from the Vercel function
export async function getSignedUpload(eventId, idToken) {
  const doFetch = async () => fetch('/api/events-cloudinary.js', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ action: 'sign', eventId }),
  })
  let res = await doFetch()
  if (res.status === 429) {
    let retryAfter = 1
    try {
      const err = await res.json()
      retryAfter = err.retryAfter || Number(res.headers.get('Retry-After')) || 1
    } catch {
      retryAfter = Number(res.headers.get('Retry-After')) || 1
    }
    await new Promise((r) => setTimeout(r, retryAfter * 1000))
    res = await doFetch()
  }
  if (!res.ok) {
    let errorMsg = `Failed to get signed upload payload (${res.status})`
    let parsed = null
    try {
      parsed = await res.json()
      errorMsg = parsed.error || errorMsg
    } catch {
      // Non-JSON response (e.g., HTML 404 when /api is not running)
      errorMsg = `Failed to get signed upload payload (${res.status}). Is the dev server running?`
    }
    const err = new Error(errorMsg)
    err.status = res.status
    if (res.status === 401 || res.status === 403) err.abortBatch = true
    if (parsed?.missing) err.missing = parsed.missing
    throw err
  }
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Failed to sign upload')
  return data
}

// Upload a compressed file directly to Cloudinary using the signed payload
export async function uploadToCloudinary(file, signedPayload) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('api_key', signedPayload.api_key)
  formData.append('timestamp', signedPayload.timestamp)
  formData.append('signature', signedPayload.signature)
  formData.append('folder', signedPayload.folder)
  formData.append('allowed_formats', signedPayload.allowed_formats)

  const res = await fetch(`https://api.cloudinary.com/v1_1/${signedPayload.cloud_name}/image/upload`, {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const text = await res.text()
    let cloudinaryMsg = text
    try {
      const parsed = JSON.parse(text)
      if (parsed?.error?.message) cloudinaryMsg = parsed.error.message
      else if (parsed?.message) cloudinaryMsg = parsed.message
    } catch {
      // keep raw text
    }
    const err = new Error(cloudinaryMsg)
    err.status = res.status
    // Cloudinary auth/signature failures and our endpoint auth failures abort the batch.
    if (res.status === 401 || res.status === 403) err.abortBatch = true
    throw err
  }

  const data = await res.json()
  return {
    publicId: data.public_id,
    url: data.secure_url,
    width: data.width,
    height: data.height,
    bytes: data.bytes,
    format: data.format,
  }
}

// Delete images from Cloudinary via the Vercel function
export async function deleteCloudinaryImages(publicIds, deleteFolder = false, idToken) {
  const res = await fetch('/api/events-cloudinary.js', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ action: 'delete', publicIds, deleteFolder }),
  })
  if (!res.ok) {
    let errorMsg = `Failed to delete images (${res.status})`
    try {
      const err = await res.json()
      errorMsg = err.error || errorMsg
    } catch {
      errorMsg = `Failed to delete images (${res.status}). Is the dev server running?`
    }
    throw new Error(errorMsg)
  }
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Failed to delete images')
  return data
}

// Build a Cloudinary delivery URL with a named transformation
export function cloudinaryUrl(secureUrl, transformation = 'thumb') {
  if (!secureUrl) return secureUrl

  const transformations = {
    thumb: 'c_limit,w_400,f_auto,q_auto',
    cover: 'c_fill,w_600,h_400,f_auto,q_auto',
    full: 'c_limit,w_1600,f_auto,q_auto',
  }

  const transform = transformations[transformation] || transformations.thumb

  // Cloudinary secure_url looks like:
  // https://res.cloudinary.com/NAME/image/upload/v1234567890/folder/file.jpg
  // Insert transformation after /upload/
  const uploadMarker = '/image/upload/'
  const idx = secureUrl.indexOf(uploadMarker)
  if (idx === -1) return secureUrl

  const prefix = secureUrl.slice(0, idx + uploadMarker.length)
  const suffix = secureUrl.slice(idx + uploadMarker.length)
  // Remove any existing version (v1234567890/) from suffix
  const cleanSuffix = suffix.replace(/^v\d+\//, '')

  return `${prefix}${transform}/${cleanSuffix}`
}
