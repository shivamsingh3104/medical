// src/services/appointmentService.js
const { getFirestore } = require('../config/firebase')

const db = () => getFirestore()

// ── Get booked slots for a doctor on a given date ────────────────────────────
const getBookedSlots = async (doctorId, dateString) => {
  const dayStart = new Date(`${dateString}T00:00:00.000Z`)
  const dayEnd   = new Date(`${dateString}T23:59:59.999Z`)

  const snap = await db()
    .collection('appointments')
    .where('doctorId',    '==', doctorId)
    .where('status',      'in', ['pending', 'confirmed'])
    .where('scheduledAt', '>=', dayStart)
    .where('scheduledAt', '<=', dayEnd)
    .get()

  return snap.docs.map(d => {
    const ts = d.data().scheduledAt
    const dt = ts?.toDate ? ts.toDate() : new Date(ts)
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
  })
}

// ── All possible slots in a working day ─────────────────────────────────────
const ALL_SLOTS = [
  '09:00','09:30','10:00','10:30','11:00','11:30',
  '14:00','14:30','15:00','15:30','16:00','16:30',
]

// ── Return available slots (all - booked) ───────────────────────────────────
const getAvailableSlots = async (doctorId, dateString) => {
  const booked = await getBookedSlots(doctorId, dateString)
  return ALL_SLOTS.filter(slot => !booked.includes(slot))
}

// ── Check if a specific slot is still free ──────────────────────────────────
const isSlotAvailable = async (doctorId, scheduledAt) => {
  const dt = scheduledAt instanceof Date ? scheduledAt : new Date(scheduledAt)
  // Check ±14 min window around the requested time
  const windowStart = new Date(dt.getTime() - 14 * 60 * 1000)
  const windowEnd   = new Date(dt.getTime() + 14 * 60 * 1000)

  const snap = await db()
    .collection('appointments')
    .where('doctorId',    '==', doctorId)
    .where('status',      'in', ['pending', 'confirmed'])
    .where('scheduledAt', '>=', windowStart)
    .where('scheduledAt', '<=', windowEnd)
    .get()

  return snap.empty
}

// ── Create appointment with slot conflict check ──────────────────────────────
const createAppointment = async (data) => {
  const { doctorId, scheduledAt } = data

  const available = await isSlotAvailable(doctorId, scheduledAt)
  if (!available) {
    throw new Error('This time slot is no longer available. Please choose another.')
  }

  const ref = await db().collection('appointments').add({
    ...data,
    status:    'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  const snap = await ref.get()
  return { id: ref.id, ...snap.data() }
}

// ── Get appointment statistics for a doctor ──────────────────────────────────
const getDoctorStats = async (doctorId) => {
  const snap = await db()
    .collection('appointments')
    .where('doctorId', '==', doctorId)
    .get()

  const appts     = snap.docs.map(d => d.data())
  const revenue   = appts.filter(a => a.status === 'completed').reduce((s, a) => s + (a.fee || 0), 0)
  const patients  = new Set(appts.map(a => a.patientId)).size

  return {
    total:       appts.length,
    pending:     appts.filter(a => a.status === 'pending').length,
    confirmed:   appts.filter(a => a.status === 'confirmed').length,
    completed:   appts.filter(a => a.status === 'completed').length,
    cancelled:   appts.filter(a => a.status === 'cancelled').length,
    revenue,
    uniquePatients: patients,
  }
}

module.exports = { getAvailableSlots, isSlotAvailable, createAppointment, getDoctorStats }
