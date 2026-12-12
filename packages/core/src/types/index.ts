import { z } from 'zod';

// The model and enum types come from the Prisma client. The aliases keep the names that the code uses.
export type {
    Counter,
    CounterShare,
    IdempotencyLog,
    RefreshToken,
    User,
    CounterType as CounterTypeType,
    ResetInterval as ResetIntervalType,
    ShareStatus as ShareStatusType,
} from '@prisma/client';
export type * from '../types/models.ts';
export type * from '../types/requests.ts';
export type * from '../types/responses.ts';

export const HexColorSchema = z
    .string()
    .regex(/^#([0-9a-fA-F]{3}){1,2}$/, 'Must be a valid Hex color')
    .brand('HexColor');

export type HexColor = z.infer<typeof HexColorSchema>;
