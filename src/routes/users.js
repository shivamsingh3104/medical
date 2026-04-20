// src/routes/users.js
const router = require('express').Router()
const { authenticate, requireAdmin } = require('../middleware/auth')
const { getFirestore, getAuth } = require('../config/firebase')

const db = () => getFirestore()

// GET /api/users — Admin only
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { role, limit: lim = 50 } = req.query
    let ref = db().collection('users')
    if (role) ref = ref.where('role', '==', role)
    ref = ref.orderBy('createdAt', 'desc').limit(Number(lim))
    const snap = await ref.get()
    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/users/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    // Allow user to read their own profile; admin can read any
    if (req.user.uid !== req.params.id && req.profile?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' })
    }
    const snap = await db().collection('users').doc(req.params.id).get()
    if (!snap.exists) return res.status(404).json({ success: false, message: 'Not found' })
    res.json({ success: true, data: { id: snap.id, ...snap.data() } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// PUT /api/users/:id
router.put('/:id', authenticate, async (req, res) => {
  try {
    if (req.user.uid !== req.params.id && req.profile?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' })
    }
    // Prevent role escalation by non-admins
    const update = { ...req.body, updatedAt: new Date() }
    if (req.profile?.role !== 'admin') delete update.role
    await db().collection('users').doc(req.params.id).update(update)
    res.json({ success: true, message: 'User updated' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// DELETE /api/users/:id — Admin only
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await getAuth().deleteUser(req.params.id)
    await db().collection('users').doc(req.params.id).delete()
    res.json({ success: true, message: 'User deleted' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
