// src/routes/doctors.js
const router   = require('express').Router()
const { authenticate, requireAdmin, requireDoctor } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')
const { body, query, validationResult } = require('express-validator')

const db = () => getFirestore()
const validate = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) return res.status(422).json({ success: false, errors: errors.array() })
  next()
}

// GET /api/doctors
router.get('/', async (req, res) => {
  try {
    const { specialty, online, limit: lim = 20, page = 1 } = req.query
    let ref = db().collection('doctors').where('active', '==', true)
    if (specialty && specialty !== 'All') ref = ref.where('specialty', '==', specialty)
    if (online === 'true') ref = ref.where('availableOnline', '==', true)
    ref = ref.orderBy('rating', 'desc').limit(Number(lim))

    const snap = await ref.get()
    const doctors = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    res.json({ success: true, data: doctors, total: doctors.length })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/doctors/:id
router.get('/:id', async (req, res) => {
  try {
    const snap = await db().collection('doctors').doc(req.params.id).get()
    if (!snap.exists) return res.status(404).json({ success: false, message: 'Doctor not found' })
    res.json({ success: true, data: { id: snap.id, ...snap.data() } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/doctors/:id/availability
router.get('/:id/availability', authenticate, async (req, res) => {
  try {
    const snap = await db().collection('appointments')
      .where('doctorId', '==', req.params.id)
      .where('status', 'in', ['pending', 'confirmed'])
      .get()
    const bookedSlots = snap.docs.map(d => d.data().scheduledAt)
    res.json({ success: true, data: bookedSlots })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/doctors
router.post('/', authenticate, requireAdmin,
  body('name').notEmpty(),
  body('specialty').notEmpty(),
  body('email').isEmail(),
  validate,
  async (req, res) => {
    try {
      const ref = await db().collection('doctors').add({
        ...req.body,
        active: true, rating: 0, reviewCount: 0, verified: false,
        createdAt: new Date(), updatedAt: new Date(),
      })
      const snap = await ref.get()
      res.status(201).json({ success: true, data: { id: ref.id, ...snap.data() } })
    } catch (e) { res.status(500).json({ success: false, message: e.message }) }
  }
)

// PUT /api/doctors/:id
router.put('/:id', authenticate, requireDoctor, async (req, res) => {
  try {
    await db().collection('doctors').doc(req.params.id).update({ ...req.body, updatedAt: new Date() })
    res.json({ success: true, message: 'Doctor updated' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// DELETE /api/doctors/:id
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await db().collection('doctors').doc(req.params.id).delete()
    res.json({ success: true, message: 'Doctor deleted' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
