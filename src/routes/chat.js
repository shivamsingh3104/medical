// src/routes/chat.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')

const db = () => getFirestore()

// GET /api/chat/rooms  — list rooms for the current user
router.get('/rooms', authenticate, async (req, res) => {
  try {
    const { uid, role } = req.user
    const field = req.profile?.role === 'doctor' ? 'doctorId' : 'patientId'

    const snap = await db()
      .collection('chatRooms')
      .where(field, '==', uid)
      .orderBy('updatedAt', 'desc')
      .limit(50)
      .get()

    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/chat/rooms  — create or get existing room
router.post('/rooms', authenticate, async (req, res) => {
  try {
    const { doctorId, patientId } = req.body
    if (!doctorId || !patientId) {
      return res.status(400).json({ success: false, message: 'doctorId and patientId required' })
    }

    const roomId = [doctorId, patientId].sort().join('_')
    const ref    = db().collection('chatRooms').doc(roomId)
    const snap   = await ref.get()

    if (snap.exists) {
      return res.json({ success: true, data: { id: snap.id, ...snap.data() }, existing: true })
    }

    // Fetch names
    const [docSnap, patSnap] = await Promise.all([
      db().collection('users').doc(doctorId).get(),
      db().collection('users').doc(patientId).get(),
    ])

    const room = {
      doctorId,
      patientId,
      doctorName:  docSnap.data()?.name  || 'Doctor',
      patientName: patSnap.data()?.name  || 'Patient',
      lastMessage: null,
      unread:      0,
      createdAt:   new Date(),
      updatedAt:   new Date(),
    }

    await ref.set(room)
    res.status(201).json({ success: true, data: { id: roomId, ...room }, existing: false })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/chat/rooms/:roomId/messages
router.get('/rooms/:roomId/messages', authenticate, async (req, res) => {
  try {
    const snap = await db()
      .collection('chatRooms')
      .doc(req.params.roomId)
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get()

    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/chat/rooms/:roomId/messages  (REST fallback for Socket.io)
router.post('/rooms/:roomId/messages', authenticate, async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) return res.status(400).json({ success: false, message: 'Text required' })

    const msg = {
      text:       text.trim(),
      senderId:   req.user.uid,
      senderName: req.profile?.name || 'User',
      senderRole: req.profile?.role || 'patient',
      createdAt:  new Date(),
    }

    const ref = await db()
      .collection('chatRooms')
      .doc(req.params.roomId)
      .collection('messages')
      .add(msg)

    // Update room lastMessage
    await db().collection('chatRooms').doc(req.params.roomId).update({
      lastMessage: text.trim().slice(0, 80),
      updatedAt:   new Date(),
    })

    res.status(201).json({ success: true, data: { id: ref.id, ...msg } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
