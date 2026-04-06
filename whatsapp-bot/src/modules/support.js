const { sendMessage, sendInteractiveMenu } = require('../utils/whatsapp');
const { updateSession }                     = require('../utils/session');
const Anthropic = require('@anthropic-ai/sdk');

const client = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

// ── FAQ statique (réponses rapides) ───────────────────────────────────────────
const FAQ = [
  { id: 'faq_hours',    q: '⏰ Horaires',          a: 'Nous sommes ouverts Lun–Ven 8h–18h et Sam 9h–14h.' },
  { id: 'faq_delivery', q: '🛵 Livraison',          a: 'Livraison disponible sous 30–45 min dans un rayon de 10 km. Frais : 1 000 FCFA.' },
  { id: 'faq_payment',  q: '💳 Modes de paiement',  a: 'Nous acceptons Mobile Money (MTN, Orange), espèces et carte bancaire.' },
  { id: 'faq_refund',   q: '↩️ Remboursement',      a: 'Toute réclamation doit être faite dans les 24h. Contactez-nous par ce canal.' },
  { id: 'faq_contact',  q: '📞 Nous contacter',     a: 'Appelez-nous au +237 6XX XXX XXX ou écrivez à contact@monbusiness.cm' },
];

// ─────────────────────────────────────────────────────────────────────────────
async function start(phone, session, text) {
  await updateSession(phone, { step: 'support_menu' });
  await sendInteractiveMenu(phone, {
    header: '💬 Support client',
    body:   'Comment puis-je vous aider ?',
    footer: '',
    buttons: [
      { id: 'sup_faq',   title: '❓ FAQ' },
      { id: 'sup_ai',    title: '🤖 Poser une question' },
      { id: 'sup_human', title: '👤 Parler à un agent' },
    ],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
async function continueFlow(session, message, text) {
  const { phone, step, context } = session;

  // ── Support menu ───────────────────────────────────────────────────────────
  if (step === 'support_menu') {
    if (text === 'sup_faq')   return sendFAQ(phone);
    if (text === 'sup_ai')    return askAI(phone, session);
    if (text === 'sup_human') return escalateToHuman(phone);
  }

  // ── FAQ item ───────────────────────────────────────────────────────────────
  if (step === 'support_faq') {
    const faq = FAQ.find(f => f.id === text);
    if (faq) {
      await sendMessage(phone, `${faq.q}\n\n${faq.a}`);
      await updateSession(phone, { step: 'main_menu' });
      return sendMessage(phone, 'Tapez *0* pour revenir au menu principal.');
    }
    return sendFAQ(phone);
  }

  // ── AI question ────────────────────────────────────────────────────────────
  if (step === 'support_ai') {
    await sendMessage(phone, '⌛ Je recherche une réponse…');
    const answer = await getAIAnswer(text, context?.history || []);
    const newHistory = [...(context?.history || []),
      { role: 'user', content: text },
      { role: 'assistant', content: answer },
    ].slice(-10); // keep last 10 turns
    await updateSession(phone, { step: 'support_ai', context: { history: newHistory } });
    await sendMessage(phone, answer);
    return sendMessage(phone, '_Posez une autre question ou tapez *0* pour revenir au menu._');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
async function sendFAQ(phone) {
  await updateSession(phone, { step: 'support_faq' });
  await sendInteractiveMenu(phone, {
    header: '❓ Questions fréquentes',
    body:   'Choisissez votre question :',
    footer: 'Tapez 0 pour revenir',
    buttons: FAQ.slice(0, 3).map(f => ({ id: f.id, title: f.q })),
  });
}

async function askAI(phone, session) {
  await updateSession(phone, { step: 'support_ai', context: { history: [] } });
  await sendMessage(phone, '🤖 Posez-moi votre question, je vais faire de mon mieux pour vous répondre :');
}

async function escalateToHuman(phone) {
  await updateSession(phone, { step: 'main_menu' });
  await sendMessage(phone,
    `👤 *Un agent va vous répondre sous peu.*\n\n` +
    `📞 Ou appelez directement : *+237 6XX XXX XXX*\n` +
    `⏰ Disponible Lun–Ven 8h–18h\n\n` +
    `Tapez *0* pour revenir au menu.`
  );
}

async function fallback(phone, text) {
  const answer = await getAIAnswer(text, []);
  await sendMessage(phone, answer);
  await sendMessage(phone, '_Tapez *0* pour voir le menu ou *support* pour l\'assistance._');
}

// ─────────────────────────────────────────────────────────────────────────────
// Claude AI answer
// ─────────────────────────────────────────────────────────────────────────────
async function getAIAnswer(question, history) {
  if (!client) {
    return '🤖 Je ne peux pas répondre automatiquement pour le moment. Tapez *support* pour parler à un agent.';
  }
  try {
    const messages = [
      ...history,
      { role: 'user', content: question },
    ];
    const res = await client.messages.create({
      model:      'claude-sonnet-4-20250514',
      max_tokens: 400,
      system:
        'Tu es l\'assistant WhatsApp d\'une entreprise locale à Douala, Cameroun. ' +
        'Réponds en français, de manière concise (max 3 phrases), chaleureuse et professionnelle. ' +
        'Si tu ne connais pas la réponse, oriente vers l\'équipe humaine.',
      messages,
    });
    return res.content[0]?.text || 'Je n\'ai pas pu générer une réponse. Veuillez contacter notre équipe.';
  } catch (err) {
    console.error('AI error:', err.message);
    return '⚠️ Erreur temporaire. Tapez *support* pour parler à un agent.';
  }
}

module.exports = { start, continue: continueFlow, fallback };
