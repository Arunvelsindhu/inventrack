const express = require('express');
const router = express.Router();
const { getSummary } = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');
const { allowRoles } = require('../middleware/role');

router.get('/summary', protect, allowRoles('admin'), getSummary);

module.exports = router;
