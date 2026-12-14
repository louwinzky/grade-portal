'use strict';
const { generateSecret, generate, verify: otpVerify } = require('otplib');
const { createDigest, createRandomBytes } = require('@otplib/plugin-crypto-node');
const { generateTOTP } = require('@otplib/uri');
const QRCode = require('qrcode');

const ISSUER = 'Grade Portal';

async function newSecret() {
  return generateSecret({ createRandomBytes });
}

async function tokenFor(secret) {
  return generate({ secret, createDigest });
}

async function verifyToken(secret, token) {
  if (!/^\d{6}$/.test(String(token || ''))) return false;
  try {
    const result = await otpVerify({ secret, token: String(token), createDigest, window: 1 });
    return !!result.valid;
  } catch { return false; }
}

function provisioningUri(secret, username) {
  return generateTOTP({ issuer: ISSUER, label: username, secret, digits: 6, period: 30 });
}

// A scannable image for the enrollment dialog. SVG keeps it crisp at any size and avoids a second endpoint.
// The QR encodes the same otpauth:// URI the instructor could also paste into an authenticator app.
async function provisioningQr(secret, username) {
  const svg = await QRCode.toString(provisioningUri(secret, username), { type: 'svg', margin: 1, width: 240 });
  return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
}

module.exports = { newSecret, tokenFor, verifyToken, provisioningUri, provisioningQr, ISSUER };
