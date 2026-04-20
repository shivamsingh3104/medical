// src/config/socket.js
const { Server } = require('socket.io')
const { getAuth, getFirestore } = require('./firebase') // ✅ ADD
const logger = require('../utils/logger')

const rooms = new Map() // roomId -> Set of socket IDs

const setupSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin:      process.env.CLIENT_URL || 'https://helpingbrother.com/',
      credentials: true,
      methods:     ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  })

  // ── Auth middleware ────────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
      if (!token) return next(new Error('Authentication required'))

      const decoded = await getAuth().verifyIdToken(token)

      // 🔥 NEW: Firestore से user profile लाओ
      const db = getFirestore()
      const snap = await db.collection('users').doc(decoded.uid).get()

      const profile = snap.exists ? snap.data() : {}

      // 🔥 FINAL USER OBJECT
      socket.user = {
        ...decoded,
        role: profile.role || 'patient',   // default role
        name: profile.name || decoded.name || 'User'
      }

      next()
    } catch (err) {
      logger.warn(`Socket auth failed: ${err.message}`)
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    const { uid, name, role } = socket.user
    logger.info(`[Socket] Connected: ${uid} (${role})`)

    // ── Room management ────────────────────────────────────────────────────
    socket.on('join_room', ({ roomId }) => {
      socket.join(roomId)
      if (!rooms.has(roomId)) rooms.set(roomId, new Set())
      rooms.get(roomId).add(socket.id)
      socket.to(roomId).emit('user_joined', { userId: uid, name })
    })

    socket.on('leave_room', ({ roomId }) => {
      socket.leave(roomId)
      rooms.get(roomId)?.delete(socket.id)
      socket.to(roomId).emit('user_left', { userId: uid })
    })

    // ── Chat ───────────────────────────────────────────────────────────────
    socket.on('send_message', ({ roomId, message }) => {
      socket.to(roomId).emit('receive_message', {
        ...message,
        senderId: uid,
        id:       Date.now().toString(),
      })
    })

    socket.on('typing', ({ roomId, isTyping }) => {
      socket.to(roomId).emit('typing', { isTyping, senderId: uid })
    })

    // ── Video signaling ────────────────────────────────────────────────────
    socket.on('call_initiate', ({ targetId, offer, callerId, callerName }) => {
      const targetSocket = findSocketByUserId(io, targetId)
      if (targetSocket) {
        targetSocket.emit('call_initiated', { offer, callerId, callerName })
      }
    })

    socket.on('call_answer', ({ callerId, answer }) => {
      const callerSocket = findSocketByUserId(io, callerId)
      if (callerSocket) {
        callerSocket.emit('call_answered', { answer })
      }
    })

    socket.on('call_end', ({ targetId }) => {
      const targetSocket = findSocketByUserId(io, targetId)
      if (targetSocket) targetSocket.emit('call_ended')
    })

    socket.on('ice_candidate', ({ candidate }) => {
      socket.broadcast.emit('ice_candidate', { candidate })
    })

    // ── Notifications ──────────────────────────────────────────────────────
    socket.on('send_notification', ({ targetId, notification }) => {
      const targetSocket = findSocketByUserId(io, targetId)
      if (targetSocket) targetSocket.emit('notification', notification)
    })

    // ── Disconnect ─────────────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      logger.info(`[Socket] Disconnected: ${uid} — ${reason}`)
      rooms.forEach((members, roomId) => {
        if (members.has(socket.id)) {
          members.delete(socket.id)
          socket.to(roomId).emit('user_left', { userId: uid })
        }
      })
    })
  })

  return io
}

// Helper: find first connected socket for a given Firebase UID
const findSocketByUserId = (io, uid) => {
  for (const [, socket] of io.of('/').sockets) {
    if (socket.user?.uid === uid) return socket
  }
  return null
}

module.exports = setupSocket