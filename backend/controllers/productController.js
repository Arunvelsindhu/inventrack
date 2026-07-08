const { pool } = require('../config/db');
const { logAudit } = require('../utils/audit');

const SORTABLE_FIELDS = ['name', 'sku', 'category', 'price', 'stock_quantity', 'created_at'];

// GET /api/products?search=&category=&status=&sortBy=&sortOrder=&page=&limit=&lowStock=
async function getProducts(req, res, next) {
  try {
    const {
      search = '',
      category = '',
      status = '',
      lowStock = '',
      sortBy = 'created_at',
      sortOrder = 'desc',
      page = 1,
      limit = 10,
    } = req.query;

    const safeSortBy = SORTABLE_FIELDS.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(name LIKE ? OR sku LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (lowStock === 'true') {
      conditions.push('stock_quantity <= low_stock_limit');
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM products ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM products ${whereClause} ORDER BY ${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      success: true,
      data: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/products/categories - distinct list for filter dropdown
async function getCategories(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT DISTINCT category FROM products ORDER BY category ASC');
    res.json({ success: true, data: rows.map((r) => r.category) });
  } catch (err) {
    next(err);
  }
}

// GET /api/products/:id
async function getProductById(req, res, next) {
  try {
    const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/products (admin only)
async function createProduct(req, res, next) {
  try {
    const { name, sku, category, price, stock_quantity = 0, low_stock_limit = 5, status = 'active' } = req.body;

    if (!name || !sku || !category || price === undefined) {
      return res.status(400).json({ success: false, message: 'name, sku, category and price are required.' });
    }
    if (Number(price) < 0 || Number(stock_quantity) < 0 || Number(low_stock_limit) < 0) {
      return res.status(400).json({ success: false, message: 'price, stock_quantity and low_stock_limit cannot be negative.' });
    }

    const [existing] = await pool.execute('SELECT id FROM products WHERE sku = ?', [sku]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'SKU must be unique. This SKU already exists.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO products (name, sku, category, price, stock_quantity, low_stock_limit, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, sku, category, price, stock_quantity, low_stock_limit, status]
    );

    await logAudit(pool, {
      actionType: 'PRODUCT_CREATE',
      entityType: 'product',
      entityId: result.insertId,
      description: `Product "${name}" (SKU: ${sku}) created`,
      user: req.user,
      metadata: { name, sku, category, price, stock_quantity },
    });

    const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// PUT /api/products/:id (admin only)
async function updateProduct(req, res, next) {
  try {
    const { id } = req.params;
    const { name, sku, category, price, low_stock_limit, status } = req.body;

    const [existingRows] = await pool.execute('SELECT * FROM products WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const existing = existingRows[0];

    if (sku && sku !== existing.sku) {
      const [dupe] = await pool.execute('SELECT id FROM products WHERE sku = ? AND id != ?', [sku, id]);
      if (dupe.length > 0) {
        return res.status(409).json({ success: false, message: 'SKU must be unique. This SKU already exists.' });
      }
    }
    if (price !== undefined && Number(price) < 0) {
      return res.status(400).json({ success: false, message: 'price cannot be negative.' });
    }
    if (low_stock_limit !== undefined && Number(low_stock_limit) < 0) {
      return res.status(400).json({ success: false, message: 'low_stock_limit cannot be negative.' });
    }

    const updated = {
      name: name ?? existing.name,
      sku: sku ?? existing.sku,
      category: category ?? existing.category,
      price: price ?? existing.price,
      low_stock_limit: low_stock_limit ?? existing.low_stock_limit,
      status: status ?? existing.status,
    };

    await pool.execute(
      `UPDATE products SET name = ?, sku = ?, category = ?, price = ?, low_stock_limit = ?, status = ? WHERE id = ?`,
      [updated.name, updated.sku, updated.category, updated.price, updated.low_stock_limit, updated.status, id]
    );

    await logAudit(pool, {
      actionType: 'PRODUCT_UPDATE',
      entityType: 'product',
      entityId: Number(id),
      description: `Product "${updated.name}" (SKU: ${updated.sku}) updated`,
      user: req.user,
      metadata: { before: existing, after: updated },
    });

    const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/products/:id (admin only — enforced via allowRoles middleware)
async function deleteProduct(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Prevent deleting a product that has order history — deactivate instead.
    const [orderItemRows] = await pool.execute('SELECT id FROM order_items WHERE product_id = ? LIMIT 1', [id]);
    if (orderItemRows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'This product has existing orders and cannot be deleted. Set its status to inactive instead.',
      });
    }

    await pool.execute('DELETE FROM products WHERE id = ?', [id]);

    await logAudit(pool, {
      actionType: 'PRODUCT_DELETE',
      entityType: 'product',
      entityId: Number(id),
      description: `Product "${rows[0].name}" (SKU: ${rows[0].sku}) deleted`,
      user: req.user,
    });

    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/products/:id/stock (admin only) — manual stock add/reduce
async function adjustStock(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const { changeType, quantity, reason = '' } = req.body; // changeType: 'add' | 'reduce'

    if (!['add', 'reduce'].includes(changeType)) {
      return res.status(400).json({ success: false, message: "changeType must be 'add' or 'reduce'." });
    }
    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      return res.status(400).json({ success: false, message: 'quantity must be a positive number.' });
    }

    await conn.beginTransaction();

    const [rows] = await conn.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const product = rows[0];
    const before = product.stock_quantity;
    const after = changeType === 'add' ? before + qty : before - qty;

    if (after < 0) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Stock cannot become negative.' });
    }

    await conn.execute('UPDATE products SET stock_quantity = ? WHERE id = ?', [after, id]);

    await conn.execute(
      `INSERT INTO stock_movements (product_id, change_type, quantity_changed, quantity_before, quantity_after, reason, performed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, changeType, qty, before, after, reason, req.user.id]
    );

    await logAudit(conn, {
      actionType: 'STOCK_ADJUST',
      entityType: 'product',
      entityId: Number(id),
      description: `Stock ${changeType === 'add' ? 'increased' : 'decreased'} for "${product.name}" by ${qty} (${before} -> ${after})`,
      user: req.user,
      metadata: { changeType, qty, before, after, reason },
    });

    await conn.commit();

    const [updatedProduct] = await pool.execute('SELECT * FROM products WHERE id = ?', [id]);
    res.json({ success: true, data: updatedProduct[0] });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// GET /api/products/:id/stock-history
async function getStockHistory(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT sm.*, u.name AS performed_by_name
       FROM stock_movements sm
       JOIN users u ON u.id = sm.performed_by
       WHERE sm.product_id = ?
       ORDER BY sm.created_at DESC
       LIMIT 100`,
      [req.params.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProducts,
  getCategories,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getStockHistory,
};
