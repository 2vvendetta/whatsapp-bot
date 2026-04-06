const { getOrders, getAppointments } = require('../utils/dataStore');

function getOrdersHandler(req, res) {
  const orders = getOrders();
  res.json({ total: orders.length, orders });
}

function getAppointmentsHandler(req, res) {
  const appts = getAppointments();
  res.json({ total: appts.length, appointments: appts });
}

function getStats(req, res) {
  const orders = getOrders();
  const appts  = getAppointments();
  const revenue = orders.reduce((s, o) => s + (o.total || 0), 0);
  const byStatus = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  res.json({
    orders:       orders.length,
    appointments: appts.length,
    revenue,
    ordersByStatus: byStatus,
    today: {
      orders: orders.filter(o => o.createdAt?.startsWith(new Date().toISOString().slice(0, 10))).length,
      appts:  appts.filter(a  => a.createdAt?.startsWith(new Date().toISOString().slice(0, 10))).length,
    },
  });
}

module.exports = {
  getOrders:       getOrdersHandler,
  getAppointments: getAppointmentsHandler,
  getStats,
};
