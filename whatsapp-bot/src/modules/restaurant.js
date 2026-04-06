const { sendMessage, sendInteractiveMenu, sendListMessage } = require('../utils/whatsapp');
const { updateSession } = require('../utils/session');
const { saveOrder }     = require('../utils/dataStore');

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';

// ── Menu (à personnaliser) ────────────────────────────────────────────────────
const MENU = {
  entrees: [
    { id: 'e1', name: 'Salade César',      price: 2500, emoji: '🥗' },
    { id: 'e2', name: 'Soupe du jour',     price: 2000, emoji: '🍲' },
    { id: 'e3', name: 'Accras de morue',   price: 3000, emoji: '🐟' },
  ],
  plats: [
    { id: 'p1', name: 'Poulet DG',         price: 6000, emoji: '🍗' },
    { id: 'p2', name: 'Ndolé complet',     price: 5500, emoji: '🫕' },
    { id: 'p3', name: 'Poisson braisé',    price: 7000, emoji: '🐠' },
    { id: 'p4', name: 'Pizza Margherita',  price: 5000, emoji: '🍕' },
    { id: 'p5', name: 'Burger maison',     price: 4500, emoji: '🍔' },
  ],
  boissons: [
    { id: 'b1', name: 'Eau minérale',      price: 500,  emoji: '💧' },
    { id: 'b2', name: 'Jus de gingembre', price: 1000, emoji: '🧃' },
    { id: 'b3', name: 'Coca-Cola',         price: 800,  emoji: '🥤' },
    { id: 'b4', name: 'Bière locale',      price: 1200, emoji: '🍺' },
  ],
  desserts: [
    { id: 'd1', name: 'Cake au chocolat', price: 2000, emoji: '🍰' },
    { id: 'd2', name: 'Glace vanille',    price: 1500, emoji: '🍨' },
  ],
};

const ALL_ITEMS = Object.values(MENU).flat();

async function start(phone, session) {
  await updateSession(phone, { step: 'restaurant_mode', cart: [] });
  await sendInteractiveMenu(phone, {
    header: '🍽️ Bienvenue au restaurant !',
    body:   'Comment souhaitez-vous procéder ?',
    footer: 'Tapez 0 pour le menu principal',
    buttons: [
      { id: 'rest_delivery',  title: '🛵 Livraison à domicile' },
      { id: 'rest_takeaway',  title: '🥡 À emporter' },
      { id: 'rest_dine',      title: '🪑 Sur place' },
    ],
  });
}

async function continueFlow(session, message, text) {
  const { phone, step, cart, context } = session;

  // ── Mode selection ─────────────────────────────────────────────────────────
  if (step === 'restaurant_mode') {
    const modeLabels = {
      rest_delivery: '🛵 Livraison',
      rest_takeaway: '🥡 À emporter',
      rest_dine:     '🪑 Sur place',
    };
    const mode = modeLabels[text] || '🪑 Sur place';
    await updateSession(phone, { step: 'restaurant_category', context: { mode } });
    return sendCategoryMenu(phone);
  }

  // ── Category ───────────────────────────────────────────────────────────────
  if (step === 'restaurant_category') {
    await updateSession(phone, { step: 'restaurant_items', context: { ...context, category: text } });
    return sendItemsMenu(phone, text);
  }

  // ── Item selected ──────────────────────────────────────────────────────────
  if (step === 'restaurant_items') {
    const item = ALL_ITEMS.find(i => i.id === text);
    if (!item) return sendCategoryMenu(phone);
    const newCart = [...cart, item];
    await updateSession(phone, { cart: newCart, step: 'restaurant_continue' });
    return sendCartMenu(phone, newCart);
  }

  // ── Continue or checkout ───────────────────────────────────────────────────
  if (step === 'restaurant_continue') {
    if (text === 'rest_more')     return sendCategoryMenu(phone);
    if (text === 'rest_checkout') return startCheckout(phone, session);
    if (text === 'rest_clear') {
      await updateSession(phone, { cart: [], step: 'restaurant_category' });
      return sendCategoryMenu(phone);
    }
  }

  // ── Delivery address ───────────────────────────────────────────────────────
  if (step === 'restaurant_address') {
    await updateSession(phone, { step: 'restaurant_confirm', context: { ...context, address: text } });
    return confirmRestaurantOrder(phone, session, text);
  }
}

async function sendCategoryMenu(phone) {
  await updateSession(phone, { step: 'restaurant_category' });
  await sendInteractiveMenu(phone, {
    header: '📋 Catégories',
    body:   'Choisissez une catégorie :',
    footer: '',
    buttons: [
      { id: 'entrees',  title: '🥗 Entrées' },
      { id: 'plats',    title: '🍽️ Plats' },
      { id: 'boissons', title: '🥤 Boissons' },
    ],
  });
}

async function sendItemsMenu(phone, category) {
  const items = MENU[category] || MENU.plats;
  await updateSession(phone, { step: 'restaurant_items' });
  await sendListMessage(phone, {
    header:  '📋 Menu',
    body:    'Sélectionnez votre choix :',
    footer:  'Tapez 0 pour revenir',
    sections: [{
      title: category.charAt(0).toUpperCase() + category.slice(1),
      rows:  items.map(i => ({ id: i.id, title: `${i.emoji} ${i.name}`, description: fmt(i.price) })),
    }],
  });
}

async function sendCartMenu(phone, cart) {
  const total    = cart.reduce((s, i) => s + i.price, 0);
  const cartText = cart.map(i => `• ${i.emoji} ${i.name} — ${fmt(i.price)}`).join('\n');
  await sendInteractiveMenu(phone, {
    header: '🛒 Votre commande',
    body:   `${cartText}\n\n*Total : ${fmt(total)}*`,
    footer: '',
    buttons: [
      { id: 'rest_more',     title: '➕ Ajouter' },
      { id: 'rest_checkout', title: '✅ Commander' },
      { id: 'rest_clear',    title: '🗑️ Vider' },
    ],
  });
}

async function startCheckout(phone, session) {
  if (session.context?.mode === '🛵 Livraison') {
    await updateSession(phone, { step: 'restaurant_address' });
    return sendMessage(phone, '📍 Entrez votre adresse de livraison :');
  }
  return confirmRestaurantOrder(phone, session, null);
}

async function confirmRestaurantOrder(phone, session, address) {
  const { cart, context, name } = session;
  const total = cart.reduce((s, i) => s + i.price, 0);
  const orderId = saveOrder({
    phone, name, type: 'restaurant',
    items: cart.map(i => i.name),
    total,
    mode: context.mode,
    address: address || 'Sur place / À emporter',
  });

  await updateSession(phone, { step: 'main_menu', cart: [], context: {} });
  const eta = context.mode === '🛵 Livraison' ? '30–45 min' : '15–20 min';
  await sendMessage(phone,
    `✅ *Commande enregistrée !*\n\n` +
    `🔖 N° : *${orderId}*\n` +
    `🍽️ Mode : ${context.mode}\n` +
    `⏱️ Délai estimé : ${eta}\n` +
    `💰 Total : *${fmt(total)}*\n\n` +
    `Merci pour votre commande ! Tapez *0* pour revenir.`
  );
}

module.exports = { start, continue: continueFlow };
