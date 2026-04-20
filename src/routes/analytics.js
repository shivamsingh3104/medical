// src/routes/analytics.js
const router = require('express').Router()
const { authenticate, requireAdmin } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')

const db = () => getFirestore()

// GET /api/analytics/overview
router.get('/overview', authenticate, requireAdmin, async (req, res) => {
  try {
    const [docSnap, patSnap, hosSnap, apptSnap] = await Promise.all([
      db().collection('doctors').where('active', '==', true).get(),
      db().collection('users').where('role', '==', 'patient').get(),
      db().collection('hospitals').where('active', '==', true).get(),
      db().collection('appointments').get(),
    ])

    const appts    = apptSnap.docs.map(d => d.data())
    const revenue  = appts.filter(a => a.status === 'completed').reduce((s, a) => s + (a.fee || 0), 0)
    const pending  = appts.filter(a => a.status === 'pending').length
    const completed= appts.filter(a => a.status === 'completed').length

    res.json({
      success: true,
      data: {
        doctors:     docSnap.size,
        patients:    patSnap.size,
        hospitals:   hosSnap.size,
        appointments:apptSnap.size,
        revenue,
        pendingAppointments:   pending,
        completedAppointments: completed,
      },
    })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/analytics/revenue
router.get('/revenue', authenticate, requireAdmin, async (req, res) => {
  try {
    const snap = await db().collection('appointments').where('status', '==', 'completed').get()
    const monthly = {}

    snap.docs.forEach(d => {
      const data = d.data()
      const date = data.scheduledAt?.toDate ? data.scheduledAt.toDate() : new Date(data.scheduledAt || 0)
      const key  = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      if (!monthly[key]) monthly[key] = { month: key, revenue: 0, appointments: 0 }
      monthly[key].revenue      += data.fee || 0
      monthly[key].appointments += 1
    })

    const sorted = Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month))
    res.json({ success: true, data: sorted })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
