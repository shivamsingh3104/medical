// src/utils/validateEnv.js

/**
 * Validates required environment variables at startup.
 * Firebase vars removed (handled via serviceAccountKey.json)
 */

const REQUIRED_VARS = [
  { key: 'JWT_SECRET', hint: 'Random string ≥32 chars for token signing' },
]

const OPTIONAL_VARS = [
  { key: 'FIREBASE_PROJECT_ID',   hint: 'Not needed if using JSON file' },
  { key: 'FIREBASE_CLIENT_EMAIL', hint: 'Not needed if using JSON file' },
  { key: 'FIREBASE_PRIVATE_KEY',  hint: 'Not needed if using JSON file' },

  { key: 'SMTP_USER',            hint: 'Gmail/SMTP user for email notifications' },
  { key: 'SMTP_PASS',            hint: 'Gmail app password or SMTP password' },
  { key: 'STRIPE_SECRET_KEY',    hint: 'Stripe secret key for payment processing' },
  { key: 'STRIPE_WEBHOOK_SECRET',hint: 'Stripe webhook endpoint signing secret' },
  { key: 'CLIENT_URL',           hint: 'Frontend URL for CORS (default: localhost)' },
]

const validateEnv = () => {
  const missing  = []
  const warnings = []

  for (const { key, hint } of REQUIRED_VARS) {
    if (!process.env[key]) missing.push({ key, hint })
  }

  for (const { key, hint } of OPTIONAL_VARS) {
    if (!process.env[key]) warnings.push({ key, hint })
  }

  if (warnings.length > 0 && process.env.NODE_ENV !== 'test') {
    console.warn('\n⚠️ Optional environment variables not set:')
    warnings.forEach(({ key, hint }) => {
      console.warn(`   ${key.padEnd(28)} — ${hint}`)
    })
    console.warn('')
  }

  if (missing.length > 0) {
    console.error('\n❌ Missing required environment variables:')
    missing.forEach(({ key, hint }) => {
      console.error(`   ${key.padEnd(28)} — ${hint}`)
    })

    if (process.env.NODE_ENV === 'production') {
      process.exit(1)
    } else {
      console.warn('\n⚠️ Running in development mode\n')
    }
  } else {
    console.info('✅ Environment variables validated')
  }
}

module.exports = validateEnv