// src/routes/reviews.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')
const { body } = require('express-validator')
const validate = require('../middleware/validate')

const db = () => getFirestore()

// GET /api/reviews?doctorId=xxx
router.get('/', async (req, res) => {
  try {
    const { doctorId, limit: lim = 20 } = req.query
    if (!doctorId) return res.status(400).json({ success: false, message: 'doctorId required' })

    const snap = await db()
      .collection('reviews')
      .where('doctorId', '==', doctorId)
      .orderBy('createdAt', 'desc')
      .limit(Number(lim))
      .get()

    const reviews = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    const avg = reviews.length
      ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
      : 0

    res.json({ success: true, data: reviews, meta: { total: reviews.length, avgRating: Math.round(avg * 10) / 10 } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/reviews
router.post('/',
  authenticate,
  body('doctorId').notEmpty().withMessage('doctorId required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1–5'),
  body('comment').trim().isLength({ min: 10, max: 500 }).withMessage('Comment must be 10–500 characters'),
  validate,
  async (req, res) => {
    try {
      const { doctorId, rating, comment } = req.body
      const uid = req.user.uid

      // Prevent duplicate review
      const existing = await db()
        .collection('reviews')
        .where('doctorId', '==', doctorId)
        .where('patientId', '==', uid)
        .get()

      if (!existing.empty) {
        return res.status(409).json({ success: false, message: 'You have already reviewed this doctor' })
      }

      // Verify patient had a completed appointment with this doctor
      const apptSnap = await db()
        .collection('appointments')
        .where('doctorId', '==', doctorId)
        .where('patientId', '==', uid)
        .where('status', '==', 'completed')
        .limit(1)
        .get()

      if (apptSnap.empty) {
        return res.status(403).json({
          success: false,
          message: 'You can only review doctors after a completed appointment'
        })
      }

      const review = {
        doctorId,
        patientId:   uid,
        patientName: req.profile?.name || 'Anonymous',
        rating:      Number(rating),
        comment:     comment.trim(),
        createdAt:   new Date(),
        updatedAt:   new Date(),
      }

      const ref = await db().collection('reviews').add(review)

      // Update doctor aggregate rating atomically
      const allReviewsSnap = await db()
        .collection('reviews')
        .where('doctorId', '==', doctorId)
        .get()

      const allRatings = allReviewsSnap.docs.map(d => d.data().rating)
      const newAvg = allRatings.reduce((s, r) => s + r, 0) / allRatings.length

      await db().collection('doctors').doc(doctorId).update({
        rating:      Math.round(newAvg * 10) / 10,
        reviewCount: allRatings.length,
        updatedAt:   new Date(),
      })

      res.status(201).json({ success: true, data: { id: ref.id, ...review } })
    } catch (e) { res.status(500).json({ success: false, message: e.message }) }
  }
)

// DELETE /api/reviews/:id  (admin only)
router.delete('/:id', authenticate, async (req, res) => {
  try {
    if (req.profile?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin only' })
    }
    await db().collection('reviews').doc(req.params.id).delete()
    res.json({ success: true, message: 'Review deleted' })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

module.exports = router
