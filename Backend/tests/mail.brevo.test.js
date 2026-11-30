require('./setup');
const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');

// Render free plan par SMTP band: email Brevo HTTPS API se jati hai
const mail = require('../src/services/mail.service');
const realFetch = global.fetch;

describe('email through the Brevo API (Render free plan blocks SMTP)', () => {
  afterEach(() => {
    global.fetch = realFetch;
    process.env.BREVO_API_KEY = '';
    delete process.env.MAIL_SENDER_EMAIL;
  });

  test('sends the email over HTTPS with the API key', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-test';
    process.env.MAIL_SENDER_EMAIL = 'store@example.com';
    let call;
    global.fetch = async (url, opts) => { call = { url, opts }; return { ok: true, json: async () => ({ messageId: '1' }) }; };

    const out = await mail.sendMail({ to: 'aysha@example.com', subject: 'Your code: 123456', html: '<p>123456</p>', text: '123456', type: 'login_otp' });

    assert.equal(out.sent, true);
    assert.equal(call.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(call.opts.headers['api-key'], 'xkeysib-test');
    const body = JSON.parse(call.opts.body);
    assert.deepEqual(body.to, [{ email: 'aysha@example.com' }]);
    assert.equal(body.sender.email, 'store@example.com');
    assert.equal(body.subject, 'Your code: 123456');
    assert.equal(mail.isConfigured(), true);
  });

  test('a Brevo error is reported as not sent (OTP login then shows a clear error)', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-test';
    global.fetch = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Key not found' }) });
    const out = await mail.sendMail({ to: 'aysha@example.com', subject: 'x', text: 'x' });
    assert.equal(out.sent, false);
    assert.match(out.error, /Brevo 401/);
  });

  test('without the key, nothing is sent and nothing is called', async () => {
    let called = false;
    global.fetch = async () => { called = true; };
    const out = await mail.sendMail({ to: 'aysha@example.com', subject: 'x', text: 'x' });
    assert.equal(out.sent, false);
    assert.equal(called, false);
    assert.equal(mail.isConfigured(), false);
  });
});
