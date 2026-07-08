const { pool } = require('../config/db');
const { logAudit } = require('../utils/audit');

const STATUS_FLOW = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

function generateOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `ORD-${ts}-${rand}`;
}

// GET /api/orders?search=&status=&page=&limit=&sortBy=&sortOrder=
async function getOrders(req, res, next) {
  try {
    const { search = '', status = '', page = 1, limit = 10, sortBy = 'created_at', sortOrder = 'desc' } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(o.order_number LIKE ? OR o.customer_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (status) {
      conditions.push('o.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const sortableFields = ['created_at', 'total_amount', 'status', 'customer_name'];
    const safeSortBy = sortableFields.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM orders o ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT o.*, u.name AS created_by_name
       FROM orders o JOIN users u ON u.id = o.created_by
       ${whereClause}
       ORDER BY o.${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      success: true,
      data: rows,
      pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/orders/:id
async function getOrderById(req, res, next) {
  try {
    const [orderRows] = await pool.execute(
      `SELECT o.*, u.name AS created_by_name FROM orders o JOIN users u ON u.id = o.created_by WHERE o.id = ?`,
      [req.params.id]
    );
    if (orderRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    const [items] = await pool.execute('SELECT * FROM order_items WHERE order_id = ?', [req.params.id]);
    res.json({ success: true, data: { ...orderRows[0], items } });
  } catch (err) {
    next(err);
  }
}

// POST /api/orders — create order + deduct stock atomically
async function createOrder(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { customer_name, customer_phone, customer_email, items } = req.body;

    if (!customer_name || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'customer_name and at least one order item are required.' });
    }
    for (const item of items) {
      if (!item.product_id || !item.quantity || Number(item.quantity) <= 0) {
        return res.status(400).json({ success: false, message: 'Each item requires a valid product_id and quantity > 0.' });
      }
    }

    await conn.beginTransaction();

    let totalAmount = 0;
    const preparedItems = [];

    // Lock each product row to safely check + deduct stock under concurrency.
    for (const item of items) {
      const [productRows] = await conn.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
      if (productRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Product with id ${item.product_id} not found.` });
      }
      const product = productRows[0];

      if (product.status !== 'active') {
        await conn.rollback();
        return res.status(400).json({ success: false, message: `Product "${product.name}" is not active.` });
      }

      const qty = Number(item.quantity);
      if (product.stock_quantity < qty) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}". Available: ${product.stock_quantity}, requested: ${qty}.`,
        });
      }

      const lineTotal = Number(product.price) * qty;
      totalAmount += lineTotal;

      preparedItems.push({
        product,
        quantity: qty,
        unitPrice: product.price,
        lineTotal,
      });
    }

    const orderNumber = generateOrderNumber();

    const [orderResult] = await conn.execute(
      `INSERT INTO orders (order_number, customer_name, customer_phone, customer_email, status, total_amount, created_by)
       VALUES (?, ?, ?, ?, 'Pending', ?, ?)`,
      [orderNumber, customer_name, customer_phone || null, customer_email || null, totalAmount, req.user.id]
    );
    const orderId = orderResult.insertId;

    for (const pi of preparedItems) {
      await conn.execute(
        `INSERT INTO order_items (order_id, product_id, product_name_snapshot, sku_snapshot, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, pi.product.id, pi.product.name, pi.product.sku, pi.unitPrice, pi.quantity, pi.lineTotal]
      );

      const newStock = pi.product.stock_quantity - pi.quantity;
      await conn.execute('UPDATE products SET stock_quantity = ? WHERE id = ?', [newStock, pi.product.id]);

      await conn.execute(
        `INSERT INTO stock_movements (product_id, change_type, quantity_changed, quantity_before, quantity_after, reason, reference_order_id, performed_by)
         VALUES (?, 'order_deduct', ?, ?, ?, ?, ?, ?)`,
        [pi.product.id, pi.quantity, pi.product.stock_quantity, newStock, `Order ${orderNumber} created`, orderId, req.user.id]
      );
    }

    await logAudit(conn, {
      actionType: 'ORDER_CREATE',
      entityType: 'order',
      entityId: orderId,
      description: `Order ${orderNumber} created for ${customer_name} — total ₹${totalAmount.toFixed(2)}`,
      user: req.user,
      metadata: { orderNumber, totalAmount, itemCount: preparedItems.length },
    });

    await conn.commit();

    const [finalOrder] = await pool.execute('SELECT * FROM orders WHERE id = ?', [orderId]);
    const [finalItems] = await pool.execute('SELECT * FROM order_items WHERE order_id = ?', [orderId]);

    res.status(201).json({ success: true, data: { ...finalOrder[0], items: finalItems } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// PATCH /api/orders/:id/status — move order forward in workflow, or cancel
async function updateOrderStatus(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const { status: newStatus } = req.body;

    const validStatuses = [...STATUS_FLOW, 'Cancelled'];
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ success: false, message: `status must be one of: ${validStatuses.join(', ')}.` });
    }

    // Staff may only move orders forward through the normal workflow or cancel a Pending order.
    // Admin may set any valid transition. This mirrors the permission note in the spec
    // ("Staff: Update permitted order statuses") — backend is the source of truth.
    if (req.user.role === 'staff') {
      const isCancelAttempt = newStatus === 'Cancelled';
      if (isCancelAttempt) {
        const [orderCheck] = await pool.execute('SELECT status FROM orders WHERE id = ?', [id]);
        if (orderCheck.length && orderCheck[0].status !== 'Pending') {
          return res.status(403).json({ success: false, message: 'Staff can only cancel orders that are still Pending.' });
        }
      }
    }

    await conn.beginTransaction();

    const [orderRows] = await conn.execute('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
    if (orderRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    const order = orderRows[0];

    if (order.status === 'Delivered' || order.status === 'Cancelled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Order is already ${order.status} and cannot be changed further.` });
    }

    if (newStatus === 'Cancelled') {
      // Idempotency guard: stock_restored flag ensures cancelling twice never restores stock twice.
      if (!order.stock_restored) {
        const [items] = await conn.execute('SELECT * FROM order_items WHERE order_id = ?', [id]);
        for (const item of items) {
          const [productRows] = await conn.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
          if (productRows.length === 0) continue; // product may have been removed; skip restore for it
          const product = productRows[0];
          const before = product.stock_quantity;
          const after = before + item.quantity;
          await conn.execute('UPDATE products SET stock_quantity = ? WHERE id = ?', [after, product.id]);
          await conn.execute(
            `INSERT INTO stock_movements (product_id, change_type, quantity_changed, quantity_before, quantity_after, reason, reference_order_id, performed_by)
             VALUES (?, 'order_restore', ?, ?, ?, ?, ?, ?)`,
            [product.id, item.quantity, before, after, `Order ${order.order_number} cancelled`, order.id, req.user.id]
          );
        }
        await conn.execute('UPDATE orders SET status = ?, stock_restored = TRUE WHERE id = ?', [newStatus, id]);
      } else {
        await conn.execute('UPDATE orders SET status = ? WHERE id = ?', [newStatus, id]);
      }

      await logAudit(conn, {
        actionType: 'ORDER_CANCEL',
        entityType: 'order',
        entityId: Number(id),
        description: `Order ${order.order_number} cancelled and stock restored`,
        user: req.user,
      });
    } else {
      // Enforce forward-only progression through the normal workflow (not backward, not skipping while cancelled).
      const currentIdx = STATUS_FLOW.indexOf(order.status);
      const newIdx = STATUS_FLOW.indexOf(newStatus);
      if (newIdx <= currentIdx) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Invalid transition from ${order.status} to ${newStatus}. Status must move forward: ${STATUS_FLOW.join(' > ')}.`,
        });
      }

      await conn.execute('UPDATE orders SET status = ? WHERE id = ?', [newStatus, id]);

      await logAudit(conn, {
        actionType: 'ORDER_STATUS_UPDATE',
        entityType: 'order',
        entityId: Number(id),
        description: `Order ${order.order_number} status changed from ${order.status} to ${newStatus}`,
        user: req.user,
      });
    }

    await conn.commit();

    const [updatedOrder] = await pool.execute('SELECT * FROM orders WHERE id = ?', [id]);
    res.json({ success: true, data: updatedOrder[0] });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

module.exports = { getOrders, getOrderById, createOrder, updateOrderStatus };
