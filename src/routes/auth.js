// src/routes/auth.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { getAuth, getFirestore } = require('../config/firebase')

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: req.user, profile: req.profile })
})

// POST /api/auth/verify-token
router.post('/verify-token', async (req, res) => {
  try {
    const { token } = req.body
    if (!token) return res.status(400).json({ success: false, message: 'Token required' })
    const decoded = await getAuth().verifyIdToken(token)
    res.json({ success: true, uid: decoded.uid, email: decoded.email })
  } catch (e) {
    res.status(401).json({ success: false, message: 'Invalid token' })
  }
})

// POST /api/auth/revoke-tokens  (admin)
router.post('/revoke-tokens', authenticate, async (req, res) => {
  try {
    const { uid } = req.body
    await getAuth().revokeRefreshTokens(uid || req.user.uid)
    res.json({ success: true, message: 'Tokens revoked' })
  } catch (e) {
    res.status(500).json({ success: false, message: e.message })
  }
})

module.exports = router
