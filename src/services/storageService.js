// src/services/storageService.js
const { getStorage } = require('../config/firebase')
const path = require('path')
const { v4: uuidv4 } = require('uuid')

/**
 * Upload a buffer to Firebase Storage and return the public download URL.
 * @param {Buffer}  buffer       - File buffer from multer memoryStorage
 * @param {string}  destination  - Full path in the bucket, e.g. 'avatars/uid/photo.jpg'
 * @param {string}  mimetype     - MIME type of the file
 * @returns {Promise<string>}    - Public download URL
 */
const uploadBuffer = async (buffer, destination, mimetype) => {
  const bucket = getStorage().bucket()
  const token  = uuidv4()
  const file   = bucket.file(destination)

  await file.save(buffer, {
    metadata: {
      contentType: mimetype,
      metadata: { firebaseStorageDownloadTokens: token },
    },
    resumable: false,
  })

  const encodedPath = encodeURIComponent(destination)
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${token}`
  return url
}

/**
 * Delete a file from Firebase Storage by its public URL or storage path.
 */
const deleteFile = async (urlOrPath) => {
  try {
    const bucket = getStorage().bucket()
    let filePath = urlOrPath

    // Extract path from full URL
    if (urlOrPath.startsWith('https://')) {
      const match = urlOrPath.match(/\/o\/(.+?)\?/)
      if (match) filePath = decodeURIComponent(match[1])
    }

    await bucket.file(filePath).delete()
  } catch (e) {
    console.warn('[Storage] Delete failed (may not exist):', e.message)
  }
}

/**
 * Upload avatar for a user.
 */
const uploadAvatar = (uid, buffer, mimetype) => {
  const ext = mimetype.split('/')[1] || 'jpg'
  return uploadBuffer(buffer, `avatars/${uid}/avatar.${ext}`, mimetype)
}

/**
 * Upload a medical record for a patient.
 */
const uploadMedicalRecord = (uid, buffer, mimetype, filename) => {
  const ext  = path.extname(filename) || '.pdf'
  const safe = `${uuidv4()}${ext}`
  return uploadBuffer(buffer, `records/${uid}/${safe}`, mimetype)
}

/**
 * Upload a CMS asset (logo, hero image).
 */
const uploadCMSAsset = (name, buffer, mimetype) => {
  const ext  = mimetype.split('/')[1] || 'png'
  return uploadBuffer(buffer, `cms/${name}.${ext}`, mimetype)
}

module.exports = { uploadBuffer, deleteFile, uploadAvatar, uploadMedicalRecord, uploadCMSAsset }
