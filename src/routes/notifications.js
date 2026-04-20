// src/routes/notifications.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')
const { v4: uuidv4 } = require('uuid')

const db = () => getFirestore()

// GET /api/notifications — user's own notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const snap = await db().collection('notifications')
      .where('userId', '==', req.user.uid)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/notifications — create & send notification (internal/admin use)
router.post('/', authenticate, async (req, res) => {
  try {
    const { userId, message, type = 'system', link } = req.body
    if (!userId || !message) return res.status(400).json({ success: false, message: 'userId and message required' })

    const notif = {
      id:        uuidv4(),
      userId,
      message,
      type,
      link:      link || null,
      read:      false,
      createdAt: new Date(),
    }

    await db().collection('notifications').add(notif)
    res.status(201).json({ success: true, data: notif })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// PATCH /api/notifications/:id/read
router.patch('/:id/read', authenticate, async (req, res) => {
  try {
    await db().collection('notifications').doc(req.params.id).update({ read: true })
    res.json({ success: true, message: 'Marked as read' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// DELETE /api/notifications/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await db().collection('notifications').doc(req.params.id).delete()
    res.json({ success: true, message: 'Deleted' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
