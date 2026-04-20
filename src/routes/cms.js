// src/routes/cms.js
const router = require('express').Router()
const { authenticate, requireAdmin } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')

const db  = () => getFirestore()
const DOC = 'config'
const COL = 'cms'

// GET /api/cms — public
router.get('/', async (req, res) => {
  try {
    const snap = await db().collection(COL).doc(DOC).get()
    res.json({ success: true, data: snap.exists ? snap.data() : {} })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// PUT /api/cms — admin only
router.put('/', authenticate, requireAdmin, async (req, res) => {
  try {
    await db().collection(COL).doc(DOC).set(
      { ...req.body, updatedAt: new Date(), updatedBy: req.user.uid },
      { merge: true }
    )
    res.json({ success: true, message: 'CMS config updated' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
