'use strict';

// Usernames are derived from the person's name, not typed by the operator.
// Full names are normally "Last name, First name"; "First name Last name" is also accepted,
// with the final word treated as the last name.
const USERNAME_RE = /^[a-z0-9._-]{2,64}$/;

function clean(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function splitFullName(fullName) {
  const name = clean(fullName);
  if (!name) return { firstName: '', lastName: '' };
  const comma = name.indexOf(',');
  if (comma >= 0) {
    return { lastName: name.slice(0, comma).trim(), firstName: name.slice(comma + 1).trim() };
  }
  const parts = name.split(' ');
  if (parts.length === 1) return { firstName: '', lastName: parts[0] };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

// Name parts become lowercase letters and digits only: "Dela Cruz" -> "delacruz", "O'Connor" -> "oconnor".
function namePart(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

// Student IDs may carry prefix letters and separators; the username suffix is their last 6 digits:
// "C-2024-03404" -> "403404". An ID with fewer digits uses all of them.
function idSuffix(value) {
  const digits = String(value || '').replace(/\D+/g, '');
  return digits.slice(-6);
}

function join(parts) {
  return parts.filter(Boolean).join('.');
}

function usernameFromFullName(fullName) {
  const { firstName, lastName } = splitFullName(fullName);
  return join([namePart(lastName), namePart(firstName)]);
}

function studentUsername(fullName, studentNo) {
  const { firstName, lastName } = splitFullName(fullName);
  return join([namePart(lastName), idSuffix(studentNo) || namePart(firstName)]);
}

function isValidUsername(username) {
  return USERNAME_RE.test(String(username || ''));
}

// Import safety: two names are the same person when only case, accents or spacing differ.
// A different name on an existing Student ID is treated as a possible mistake, not a silent rename.
function sameName(a, b) {
  const norm = s => String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return norm(a) === norm(b);
}

module.exports = { USERNAME_RE, splitFullName, usernameFromFullName, studentUsername, isValidUsername, idSuffix, sameName };
