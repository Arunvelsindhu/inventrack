const { pool } = require('../config/db');

// GET /api/dashboard/summary
async function getSummary(req, res, next) {
  try {
    const [[{ totalProducts }]] = await pool.query(
      "SELECT COUNT(*) AS totalProducts FROM products WHERE status = 'active'"
    );
    const [[{ totalOrders }]] = await pool.query('SELECT COUNT(*) AS totalOrders FROM orders');
    const [[{ totalRevenue }]] = await pool.query(
      "SELECT COALESCE(SUM(total_amount), 0) AS totalRevenue FROM orders WHERE status != 'Cancelled'"
    );
    const [[{ pendingOrders }]] = await pool.query(
      "SELECT COUNT(*) AS pendingOrders FROM orders WHERE status = 'Pending'"
    );
    const [[{ lowStockCount }]] = await pool.query(
      "SELECT COUNT(*) AS lowStockCount FROM products WHERE stock_quantity <= low_stock_limit AND status = 'active'"
    );

    const [lowStockProducts] = await pool.query(
      `SELECT id, name, sku, stock_quantity, low_stock_limit
       FROM products WHERE stock_quantity <= low_stock_limit AND status = 'active'
       ORDER BY stock_quantity ASC LIMIT 10`
    );

    const [recentOrders] = await pool.query(
      `SELECT o.id, o.order_number, o.customer_name, o.status, o.total_amount, o.created_at
       FROM orders o ORDER BY o.created_at DESC LIMIT 8`
    );

    const [ordersByStatus] = await pool.query(
      `SELECT status, COUNT(*) AS count FROM orders GROUP BY status`
    );

    const [revenueTrend] = await pool.query(
      `SELECT DATE(created_at) AS date, COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE status != 'Cancelled' AND created_at >= (CURDATE() - INTERVAL 13 DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`
    );

    res.json({
      success: true,
      data: {
        totalProducts,
        totalOrders,
        totalRevenue,
        pendingOrders,
        lowStockCount,
        lowStockProducts,
        recentOrders,
        ordersByStatus,
        revenueTrend,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSummary };
