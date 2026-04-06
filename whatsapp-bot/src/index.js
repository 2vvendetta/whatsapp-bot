const express = require('express');
const bodyParser = require('body-parser');
const { handleMessage } = require('./handlers/messageHandler');
const { handleWebhookVerification } = require('./handlers/webhookHandler');
require('dotenv').config();

const app = express();
app.use(bodyParser.json());

// ── Webhook verification (Meta challenge) ────────────────────────────────────
app.get('/webhook', handleWebhookVerification);

// ── Incoming messages ────────────────────────────────────────────────────────
app.post('/webhook', async (req, res) => {
  res.sendStatus(200); // acknowledge immediately
  try {
    const body = req.body;
    if (body.object !== 'whatsapp_business_account') return;
    const entry = body.entry?.[0]?.changes?.[0]?.value;
    const message = entry?.messages?.[0];
    const contact = entry?.contacts?.[0];
    if (!message) return;
    await handleMessage(message, contact);
  } catch (err) {
    console.error('Webhook error:', err);
  }
});

// ── Admin dashboard API ───────────────────────────────────────────────────────
app.get('/admin/orders',       require('./handlers/adminHandler').getOrders);
app.get('/admin/appointments', require('./handlers/adminHandler').getAppointments);
app.get('/admin/stats',        require('./handlers/adminHandler').getStats);

// ── Notifications proactives (rappels RDV) ────────────────────────────────────
const { scheduleDailyReminders } = require('./utils/notifications');
scheduleDailyReminders();

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 WhatsApp Bot running on port ${PORT}`));
