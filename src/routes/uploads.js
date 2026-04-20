// src/routes/uploads.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { uploadImage, uploadDocument, handleMulterError } = require('../middleware/upload')
const { uploadAvatar, uploadMedicalRecord, uploadCMSAsset } = require('../services/storageService')
const { getFirestore } = require('../config/firebase')
const { v4: uuidv4 } = require('uuid')

const db = () => getFirestore()

// POST /api/uploads/avatar
router.post('/avatar', authenticate, uploadImage, handleMulterError, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file provided' })

    const url = await uploadAvatar(req.user.uid, req.file.buffer, req.file.mimetype)

    // Update Firestore user document
    await db().collection('users').doc(req.user.uid).update({ photoURL: url })

    res.json({ success: true, data: { url } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/uploads/record
router.post('/record', authenticate, uploadDocument, handleMulterError, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file provided' })

    const { title = 'Untitled', type = 'Other' } = req.body
    const url = await uploadMedicalRecord(
      req.user.uid, req.file.buffer, req.file.mimetype, req.file.originalname
    )

    // Save metadata to Firestore
    const record = {
      patientId:  req.user.uid,
      title:      title.trim(),
      type,
      fileUrl:    url,
      fileName:   req.file.originalname,
      fileSize:   req.file.size,
      mimeType:   req.file.mimetype,
      createdAt:  new Date(),
    }
    const ref = await db().collection('medicalRecords').add(record)

    res.status(201).json({ success: true, data: { id: ref.id, ...record } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/uploads/cms  (admin only)
router.post('/cms', authenticate, uploadImage, handleMulterError, async (req, res) => {
  try {
    if (req.profile?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin only' })
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'No file provided' })

    const { assetName = uuidv4() } = req.body
    const url = await uploadCMSAsset(assetName, req.file.buffer, req.file.mimetype)

    res.json({ success: true, data: { url, assetName } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
