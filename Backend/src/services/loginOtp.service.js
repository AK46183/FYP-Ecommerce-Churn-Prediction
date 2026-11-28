// Customer login par email wala 6 digit code (OTP).
const crypto = require('crypto');
const LoginOtp = require('../models/mongo/loginOtp.model');
const ApiError = require('../utils/ApiError');
const { sendMail, layout, escapeHtml, isConfigured } = require('./mail.service');

const OTP_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 30;

const hashCode = (userId, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${userId}:${code}`).digest('hex');

const newCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

const sendLoginOtp = (user, code) =>
  sendMail({
    to: user.email,
    type: 'login_otp',
    subject: `Your MINAYSH sign-in code: ${code}`,
    text: `Hi ${user.name}, your MINAYSH sign-in code is ${code}. It expires in ${OTP_MINUTES} minutes. If this was not you, ignore this email.`,
    html: layout('Your sign-in code', `
      <p>Hi ${escapeHtml(user.name.split(' ')[0])}, use this code to finish signing in:</p>
      <p style="margin:22px 0;font-size:32px;letter-spacing:8px;font-weight:bold;color:#2b2326">${code}</p>
      <p style="font-size:13px;color:#5a4a50">This code expires in ${OTP_MINUTES} minutes. If this was not you, you can ignore this email.</p>`),
  });

// Password sahi hone ke baad: naya code banao aur email karo
const issueLoginOtp = async (user) => {
  const userId = String(user.id);
  const existing = await LoginOtp.findOne({ userId });
  if (existing) {
    const wait = RESEND_SECONDS - Math.floor((Date.now() - existing.sentAt.getTime()) / 1000);
    if (wait > 0) throw new ApiError(429, `Please wait ${wait} seconds before asking for a new code.`);
  }

  const code = newCode();
  await LoginOtp.findOneAndUpdate(
    { userId },
    {
      userId,
      codeHash: hashCode(userId, code),
      attempts: 0,
      sentAt: new Date(),
      expiresAt: new Date(Date.now() + OTP_MINUTES * 60 * 1000),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const result = await sendLoginOtp(user, code);
  // Local par SMTP na ho to code backend terminal mein print hota hai. Live server par email zaroori hai.
  if (!result.sent && (isConfigured() || process.env.NODE_ENV === 'production')) {
    throw new ApiError(503, 'We could not send the sign-in code right now. Please try again in a minute.');
  }
};

// Code check karo. Sahi ho to code khatam (sirf ek dafa chalta hai)
const checkLoginOtp = async (user, code) => {
  const userId = String(user.id);
  const clean = String(code || '').trim();
  const record = await LoginOtp.findOne({ userId });

  if (!record || record.expiresAt < new Date()) {
    throw new ApiError(400, 'This code has expired. Please sign in again to get a new one.');
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await record.deleteOne();
    throw new ApiError(429, 'Too many wrong codes. Please sign in again to get a new one.');
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const given = Buffer.from(hashCode(userId, clean), 'hex');
  const ok = /^\d{6}$/.test(clean) && expected.length === given.length && crypto.timingSafeEqual(expected, given);

  if (!ok) {
    record.attempts += 1;
    await record.save();
    const left = MAX_ATTEMPTS - record.attempts;
    throw new ApiError(400, left > 0 ? `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Wrong code. Please sign in again to get a new one.');
  }

  await record.deleteOne();
};

module.exports = { issueLoginOtp, checkLoginOtp };
