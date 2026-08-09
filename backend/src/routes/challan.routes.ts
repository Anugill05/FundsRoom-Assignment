import { Router } from 'express';
import { Role } from '@prisma/client';
import * as challanController from '../controllers/challan.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createChallanSchema, idParamSchema, updateChallanSchema } from '../validators/challan.validator';

const router = Router();

const CAN_WRITE = [Role.ADMIN, Role.SALES];
const CAN_VIEW = [Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS];

router.use(authenticate);

router.get('/', authorize(...CAN_VIEW), challanController.listChallans);
router.post('/', authorize(...CAN_WRITE), validate({ body: createChallanSchema }), challanController.createChallan);

router.get('/:id', authorize(...CAN_VIEW), validate({ params: idParamSchema }), challanController.getChallan);
router.put(
  '/:id',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema, body: updateChallanSchema }),
  challanController.updateChallan,
);
router.delete('/:id', authorize(...CAN_WRITE), validate({ params: idParamSchema }), challanController.deleteChallan);

router.post(
  '/:id/confirm',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema }),
  challanController.confirmChallan,
);
router.post(
  '/:id/cancel',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema }),
  challanController.cancelChallan,
);

export default router;
