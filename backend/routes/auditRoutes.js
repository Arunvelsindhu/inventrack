const express = require('express');
const router = express.Router();
const { getAuditLogs } = require('../controllers/auditController');
const { protect } = require('../middleware/auth');
const { allowRoles } = require('../middleware/role');

router.get('/', protect, allowRoles('admin'), getAuditLogs);

module.exports = router;
