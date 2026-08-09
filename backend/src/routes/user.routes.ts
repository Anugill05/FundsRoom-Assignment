import { Router } from 'express';
import { Role } from '@prisma/client';
import * as userController from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createUserSchema, idParamSchema, updateUserSchema } from '../validators/user.validator';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN));

router.get('/', userController.listUsers);
router.post('/', validate({ body: createUserSchema }), userController.createUser);
router.put('/:id', validate({ params: idParamSchema, body: updateUserSchema }), userController.updateUser);

export default router;
