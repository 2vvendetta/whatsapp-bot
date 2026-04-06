const { sendMessage, sendInteractiveMenu } = require('../utils/whatsapp');
const { updateSession }                     = require('../utils/session');
const { saveAppointment }                   = require('../utils/dataStore');

// ── Business info (à personnaliser) ──────────────────────────────────────────
const BUSINESS_INFO = `
🏢 *Informations*

📍 *Adresse* : Rue de la Joie, Akwa, Douala
⏰ *Horaires* : Lun–Ven 8h–18h | Sam 9h–14h
📞 *Téléphone* : +237 6XX XXX XXX
📧 *Email* : contact@monbusiness.cm
🌐 *Site web* : www.monbusiness.cm

💳 *Modes de paiement* : Mobile Money, Espèces, Carte
🚗 *Parking* : Disponible sur place
`.trim();

// ── Services disponibles (à personnaliser) ────────────────────────────────────
const SERVICES = [
  { id: 'svc_consult',  name: 'Consultation', duration: '30 min', emoji: '👨‍💼' },
  { id: 'svc_coiffure', name: 'Coiffure',     duration: '1h',     emoji: '💇' },
  { id: 'svc_massage',  name: 'Massage',       duration: '45 min', emoji: '💆' },
  { id: 'svc_nails',    name: 'Manucure',      duration: '45 min', emoji: '💅' },
];

// ── Available slots (à connecter à un vrai calendrier) ────────────────────────
const SLOTS = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

// ─────────────────────────────────────────────────────────────────────────────
async function startAppointment(phone, session) {
  await updateSession(phone, { step: 'rdv_service' });
  await sendInteractiveMenu(phone, {
    header: '📅 Prise de rendez-vous',
    body:   'Quel service souhaitez-vous réserver ?',
    footer: 'Tapez 0 pour revenir',
    buttons: SERVICES.slice(0, 3).map(s => ({ id: s.id, title: `${s.emoji} ${s.name}` })),
  });
}

async function sendInfo(phone) {
  await sendMessage(phone, BUSINESS_INFO);
}

// ─────────────────────────────────────────────────────────────────────────────
async function continueFlow(session, message, text) {
  const { phone, step, context } = session;

  // ── Service chosen ─────────────────────────────────────────────────────────
  if (step === 'rdv_service') {
    const service = SERVICES.find(s => s.id === text);
    if (!service) return startAppointment(phone, session);
    await updateSession(phone, { step: 'rdv_date', context: { service } });
    return sendMessage(phone,
      `✅ Service : *${service.emoji} ${service.name}* (${service.duration})\n\n` +
      `📅 Entrez la date souhaitée :\n_Format : JJ/MM/AAAA (ex: 15/06/2025)_`
    );
  }

  // ── Date entered ───────────────────────────────────────────────────────────
  if (step === 'rdv_date') {
    const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!dateRegex.test(text.trim())) {
      return sendMessage(phone, '⚠️ Format invalide. Utilisez JJ/MM/AAAA (ex : 15/06/2025)');
    }
    await updateSession(phone, { step: 'rdv_slot', context: { ...context, date: text.trim() } });
    const slotsText = SLOTS.map((s, i) => `*${i + 1}.* ${s}`).join('\n');
    return sendMessage(phone,
      `📅 Date choisie : *${text.trim()}*\n\n⏰ Créneaux disponibles :\n${slotsText}\n\nRépondez avec le numéro du créneau.`
    );
  }

  // ── Slot chosen ────────────────────────────────────────────────────────────
  if (step === 'rdv_slot') {
    const idx  = parseInt(text) - 1;
    const slot = SLOTS[idx];
    if (!slot) return sendMessage(phone, `⚠️ Choisissez un numéro entre 1 et ${SLOTS.length}`);
    await updateSession(phone, { step: 'rdv_name', context: { ...context, slot } });
    return sendMessage(phone, `👤 Votre nom complet pour confirmer le rendez-vous :`);
  }

  // ── Name entered ───────────────────────────────────────────────────────────
  if (step === 'rdv_name') {
    const rdvId = saveAppointment({
      phone,
      clientName: text,
      service:    context.service?.name,
      date:       context.date,
      slot:       context.slot,
    });
    await updateSession(phone, { step: 'main_menu', context: {} });
    return sendMessage(phone,
      `✅ *Rendez-vous confirmé !*\n\n` +
      `🔖 Référence : *${rdvId}*\n` +
      `👤 Nom : ${text}\n` +
      `${context.service?.emoji} Service : ${context.service?.name}\n` +
      `📅 Date : ${context.date} à ${context.slot}\n\n` +
      `Un rappel vous sera envoyé la veille.\nTapez *0* pour revenir au menu.`
    );
  }
}

module.exports = { startAppointment, sendInfo, continue: continueFlow };
