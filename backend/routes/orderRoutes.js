const express = require('express');
const router = express.Router();
const { getOrders, getOrderById, createOrder, updateOrderStatus } = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

router.use(protect); // Admin + Staff can both view/create orders; status rules enforced in controller

router.get('/', getOrders);
router.get('/:id', getOrderById);
router.post('/', createOrder);
router.patch('/:id/status', updateOrderStatus);

module.exports = router;
