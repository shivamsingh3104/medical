// src/routes/appointments.js  (v2 — uses appointmentService)
const router  = require('express').Router()
const { authenticate, requireAdmin } = require('../middleware/auth')
const { getFirestore }  = require('../config/firebase')
const emailService      = require('../services/emailService')
const apptService       = require('../services/appointmentService')
const { body }          = require('express-validator')
const validate          = require('../middleware/validate')

const db = () => getFirestore()

// GET /api/appointments
router.get('/', authenticate, async (req, res) => {
  try {
    const { role, uid } = req.profile || {}
    const { status, limit: lim = 50 } = req.query
    let ref = db().collection('appointments')
    if (role === 'patient') ref = ref.where('patientId', '==', uid)
    else if (role === 'doctor') ref = ref.where('doctorId', '==', uid)
    if (status) ref = ref.where('status', '==', status)
    const snap = await ref.orderBy('createdAt', 'desc').limit(Number(lim)).get()
    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/appointments/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const snap = await db().collection('appointments').doc(req.params.id).get()
    if (!snap.exists) return res.status(404).json({ success: false, message: 'Not found' })
    const appt = snap.data()
    const uid  = req.user.uid
    const role = req.profile?.role
    if (role !== 'admin' && appt.patientId !== uid && appt.doctorId !== uid)
      return res.status(403).json({ success: false, message: 'Forbidden' })
    res.json({ success: true, data: { id: snap.id, ...appt } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/appointments
router.post('/', authenticate,
  body('doctorId').notEmpty(),
  body('scheduledAt').notEmpty(),
  body('type').isIn(['in-person', 'video']),
  validate,
  async (req, res) => {
    try {
      const payload = {
        ...req.body,
        patientId:   req.user.uid,
        patientName: req.profile?.name || 'Patient',
        scheduledAt: new Date(req.body.scheduledAt),
      }
      const appt = await apptService.createAppointment(payload)
      emailService.sendAppointmentConfirmation({ ...appt, patientEmail: req.user.email }).catch(console.error)
      res.status(201).json({ success: true, data: appt })
    } catch (e) {
      const status = e.message.includes('no longer available') ? 409 : 500
      res.status(status).json({ success: false, message: e.message })
    }
  }
)

// PUT /api/appointments/:id
router.put('/:id', authenticate, async (req, res) => {
  try {
    await db().collection('appointments').doc(req.params.id).update({ ...req.body, updatedAt: new Date() })
    res.json({ success: true, message: 'Updated' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// PATCH /api/appointments/:id/cancel
router.patch('/:id/cancel', authenticate, async (req, res) => {
  try {
    await db().collection('appointments').doc(req.params.id).update({ status: 'cancelled', updatedAt: new Date() })
    res.json({ success: true, message: 'Cancelled' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/appointments/availability/:doctorId
router.get('/availability/:doctorId', authenticate, async (req, res) => {
  try {
    const { date } = req.query
    if (!date) return res.status(400).json({ success: false, message: 'date required (YYYY-MM-DD)' })
    const slots = await apptService.getAvailableSlots(req.params.doctorId, date)
    res.json({ success: true, data: slots })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/appointments/stats/:doctorId
router.get('/stats/:doctorId', authenticate, async (req, res) => {
  try {
    const { doctorId } = req.params
    if (req.profile?.role !== 'admin' && req.user.uid !== doctorId)
      return res.status(403).json({ success: false, message: 'Forbidden' })
    const stats = await apptService.getDoctorStats(doctorId)
    res.json({ success: true, data: stats })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
