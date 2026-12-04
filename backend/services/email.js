const nodemailer = require('nodemailer');

function createTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: process.env.SMTP_USER && process.env.SMTP_PASS
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

async function sendPasswordResetEmail(toEmail, otp, fullName = 'User') {
  const transporter = createTransport();
  const formattedTo = String(toEmail || '').trim();

  if (!formattedTo) {
    throw new Error('Recipient email is required.');
  }

  if (!transporter) {
    console.log(`[DEV EMAIL OTP] To: ${formattedTo} | Name: ${fullName} | OTP: ${otp} | Expires in 15 minutes`);
    return { delivered: false, fallback: 'console' };
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'no-reply@schoolhealth.local',
    to: formattedTo,
    subject: 'School Health Password Reset Code',
    text: `Hello ${fullName},\n\nYour password reset code is ${otp}. This code expires in 15 minutes.\n\nIf you did not request this, please ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #111827;">
        <h2>School Health Password Reset</h2>
        <p>Hello ${fullName},</p>
        <p>Your password reset code is:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 4px; margin: 16px 0;">${otp}</p>
        <p>This code expires in 15 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
      </div>
    `,
  });

  return { delivered: true };
}

module.exports = { sendPasswordResetEmail };
