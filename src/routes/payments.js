// src/routes/payments.js
const router = require('express').Router()
const { authenticate } = require('../middleware/auth')
const { getFirestore } = require('../config/firebase')

const db = () => getFirestore()

// Conditionally initialise Stripe
let stripe = null
if (process.env.STRIPE_SECRET_KEY) {
  stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
}

// POST /api/payments/intent  — create a PaymentIntent
router.post('/intent', authenticate, async (req, res) => {
  if (!stripe) return res.status(503).json({ success: false, message: 'Payment service not configured' })
  try {
    const { appointmentId, amount, currency = 'usd' } = req.body
    if (!amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid amount' })

    const intent = await stripe.paymentIntents.create({
      amount:   Math.round(amount * 100), // cents
      currency,
      metadata: { appointmentId, userId: req.user.uid },
      automatic_payment_methods: { enabled: true },
    })

    res.json({ success: true, data: { clientSecret: intent.client_secret, intentId: intent.id } })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/payments/:intentId/confirm
router.post('/:intentId/confirm', authenticate, async (req, res) => {
  if (!stripe) return res.status(503).json({ success: false, message: 'Payment service not configured' })
  try {
    const intent = await stripe.paymentIntents.retrieve(req.params.intentId)
    if (intent.status === 'succeeded') {
      const { appointmentId } = intent.metadata
      if (appointmentId) {
        await db().collection('appointments').doc(appointmentId).update({
          paymentStatus: 'paid',
          paymentIntentId: intent.id,
          updatedAt: new Date(),
        })
      }
      res.json({ success: true, message: 'Payment confirmed' })
    } else {
      res.status(400).json({ success: false, message: `Payment not completed: ${intent.status}` })
    }
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// GET /api/payments/history
router.get('/history', authenticate, async (req, res) => {
  try {
    const snap = await db().collection('appointments')
      .where('patientId', '==', req.user.uid)
      .where('paymentStatus', '==', 'paid')
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
    res.json({ success: true, data: snap.docs.map(d => ({ id: d.id, ...d.data() })) })
  } catch (e) { res.status(500).json({ success: false, message: e.message }) }
})

// POST /api/payments/webhook  — Stripe webhook
router.post('/webhook', require('express').raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(400).json({ success: false, message: 'Webhook not configured' })
  }
  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET)
  } catch (e) {
    return res.status(400).send(`Webhook Error: ${e.message}`)
  }

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object
    const { appointmentId } = intent.metadata || {}
    if (appointmentId) {
      await db().collection('appointments').doc(appointmentId).update({
        paymentStatus: 'paid', updatedAt: new Date(),
      }).catch(console.error)
    }
  }

  res.json({ received: true })
})

module.exports = router
