// src/services/emailService.js
const nodemailer = require('nodemailer')

let transporter = null

const getTransporter = () => {
  if (transporter) return transporter
  transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })
  return transporter
}

const FROM = `"${process.env.FROM_NAME || 'World Healthcare'}" <${process.env.FROM_EMAIL || 'noreply@worldhealthcare.com'}>`

const sendEmail = async ({ to, subject, html, text }) => {
  if (!process.env.SMTP_USER) {
    console.warn('[Email] SMTP not configured, skipping email:', subject)
    return
  }
  await getTransporter().sendMail({ from: FROM, to, subject, html, text })
}

// ── Templates ────────────────────────────────────────────────────────────────

const sendAppointmentConfirmation = async (appointment) => {
  const { patientName, doctorName, scheduledAt, type, fee } = appointment
  const date = scheduledAt instanceof Date ? scheduledAt : new Date(scheduledAt)
  const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })

  await sendEmail({
    to:      appointment.patientEmail,
    subject: `Appointment Confirmed — ${doctorName}`,
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px;">
        <div style="background: linear-gradient(135deg, #1a78ee, #17a8b3); border-radius: 16px; padding: 32px; text-align: center; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Appointment Confirmed ✅</h1>
        </div>
        <div style="background: white; border-radius: 16px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
          <p style="color: #475569; margin: 0 0 24px;">Hello <strong>${patientName}</strong>,</p>
          <p style="color: #475569; margin: 0 0 24px;">Your appointment has been booked successfully. Here are the details:</p>
          <table style="width: 100%; border-collapse: collapse;">
            ${[
              ['Doctor',   doctorName],
              ['Date',     dateStr],
              ['Time',     timeStr],
              ['Type',     type === 'video' ? '📹 Video Consultation' : '🏥 In-Person'],
              ['Fee',      `$${fee}`],
            ].map(([k, v]) => `
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #94a3b8; font-size: 14px;">${k}</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1e293b; font-weight: 600; text-align: right;">${v}</td>
              </tr>`).join('')}
          </table>
          <div style="background: #eff6ff; border-radius: 12px; padding: 16px; margin-top: 24px;">
            <p style="margin: 0; color: #3b82f6; font-size: 14px;">
              💡 <strong>Reminder:</strong> You can manage your appointment from your patient dashboard.
            </p>
          </div>
        </div>
        <p style="text-align: center; color: #94a3b8; font-size: 12px; margin-top: 16px;">
          World Healthcare Platform · <a href="${process.env.CLIENT_URL}" style="color: #3498f8;">Visit Platform</a>
        </p>
      </div>
    `,
  })
}

const sendWelcomeEmail = async ({ name, email, role }) => {
  await sendEmail({
    to:      email,
    subject: 'Welcome to World Healthcare Platform 🏥',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px;">
        <div style="background: linear-gradient(135deg, #1a78ee, #17a8b3); border-radius: 16px; padding: 32px; text-align: center; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Welcome aboard, ${name}! 🎉</h1>
        </div>
        <div style="background: white; border-radius: 16px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
          <p style="color: #475569;">You've successfully joined World Healthcare as a <strong>${role}</strong>.</p>
          <p style="color: #475569;">You can now access your dashboard and start using all features of our platform.</p>
          <div style="text-align: center; margin-top: 32px;">
            <a href="${process.env.CLIENT_URL}/auth" style="background: linear-gradient(135deg, #1a78ee, #17a8b3); color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 600; font-size: 16px; display: inline-block;">
              Go to Dashboard →
            </a>
          </div>
        </div>
      </div>
    `,
  })
}

const sendPasswordResetEmail = async ({ email, resetLink }) => {
  await sendEmail({
    to:      email,
    subject: 'Reset Your Password — World Healthcare',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
        <div style="background: white; border-radius: 16px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
          <h2 style="color: #1e293b;">Password Reset Request 🔐</h2>
          <p style="color: #475569;">Click the button below to reset your password. This link expires in 1 hour.</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetLink}" style="background: #ef4444; color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 600;">
              Reset Password
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  })
}

module.exports = { sendEmail, sendAppointmentConfirmation, sendWelcomeEmail, sendPasswordResetEmail }
