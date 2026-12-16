'use strict';

const nodemailer = require('nodemailer');
const config = require('./config');

const LIMITS = { name: 100, email: 254, message: 5000 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value, max) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
}

/**
 * Validate a contact submission. Returns { values, errors } where errors maps
 * field name -> message written for screen reader and sighted users alike.
 */
function validate(body, reasons) {
  const values = {
    name: clean(body.name, LIMITS.name),
    email: clean(body.email, LIMITS.email),
    reason: clean(body.reason, 100),
    message: clean(body.message, LIMITS.message),
  };
  const errors = {};
  if (!values.name) errors.name = 'Enter your name.';
  if (!values.email) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(values.email)) errors.email = 'Enter an email address like name@example.com.';
  if (!reasons.includes(values.reason)) errors.reason = 'Choose what you need help with.';
  if (!values.message) errors.message = 'Tell me a little about your project.';
  else if (values.message.length < 10) errors.message = 'Add a few more details so I can help (at least 10 characters).';
  return { values, errors };
}

/** True when a bot filled the hidden honeypot field. */
function isSpam(body) {
  return Boolean(body.website);
}

let transporter;
function getTransporter() {
  if (!config.mail.host || !config.mail.to) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    });
  }
  return transporter;
}

/**
 * Email the submission to the site owner. The sender's address goes in
 * Reply-To (never CC) so the form can't be used to send mail to strangers.
 * Plain text only, so nothing the visitor typed is rendered as HTML.
 */
async function deliver(site, values) {
  const subject = `[${site.brand.shortName}] ${values.reason} from ${values.name}`.replace(/[\r\n]+/g, ' ');
  const text = [
    `Site: ${site.host}`,
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `Reason: ${values.reason}`,
    '',
    values.message,
  ].join('\n');

  const t = getTransporter();
  if (!t) {
    // No SMTP configured (local dev): log so the flow can still be tested.
    console.info('[contact] SMTP not configured; message not emailed:\n' + text);
    return { delivered: false };
  }
  await t.sendMail({ from: config.mail.from, to: config.mail.to, replyTo: values.email, subject, text });
  return { delivered: true };
}

module.exports = { validate, isSpam, deliver, LIMITS };
