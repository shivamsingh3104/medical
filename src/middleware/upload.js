// src/middleware/upload.js
const multer  = require('multer')
const path    = require('path')

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_DOC_TYPES   = ['application/pdf', ...ALLOWED_IMAGE_TYPES]

const imageStorage = multer.memoryStorage()

const imageFilter = (req, file, cb) => {
  ALLOWED_IMAGE_TYPES.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error(`Only image files allowed. Received: ${file.mimetype}`), false)
}

const docFilter = (req, file, cb) => {
  ALLOWED_DOC_TYPES.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error(`Only PDF and image files allowed. Received: ${file.mimetype}`), false)
}

// Max 5 MB for images
exports.uploadImage = multer({
  storage:  imageStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('file')

// Max 10 MB for documents
exports.uploadDocument = multer({
  storage:  imageStorage,
  fileFilter: docFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).single('file')

// Error handler for multer errors
exports.handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'File is too large'
      : err.message
    return res.status(400).json({ success: false, message })
  }
  if (err) return res.status(400).json({ success: false, message: err.message })
  next()
}
