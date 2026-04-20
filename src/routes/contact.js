const express = require("express");
const router = express.Router();

const { getFirestore } = require("../config/firebase");
const { sendEmail } = require("../utils/mailer");

router.post("/", async (req, res) => {
  try {
    const data = req.body;
    const db = getFirestore();

    // 🔥 save message
    const docRef = await db.collection("messages").add({
      ...data,
      createdAt: new Date(),
      status: "new",
    });

    // 🔥 save notification for admin
    await db.collection("notifications").add({
      type: "message",
      title: "New Contact Message",
      text: `${data.firstName} sent a message`,
      read: false,
      createdAt: new Date(),
    });

    // 📧 email to admin
    await sendEmail({
      to: process.env.ADMIN_EMAIL,
      subject: "New Contact Message",
      html: `
        <h3>New Message</h3>
        <p><b>Name:</b> ${data.firstName} ${data.lastName}</p>
        <p><b>Email:</b> ${data.email}</p>
        <p><b>Message:</b> ${data.message}</p>
      `,
    });

    // 📧 email to user
    await sendEmail({
      to: data.email,
      subject: "We received your message",
      html: `
        <h3>Thank you ${data.firstName}</h3>
        <p>We received your message and will reply soon.</p>
      `,
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }
});

module.exports = router;