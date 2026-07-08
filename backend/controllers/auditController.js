const { pool } = require('../config/db');

// GET /api/audit-logs?actionType=&page=&limit=
async function getAuditLogs(req, res, next) {
  try {
    const { actionType = '', page = 1, limit = 20 } = req.query;

    const conditions = [];
    const params = [];
    if (actionType) {
      conditions.push('action_type = ?');
      params.push(actionType);
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM audit_logs ${whereClause}`, params);
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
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

module.exports = { getAuditLogs };
