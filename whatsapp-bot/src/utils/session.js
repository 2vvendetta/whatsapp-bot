/**
 * Simple in-memory session store.
 * For production: replace with Redis (ioredis) or MongoDB.
 *
 * Session schema:
 * {
 *   phone:   string,
 *   name:    string,
 *   step:    string,       // current conversation step
 *   cart:    Array,        // items in cart
 *   context: Object,       // module-specific data (rdv date, order id, …)
 *   updatedAt: timestamp,
 * }
 */

const sessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

async function getOrCreateSession(phone, name) {
  let session = sessions.get(phone);
  if (!session || Date.now() - session.updatedAt > SESSION_TTL_MS) {
    session = { phone, name, step: 'main_menu', cart: [], context: {}, updatedAt: Date.now() };
    sessions.set(phone, session);
  }
  return session;
}

async function updateSession(phone, patch) {
  const session = sessions.get(phone) || { phone, step: 'main_menu', cart: [], context: {} };
  Object.assign(session, patch, { updatedAt: Date.now() });
  sessions.set(phone, session);
  return session;
}

async function getSession(phone) {
  return sessions.get(phone) || null;
}

module.exports = { getOrCreateSession, updateSession, getSession };
