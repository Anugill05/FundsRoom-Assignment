import { Router } from 'express';
import { Role } from '@prisma/client';
import * as productController from '../controllers/product.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  adjustStockSchema,
  createProductSchema,
  idParamSchema,
  updateProductSchema,
} from '../validators/product.validator';

const router = Router();

const CAN_WRITE = [Role.ADMIN, Role.WAREHOUSE];
const CAN_VIEW = [Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS];

router.use(authenticate);

router.get('/categories', authorize(...CAN_VIEW), productController.listCategories);
router.get('/stock-movements', authorize(...CAN_VIEW), productController.listStockMovements);

router.get('/', authorize(...CAN_VIEW), productController.listProducts);
router.post('/', authorize(...CAN_WRITE), validate({ body: createProductSchema }), productController.createProduct);

router.get('/:id', authorize(...CAN_VIEW), validate({ params: idParamSchema }), productController.getProduct);
router.put(
  '/:id',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema, body: updateProductSchema }),
  productController.updateProduct,
);
router.delete('/:id', authorize(Role.ADMIN), validate({ params: idParamSchema }), productController.deleteProduct);

router.post(
  '/:id/stock',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema, body: adjustStockSchema }),
  productController.adjustStock,
);

export default router;
