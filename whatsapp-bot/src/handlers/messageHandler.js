const { sendMessage, sendInteractiveMenu } = require('../utils/whatsapp');
const { getOrCreateSession, updateSession }  = require('../utils/session');
const { detectIntent }                       = require('../utils/intentDetector');
const commerceModule   = require('../modules/commerce');
const restaurantModule = require('../modules/restaurant');
const servicesModule   = require('../modules/services');
const supportModule    = require('../modules/support');

/**
 * Main entry point: routes every incoming WhatsApp message to the right module.
 */
async function handleMessage(message, contact) {
  const phone = message.from;
  const name  = contact?.profile?.name || 'Client';
  const text  = extractText(message);

  console.log(`📩 [${phone}] ${name}: ${text}`);

  const session = await getOrCreateSession(phone, name);

  // ── Reset keyword ──────────────────────────────────────────────────────────
  if (/^(menu|accueil|retour|stop|restart|0)$/i.test(text.trim())) {
    await updateSession(phone, { step: 'main_menu', cart: [], context: {} });
    return sendMainMenu(phone, name);
  }

  // ── Ongoing conversation flow ──────────────────────────────────────────────
  if (session.step && session.step !== 'main_menu') {
    return continueFlow(session, message, text);
  }

  // ── Intent detection from free text ───────────────────────────────────────
  const intent = detectIntent(text);
  if (intent) return routeIntent(intent, phone, session, text);

  // ── Default: show main menu ────────────────────────────────────────────────
  return sendMainMenu(phone, name);
}

// ─────────────────────────────────────────────────────────────────────────────
// Main menu
// ─────────────────────────────────────────────────────────────────────────────
async function sendMainMenu(phone, name) {
  await sendInteractiveMenu(phone, {
    header: `👋 Bonjour ${name} !`,
    body:   'Comment puis-je vous aider aujourd\'hui ?',
    footer: 'Tapez *0* à tout moment pour revenir ici.',
    buttons: [
      { id: 'shop',       title: '🛒 Commander' },
      { id: 'restaurant', title: '🍽️ Restauration' },
      { id: 'rdv',        title: '📅 Rendez-vous' },
      { id: 'info',       title: 'ℹ️ Informations' },
      { id: 'support',    title: '💬 Support' },
    ],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Route by intent (button reply or free-text match)
// ─────────────────────────────────────────────────────────────────────────────
async function routeIntent(intent, phone, session, text) {
  switch (intent) {
    case 'shop':        return commerceModule.start(phone, session);
    case 'restaurant':  return restaurantModule.start(phone, session);
    case 'rdv':         return servicesModule.startAppointment(phone, session);
    case 'info':        return servicesModule.sendInfo(phone);
    case 'support':     return supportModule.start(phone, session, text);
    default:            return supportModule.fallback(phone, text);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Continue an existing flow
// ─────────────────────────────────────────────────────────────────────────────
async function continueFlow(session, message, text) {
  const { step, phone } = session;

  if (step.startsWith('commerce_'))   return commerceModule.continue(session, message, text);
  if (step.startsWith('restaurant_')) return restaurantModule.continue(session, message, text);
  if (step.startsWith('rdv_'))        return servicesModule.continue(session, message, text);
  if (step.startsWith('support_'))    return supportModule.continue(session, message, text);

  // Unknown step → reset
  await updateSession(session.phone, { step: 'main_menu' });
  return sendMainMenu(session.phone, session.name);
}

// ─────────────────────────────────────────────────────────────────────────────
// Extract plain text from any message type
// ─────────────────────────────────────────────────────────────────────────────
function extractText(message) {
  if (message.type === 'text')              return message.text?.body || '';
  if (message.type === 'interactive') {
    const ir = message.interactive;
    if (ir.type === 'button_reply') return ir.button_reply?.id || '';
    if (ir.type === 'list_reply')   return ir.list_reply?.id   || '';
  }
  return '';
}

module.exports = { handleMessage };
