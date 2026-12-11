import express from 'express';
import {
    getAllByUser,
    post,
    remove,
    put,
    increment,
    join,
    removeShare,
    share,
    members,
    presence,
    changes,
    editChanges,
} from '../controllers/counter.controller.js';
import { jwt } from '../../middleware/auth.middleware.js';
import { verifiedEmail } from '../../middleware/verified-email.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { historyEditLimiter } from '../../config/limiters.config.js';
import {
    createCounterSchema,
    updateCounterSchema,
    incrementCounterSchema,
    counterParamsSchema,
    joinCounterSchema,
    removeMemberSchema,
    getChangesSchema,
    editChangesSchema,
} from '../schemas/counter.schema.js';

const router = express.Router();

router.use(jwt);

router.post('/', validate(createCounterSchema), post);
router.get('/', getAllByUser);
router.get('/presence', presence);
router.get('/:counterId/members', validate(counterParamsSchema), members);
router.delete('/:counterId/members/:memberId', validate(removeMemberSchema), removeShare);
router.get('/:counterId/changes', validate(getChangesSchema), changes);
router.put('/:counterId/changes', historyEditLimiter, validate(editChangesSchema), editChanges);
router.delete('/:counterId', validate(counterParamsSchema), remove);
router.put('/update/:counterId', validate(updateCounterSchema), put);

router.put('/increment/:counterId', validate(incrementCounterSchema), increment);
router.post('/join', verifiedEmail, validate(joinCounterSchema), join);
router.post('/:counterId/share', validate(counterParamsSchema), share);
router.put('/remove-shared/:counterId', validate(counterParamsSchema), removeShare);

export default router;
