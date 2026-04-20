// src/routes/hospitals.js
const router = require('express').Router()
const { authenticate, requireAdmin } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')

const db = () => getFirestore()

router.get('/', async (req, res) => {
  try {
    const { country, limit: lim = 20 } = req.query
    let ref = db().collection('hospitals').where('active', '==', true)
    if (country) ref = ref.where('country', '==', country)
    ref = ref.orderBy('name').limit(Number(lim))
    const snap = await ref.get()
    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

router.get('/:id', async (req, res) => {
  try {
    const snap = await db().collection('hospitals').doc(req.params.id).get()
    if (!snap.exists) return res.status(404).json({ success: false, message: 'Not found' })
    res.json({ success: true, data: { id: snap.id, ...snap.data() } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const ref = await db().collection('hospitals').add({ ...req.body, active: true, createdAt: new Date() })
    const snap = await ref.get()
    res.status(201).json({ success: true, data: { id: ref.id, ...snap.data() } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await db().collection('hospitals').doc(req.params.id).update({ ...req.body, updatedAt: new Date() })
    res.json({ success: true, message: 'Updated' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await db().collection('hospitals').doc(req.params.id).delete()
    res.json({ success: true, message: 'Deleted' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
