const { randomBytes, pbkdf2, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const derive = promisify(pbkdf2);
const ITERATIONS = 220000;

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, ITERATIONS, 64, 'sha512');
  return `${ITERATIONS}:${salt}:${hash.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [iterations, salt, hash] = String(storedHash).split(':');
  const rounds = Number(iterations);
  if (!Number.isInteger(rounds) || rounds < 120000 || rounds > 1000000 ||
      !/^[a-f0-9]{32}$/i.test(salt || '') || !/^[a-f0-9]{128}$/i.test(hash || '')) return false;
  return timingSafeEqual(Buffer.from(hash, 'hex'), await derive(password, salt, rounds, 64, 'sha512'));
}

module.exports = { hashPassword, verifyPassword };
