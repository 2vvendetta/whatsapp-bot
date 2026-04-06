const axios = require('axios');

const BASE_URL = `https://graph.facebook.com/v18.0/${process.env.PHONE_NUMBER_ID}/messages`;
const HEADERS  = {
  Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
  'Content-Type': 'application/json',
};

// ── Simple text message ───────────────────────────────────────────────────────
async function sendMessage(to, text) {
  return post({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } });
}

// ── Interactive button menu (up to 3 buttons per Meta limits) ─────────────────
// If more than 3 buttons are provided, we automatically use a list instead.
async function sendInteractiveMenu(to, { header, body, footer, buttons }) {
  if (buttons.length <= 3) {
    return post({
      messaging_product: 'whatsapp',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        header: { type: 'text', text: header },
        body:   { text: body },
        footer: { text: footer },
        action: {
          buttons: buttons.map(b => ({
            type:  'reply',
            reply: { id: b.id, title: b.title.substring(0, 20) },
          })),
        },
      },
    });
  }

  // > 3 buttons → use list message
  return post({
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: { type: 'text', text: header },
      body:   { text: body },
      footer: { text: footer },
      action: {
        button: '📋 Voir les options',
        sections: [{
          title: 'Choisissez',
          rows: buttons.map(b => ({
            id:          b.id,
            title:       b.title.substring(0, 24),
            description: b.desc || '',
          })),
        }],
      },
    },
  });
}

// ── List message ──────────────────────────────────────────────────────────────
async function sendListMessage(to, { header, body, footer, sections }) {
  return post({
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: { type: 'text', text: header },
      body:   { text: body },
      footer: { text: footer },
      action: { button: '📋 Voir', sections },
    },
  });
}

// ── Template message (for notifications) ─────────────────────────────────────
async function sendTemplate(to, templateName, langCode, components = []) {
  return post({
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name:     templateName,
      language: { code: langCode },
      components,
    },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
async function post(payload) {
  try {
    const res = await axios.post(BASE_URL, payload, { headers: HEADERS });
    return res.data;
  } catch (err) {
    console.error('WhatsApp API error:', err.response?.data || err.message);
    throw err;
  }
}

module.exports = { sendMessage, sendInteractiveMenu, sendListMessage, sendTemplate };
