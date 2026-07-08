/**
 * Writes an audit log entry. Accepts an optional `conn` so it can
 * participate in an existing transaction (e.g. order creation),
 * otherwise falls back to the shared pool.
 */
async function logAudit(dbOrConn, { actionType, entityType, entityId, description, user, metadata = null }) {
  const sql = `
    INSERT INTO audit_logs (action_type, entity_type, entity_id, description, performed_by, performed_by_name, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    actionType,
    entityType,
    entityId ?? null,
    description,
    user?.id ?? null,
    user?.name ?? null,
    metadata ? JSON.stringify(metadata) : null,
  ];
  await dbOrConn.execute(sql, params);
}

module.exports = { logAudit };
