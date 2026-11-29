const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middlewares/auth.middleware');
const { limits, rateLimit } = require('../middlewares/security.middleware');
const otpLimit = rateLimit({ name: 'otp', windowMs: 15 * 60_000, max: 20, message: 'Too many code attempts. Please wait 15 minutes and try again.' });
const {
  register, login, verifyLogin, me, updateMe, changePassword, forgotPassword, resetPassword, google,
} = require('../controllers/auth.controller');

router.post('/register', limits.auth, register);
router.post('/login', limits.auth, login);
router.post('/login/verify', otpLimit, verifyLogin);
router.post('/google', limits.auth, google);
router.post('/forgot-password', limits.reset, forgotPassword);
router.post('/reset-password', limits.reset, resetPassword);

router.get('/me', authMiddleware, me);
router.patch('/me', authMiddleware, updateMe);
router.post('/change-password', authMiddleware, limits.auth, changePassword);

module.exports = router;
