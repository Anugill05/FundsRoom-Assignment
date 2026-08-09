import { Router } from 'express';
import { Role } from '@prisma/client';
import * as customerController from '../controllers/customer.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createCustomerSchema,
  createFollowUpSchema,
  idParamSchema,
  updateCustomerSchema,
} from '../validators/customer.validator';

const router = Router();

const CAN_WRITE = [Role.ADMIN, Role.SALES];
const CAN_VIEW = [Role.ADMIN, Role.SALES, Role.ACCOUNTS];

router.use(authenticate);

router.get('/follow-ups/upcoming', authorize(...CAN_VIEW), customerController.upcomingFollowUps);

router.get('/', authorize(...CAN_VIEW), customerController.listCustomers);
router.post('/', authorize(...CAN_WRITE), validate({ body: createCustomerSchema }), customerController.createCustomer);

router.get('/:id', authorize(...CAN_VIEW), validate({ params: idParamSchema }), customerController.getCustomer);
router.put(
  '/:id',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema, body: updateCustomerSchema }),
  customerController.updateCustomer,
);
router.delete('/:id', authorize(Role.ADMIN), validate({ params: idParamSchema }), customerController.deleteCustomer);

router.post(
  '/:id/follow-ups',
  authorize(...CAN_WRITE),
  validate({ params: idParamSchema, body: createFollowUpSchema }),
  customerController.addFollowUp,
);

export default router;
