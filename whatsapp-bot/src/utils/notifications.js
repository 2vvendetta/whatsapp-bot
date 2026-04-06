/**
 * notifications.js
 * Envoie des messages proactifs via l'API WhatsApp (templates approuvés).
 *
 * IMPORTANT : Les messages proactifs (hors fenêtre 24h) nécessitent
 * des templates approuvés par Meta.
 * Voir : https://developers.facebook.com/docs/whatsapp/message-templates
 */

const { sendMessage, sendTemplate } = require('../utils/whatsapp');
const { getAppointments, getOrders } = require('../utils/dataStore');

// ─────────────────────────────────────────────────────────────────────────────
// Rappel RDV — à planifier avec node-cron (tous les soirs à 18h)
// ─────────────────────────────────────────────────────────────────────────────
async function sendAppointmentReminders() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toLocaleDateString('fr-FR', {
    day:'2-digit', month:'2-digit', year:'numeric'
  }).split('/').join('/');

  const appts = getAppointments().filter(a =>
    a.date === tomorrowStr && a.status === 'confirmed'
  );

  console.log(`📅 Rappels RDV : ${appts.length} à envoyer pour demain (${tomorrowStr})`);

  for (const appt of appts) {
    try {
      // Option A : template approuvé (production)
      await sendTemplate(appt.phone, 'rdv_reminder', 'fr', [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: appt.clientName },
            { type: 'text', text: appt.service },
            { type: 'text', text: appt.date },
            { type: 'text', text: appt.slot },
          ],
        },
      ]);

      // Option B : message texte simple (dans la fenêtre 24h ou sandbox)
      // await sendMessage(appt.phone,
      //   `👋 Bonjour ${appt.clientName} !\n\n` +
      //   `📅 Rappel : votre rendez-vous *${appt.service}* est prévu\n` +
      //   `📆 Demain *${appt.date}* à *${appt.slot}*\n\n` +
      //   `Répondez *CONFIRMER* ou *ANNULER*.`
      // );

      console.log(`  ✅ Rappel envoyé à ${appt.clientName} (${appt.phone})`);
    } catch (err) {
      console.error(`  ❌ Échec rappel ${appt.id}:`, err.message);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Confirmation de commande (envoyée juste après la commande)
// ─────────────────────────────────────────────────────────────────────────────
async function sendOrderConfirmation(phone, { orderId, items, total, eta }) {
  const fmt = n => new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';
  await sendMessage(phone,
    `✅ *Commande confirmée !*\n\n` +
    `🔖 Référence : *${orderId}*\n` +
    `🛍️ Articles : ${items.join(', ')}\n` +
    `💰 Total : *${fmt(total)}*\n` +
    `⏱️ Délai estimé : ${eta}\n\n` +
    `Vous pouvez suivre votre commande en répondant *STATUT ${orderId}*.`
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Mise à jour statut commande (livraison en cours, livré…)
// ─────────────────────────────────────────────────────────────────────────────
async function sendOrderStatusUpdate(phone, orderId, status) {
  const messages = {
    confirmed:  `✅ Votre commande *${orderId}* a été *confirmée* et est en préparation.`,
    delivering: `🛵 Votre commande *${orderId}* est en route ! Le livreur arrive sous peu.`,
    delivered:  `📦 Votre commande *${orderId}* a été *livrée*. Merci pour votre confiance ! 🙏`,
    cancelled:  `❌ Votre commande *${orderId}* a été annulée. Contactez-nous pour plus d'infos.`,
  };
  const msg = messages[status] || `Statut de ${orderId} mis à jour : ${status}`;
  await sendMessage(phone, msg + '\n\nTapez *0* pour le menu principal.');
}

// ─────────────────────────────────────────────────────────────────────────────
// Message promotionnel en masse
// ─────────────────────────────────────────────────────────────────────────────
async function sendBroadcast(phones, message) {
  let success = 0;
  let failed  = 0;

  for (const phone of phones) {
    try {
      await sendMessage(phone, message);
      success++;
      // Pause 100ms entre chaque envoi pour respecter les rate limits Meta
      await new Promise(r => setTimeout(r, 100));
    } catch (err) {
      failed++;
      console.error(`Broadcast failed for ${phone}:`, err.message);
    }
  }

  console.log(`📢 Broadcast terminé : ${success} envoyés, ${failed} échoués`);
  return { success, failed };
}

// ─────────────────────────────────────────────────────────────────────────────
// Planification automatique avec node-cron (optionnel)
// Ajouter "node-cron" dans package.json pour activer
// ─────────────────────────────────────────────────────────────────────────────
function scheduleDailyReminders() {
  try {
    const cron = require('node-cron');
    // Tous les jours à 18h00
    cron.schedule('0 18 * * *', () => {
      console.log('⏰ Cron : envoi des rappels RDV...');
      sendAppointmentReminders();
    }, { timezone: 'Africa/Douala' });
    console.log('✅ Rappels RDV planifiés chaque jour à 18h (heure Douala)');
  } catch {
    console.log('ℹ️  node-cron non installé. Rappels automatiques désactivés.');
    console.log('   → npm install node-cron pour activer');
  }
}

module.exports = {
  sendAppointmentReminders,
  sendOrderConfirmation,
  sendOrderStatusUpdate,
  sendBroadcast,
  scheduleDailyReminders,
};
