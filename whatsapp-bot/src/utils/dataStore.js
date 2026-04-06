const fs   = require('fs');
const path = require('path');

const FILES = {
  orders:       path.join(__dirname, '../../data/orders.json'),
  appointments: path.join(__dirname, '../../data/appointments.json'),
};

function readFile(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return []; }
}

function writeFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ── Orders ────────────────────────────────────────────────────────────────────
function saveOrder(order) {
  const orders = readFile(FILES.orders);
  const id = `ORD-${Date.now()}`;
  orders.push({ id, ...order, createdAt: new Date().toISOString(), status: 'pending' });
  writeFile(FILES.orders, orders);
  return id;
}

function getOrders() { return readFile(FILES.orders); }

function updateOrderStatus(id, status) {
  const orders = readFile(FILES.orders);
  const idx    = orders.findIndex(o => o.id === id);
  if (idx !== -1) { orders[idx].status = status; writeFile(FILES.orders, orders); }
}

// ── Appointments ──────────────────────────────────────────────────────────────
function saveAppointment(appt) {
  const appts = readFile(FILES.appointments);
  const id    = `RDV-${Date.now()}`;
  appts.push({ id, ...appt, createdAt: new Date().toISOString(), status: 'confirmed' });
  writeFile(FILES.appointments, appts);
  return id;
}

function getAppointments() { return readFile(FILES.appointments); }

module.exports = { saveOrder, getOrders, updateOrderStatus, saveAppointment, getAppointments };
