const { sendMessage, sendInteractiveMenu, sendListMessage } = require('../utils/whatsapp');
const { updateSession } = require('../utils/session');
const { saveOrder }     = require('../utils/dataStore');

// ── Catalogue produits (à personnaliser) ──────────────────────────────────────
const CATALOGUE = [
  { id: 'p1', name: 'T-Shirt Premium',   price: 5000,  emoji: '👕', desc: 'Coton 100%, toutes tailles' },
  { id: 'p2', name: 'Sac à dos',         price: 15000, emoji: '🎒', desc: 'Résistant, 30L' },
  { id: 'p3', name: 'Casquette',         price: 3500,  emoji: '🧢', desc: 'Ajustable, logo brodé' },
  { id: 'p4', name: 'Chaussures sport',  price: 25000, emoji: '👟', desc: 'Légères et confortables' },
  { id: 'p5', name: 'Montre classique',  price: 20000, emoji: '⌚', desc: 'Acier inox, waterproof' },
];

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';

// ── Start ─────────────────────────────────────────────────────────────────────
async function start(phone, session) {
  await updateSession(phone, { step: 'commerce_browse' });
  await sendListMessage(phone, {
    header:  '🛒 Notre boutique',
    body:    'Voici nos produits disponibles. Sélectionnez celui qui vous intéresse.',
    footer:  'Tapez 0 pour revenir au menu',
    sections: [{
      title: 'Catalogue',
      rows: CATALOGUE.map(p => ({
        id:          `buy_${p.id}`,
        title:       `${p.emoji} ${p.name}`,
        description: `${fmt(p.price)} — ${p.desc}`,
      })),
    }],
  });
}

// ── Continue flow ─────────────────────────────────────────────────────────────
async function continueFlow(session, message, text) {
  const { phone, step, cart, context } = session;

  // ── Selected a product ─────────────────────────────────────────────────────
  if (step === 'commerce_browse' && text.startsWith('buy_')) {
    const product = CATALOGUE.find(p => `buy_${p.id}` === text);
    if (!product) return start(phone, session);
    await updateSession(phone, { step: 'commerce_quantity', context: { product } });
    return sendInteractiveMenu(phone, {
      header: `${product.emoji} ${product.name}`,
      body:   `Prix unitaire : *${fmt(product.price)}*\n\nCombien d'articles souhaitez-vous ?`,
      footer: 'Tapez 0 pour revenir',
      buttons: [
        { id: 'qty_1', title: '1 article' },
        { id: 'qty_2', title: '2 articles' },
        { id: 'qty_3', title: '3 articles +' },
      ],
    });
  }

  // ── Quantity selected ──────────────────────────────────────────────────────
  if (step === 'commerce_quantity') {
    let qty = 1;
    if (text === 'qty_2') qty = 2;
    if (text === 'qty_3') {
      await updateSession(phone, { step: 'commerce_qty_custom' });
      return sendMessage(phone, '✏️ Entrez la quantité souhaitée (nombre) :');
    }
    return addToCart(phone, session, qty);
  }

  if (step === 'commerce_qty_custom') {
    const qty = parseInt(text);
    if (isNaN(qty) || qty < 1) return sendMessage(phone, '⚠️ Veuillez entrer un nombre valide.');
    return addToCart(phone, session, qty);
  }

  // ── Cart review ────────────────────────────────────────────────────────────
  if (step === 'commerce_cart') {
    if (text === 'cart_more')    return start(phone, session);
    if (text === 'cart_confirm') return askDeliveryInfo(phone, session);
    if (text === 'cart_clear') {
      await updateSession(phone, { cart: [], step: 'main_menu' });
      return sendMessage(phone, '🗑️ Panier vidé. Tapez *0* pour revenir au menu.');
    }
  }

  // ── Delivery address ───────────────────────────────────────────────────────
  if (step === 'commerce_delivery') {
    await updateSession(phone, { step: 'commerce_payment', context: { ...session.context, address: text } });
    return sendInteractiveMenu(phone, {
      header: '💳 Mode de paiement',
      body:   'Choisissez votre mode de règlement :',
      footer: '',
      buttons: [
        { id: 'pay_mobile', title: '📱 Mobile Money' },
        { id: 'pay_cash',   title: '💵 Paiement à la livraison' },
        { id: 'pay_card',   title: '💳 Carte bancaire' },
      ],
    });
  }

  // ── Payment method ─────────────────────────────────────────────────────────
  if (step === 'commerce_payment') {
    const paymentLabels = { pay_mobile: 'Mobile Money', pay_cash: 'À la livraison', pay_card: 'Carte bancaire' };
    const payment = paymentLabels[text] || text;
    return confirmOrder(phone, session, payment);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
async function addToCart(phone, session, qty) {
  const product = session.context?.product;
  if (!product) return start(phone, session);

  const newItem = { ...product, qty, subtotal: product.price * qty };
  const cart    = [...(session.cart || []), newItem];
  const total   = cart.reduce((s, i) => s + i.subtotal, 0);

  await updateSession(phone, { cart, step: 'commerce_cart' });

  const cartText = cart.map(i => `• ${i.emoji} ${i.name} ×${i.qty} = ${fmt(i.subtotal)}`).join('\n');
  await sendInteractiveMenu(phone, {
    header: '🛒 Votre panier',
    body:   `${cartText}\n\n*Total : ${fmt(total)}*`,
    footer: 'Que souhaitez-vous faire ?',
    buttons: [
      { id: 'cart_more',    title: '➕ Ajouter un article' },
      { id: 'cart_confirm', title: '✅ Confirmer' },
      { id: 'cart_clear',   title: '🗑️ Vider le panier' },
    ],
  });
}

async function askDeliveryInfo(phone, session) {
  await updateSession(phone, { step: 'commerce_delivery' });
  await sendMessage(phone, '📍 Veuillez entrer votre adresse de livraison complète :');
}

async function confirmOrder(phone, session, payment) {
  const { cart, context, name } = session;
  const total = cart.reduce((s, i) => s + i.subtotal, 0);
  const orderId = saveOrder({
    phone,
    name,
    items: cart,
    total,
    address: context.address,
    payment,
  });

  await updateSession(phone, { step: 'main_menu', cart: [], context: {} });
  await sendMessage(phone,
    `✅ *Commande confirmée !*\n\n` +
    `🔖 Numéro : *${orderId}*\n` +
    `💰 Total : *${fmt(total)}*\n` +
    `📍 Livraison : ${context.address}\n` +
    `💳 Paiement : ${payment}\n\n` +
    `Vous serez contacté sous peu pour la confirmation.\nTapez *0* pour revenir au menu.`
  );
}

module.exports = { start, continue: continueFlow };
