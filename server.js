require('dotenv').config();

// Core
const express     = require('express');
const http        = require('http');
const cors        = require('cors');
const helmet      = require('helmet');
const morgan      = require('morgan');
const compression = require('compression');
const rateLimit   = require('express-rate-limit');

// Custom modules
const { initFirebaseAdmin } = require('./src/config/firebase');
const logger      = require('./src/utils/logger');
const validateEnv = require('./src/utils/validateEnv');
const setupSocket = require('./src/config/socket');

// Validate env
validateEnv();

// Routes
const authRoutes          = require('./src/routes/auth');
const usersRoutes         = require('./src/routes/users');
const doctorsRoutes       = require('./src/routes/doctors');
const hospitalsRoutes     = require('./src/routes/hospitals');
const appointmentsRoutes  = require('./src/routes/appointments');
const cmsRoutes           = require('./src/routes/cms');
const analyticsRoutes     = require('./src/routes/analytics');
const paymentsRoutes      = require('./src/routes/payments');
const notificationsRoutes = require('./src/routes/notifications');
const uploadsRoutes       = require('./src/routes/uploads');
const reviewsRoutes       = require('./src/routes/reviews');
const chatRoutes          = require('./src/routes/chat');

// App init
const app    = express();
const server = http.createServer(app);

// Firebase + Socket
initFirebaseAdmin();
setupSocket(server);

// ─────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(compression());

app.use(morgan('combined', {
  stream: { write: (msg) => logger.info(msg.trim()) }
}));

app.use(cors({
  origin: process.env.CLIENT_URL || 'https://helpingbrother.com/',
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiter
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max:      Number(process.env.RATE_LIMIT_MAX) || 100,
  message:  { success: false, message: 'Too many requests, try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', limiter);

// ─────────────────────────────────────────
// Routes
// ─────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/users',         usersRoutes);
app.use('/api/doctors',       doctorsRoutes);
app.use('/api/hospitals',     hospitalsRoutes);
app.use('/api/appointments',  appointmentsRoutes);
app.use('/api/cms',           cmsRoutes);
app.use('/api/analytics',     analyticsRoutes);
app.use('/api/payments',      paymentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/uploads',       uploadsRoutes);
app.use('/api/reviews',       reviewsRoutes);
app.use('/api/chat',          chatRoutes);

// ─────────────────────────────────────────
// Health Check
// ─────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV,
  });
});

// ─────────────────────────────────────────
// 404 Handler
// ─────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// ─────────────────────────────────────────
// Global Error Handler
// ─────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error(`Error: ${err.message}`, { stack: err.stack });

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message,
  });
});

// ─────────────────────────────────────────
// Start Server (FIXED)
// ─────────────────────────────────────────
const PORT = Number(process.env.PORT) || 5001;

// 👉 DEBUG (IMPORTANT)
console.log("🔥 ENV PORT:", process.env.PORT);
console.log("🚀 FINAL PORT:", PORT);

// 👉 Prevent multiple server start
if (!global._serverStarted) {
  server.listen(PORT, () => {
    logger.info(`🚀 Server running on http://helpingbrother.com/${PORT} [${process.env.NODE_ENV}]`);
  });
  global._serverStarted = true;
} else {
  console.log("⚠️ Server already running");
}

// Export
module.exports = { app, server };