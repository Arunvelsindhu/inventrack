const express = require('express');
const router = express.Router();
const {
  getProducts,
  getCategories,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getStockHistory,
} = require('../controllers/productController');
const { protect } = require('../middleware/auth');
const { allowRoles } = require('../middleware/role');

router.use(protect); // all product routes require auth

router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/:id', getProductById);
router.get('/:id/stock-history', getStockHistory);

// Admin-only mutations
router.post('/', allowRoles('admin'), createProduct);
router.put('/:id', allowRoles('admin'), updateProduct);
router.delete('/:id', allowRoles('admin'), deleteProduct);
router.patch('/:id/stock', allowRoles('admin'), adjustStock);

module.exports = router;
