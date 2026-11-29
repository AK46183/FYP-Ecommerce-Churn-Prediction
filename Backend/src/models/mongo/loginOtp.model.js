const mongoose = require('mongoose');

// Login ka 6 digit code. Asli code kabhi save nahi hota, sirf uska hash.
// expiresAt par MongoDB purane codes khud delete kar deta hai (TTL).
const loginOtpSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { versionKey: false });

module.exports = mongoose.model('LoginOtp', loginOtpSchema);
