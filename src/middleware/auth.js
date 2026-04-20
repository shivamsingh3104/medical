// src/middleware/auth.js
const { getAuth, getFirestore } = require('../config/firebase')

/**
 * Verifies Firebase ID token and attaches decoded user to req.user
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' })
    }

    const token   = authHeader.split('Bearer ')[1]
    const decoded = await getAuth().verifyIdToken(token)
    req.user      = decoded

    // Attach Firestore profile
    const snap = await getFirestore().collection('users').doc(decoded.uid).get()
    req.profile = snap.exists ? snap.data() : null

    next()
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' })
  }
}

/**
 * Role-based access control — call after authenticate()
 */
const requireRole = (...roles) => (req, res, next) => {
  const userRole = req.profile?.role
  if (!roles.includes(userRole)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required roles: ${roles.join(', ')}`
    })
  }
  next()
}

const requireAdmin   = requireRole('admin')
const requireDoctor  = requireRole('admin', 'doctor')
const requirePatient = requireRole('admin', 'doctor', 'patient')

module.exports = { authenticate, requireRole, requireAdmin, requireDoctor, requirePatient }
