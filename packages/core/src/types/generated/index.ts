import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { Decimal } from 'decimal.js';

/////////////////////////////////////////
// HELPER FUNCTIONS
/////////////////////////////////////////

// JSON
//------------------------------------------------------

export type NullableJsonInput =
    Prisma.JsonValue | null | 'JsonNull' | 'DbNull' | Prisma.NullTypes.DbNull | Prisma.NullTypes.JsonNull;

export const transformJsonNull = (v?: NullableJsonInput) => {
    if (!v || v === 'DbNull') return Prisma.NullTypes.DbNull;
    if (v === 'JsonNull') return Prisma.NullTypes.JsonNull;
    return v;
};

export const JsonValueSchema: z.ZodType<Prisma.JsonValue> = z.lazy(() =>
    z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.literal(null),
        z.record(
            z.string(),
            z.lazy(() => JsonValueSchema.optional()),
        ),
        z.array(z.lazy(() => JsonValueSchema)),
    ]),
);

export type JsonValueType = z.infer<typeof JsonValueSchema>;

export const NullableJsonValue = z
    .union([JsonValueSchema, z.literal('DbNull'), z.literal('JsonNull')])
    .nullable()
    .transform((v) => transformJsonNull(v));

export type NullableJsonValueType = z.infer<typeof NullableJsonValue>;

export const InputJsonValueSchema: z.ZodType<Prisma.InputJsonValue> = z.lazy(() =>
    z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.object({ toJSON: z.any() }),
        z.record(
            z.string(),
            z.lazy(() => z.union([InputJsonValueSchema, z.literal(null)])),
        ),
        z.array(z.lazy(() => z.union([InputJsonValueSchema, z.literal(null)]))),
    ]),
);

export type InputJsonValueType = z.infer<typeof InputJsonValueSchema>;

// DECIMAL
//------------------------------------------------------

export const DecimalJsLikeSchema: z.ZodType<Prisma.DecimalJsLike> = z.object({
    d: z.array(z.number()),
    e: z.number(),
    s: z.number(),
    toFixed: z.any(),
});

export const DECIMAL_STRING_REGEX =
    /^(?:-?Infinity|NaN|-?(?:0[bB][01]+(?:\.[01]+)?(?:[pP][-+]?\d+)?|0[oO][0-7]+(?:\.[0-7]+)?(?:[pP][-+]?\d+)?|0[xX][\da-fA-F]+(?:\.[\da-fA-F]+)?(?:[pP][-+]?\d+)?|(?:\d+|\d*\.\d+)(?:[eE][-+]?\d+)?))$/;

export const isValidDecimalInput = (
    v?: null | string | number | Prisma.DecimalJsLike,
): v is string | number | Prisma.DecimalJsLike => {
    if (v === undefined || v === null) return false;
    return (
        (typeof v === 'object' && 'd' in v && 'e' in v && 's' in v && 'toFixed' in v) ||
        (typeof v === 'string' && DECIMAL_STRING_REGEX.test(v)) ||
        typeof v === 'number'
    );
};

/////////////////////////////////////////
// ENUMS
/////////////////////////////////////////

export const TransactionIsolationLevelSchema = z.enum([
    'ReadUncommitted',
    'ReadCommitted',
    'RepeatableRead',
    'Serializable',
]);

export const CounterScalarFieldEnumSchema = z.enum([
    'id',
    'title',
    'count',
    'increment',
    'metric',
    'goal',
    'color',
    'type',
    'inviteCode',
    'resetInterval',
    'resetZone',
    'resetWeekday',
    'resetMonthDay',
    'resetMinute',
    'periodStart',
    'userId',
    'createdAt',
    'updatedAt',
]);

export const CounterChangeScalarFieldEnumSchema = z.enum(['id', 'counterId', 'userId', 'amount', 'at']);

export const CounterActivityScalarFieldEnumSchema = z.enum(['counterId', 'userId', 'amount', 'at']);

export const CounterShareScalarFieldEnumSchema = z.enum([
    'id',
    'status',
    'counterId',
    'userId',
    'createdAt',
    'updatedAt',
]);

export const IdempotencyLogScalarFieldEnumSchema = z.enum([
    'key',
    'userId',
    'requestHash',
    'status',
    'responseStatus',
    'responseBody',
    'createdAt',
    'updatedAt',
]);

export const RefreshTokenScalarFieldEnumSchema = z.enum([
    'id',
    'userId',
    'sessionId',
    'appVersion',
    'expiresAt',
    'createdAt',
    'rotatedAt',
    'replacementId',
]);

export const EmailOtpScalarFieldEnumSchema = z.enum([
    'id',
    'userId',
    'purpose',
    'digest',
    'attempts',
    'expiresAt',
    'consumedAt',
    'createdAt',
]);

export const LoginRateLimitScalarFieldEnumSchema = z.enum(['key', 'hits', 'resetAt']);

export const UserScalarFieldEnumSchema = z.enum([
    'id',
    'email',
    'username',
    'usernameKey',
    'password',
    'googleSubject',
    'appleSubject',
    'appleRefreshToken',
    'appleCredentialUpdatedAt',
    'tier',
    'emailVerifiedAt',
    'sessionVersion',
    'premiumExpiresAt',
    'billingCheckedAt',
    'billingSandbox',
    'createdAt',
    'updatedAt',
]);

export const SortOrderSchema = z.enum(['asc', 'desc']);

export const NullableJsonNullValueInputSchema: z.ZodType<Prisma.NullableJsonNullValueInput> = z
    .enum(['DbNull', 'JsonNull'])
    .transform((value) => (value === 'JsonNull' ? Prisma.JsonNull : value === 'DbNull' ? Prisma.DbNull : value));

export const QueryModeSchema = z.enum(['default', 'insensitive']);

export const NullsOrderSchema = z.enum(['first', 'last']);

export const JsonNullValueFilterSchema: z.ZodType<Prisma.JsonNullValueFilter> = z
    .enum(['DbNull', 'JsonNull', 'AnyNull'])
    .transform((value) =>
        value === 'JsonNull'
            ? Prisma.JsonNull
            : value === 'DbNull'
              ? Prisma.DbNull
              : value === 'AnyNull'
                ? Prisma.AnyNull
                : value,
    );

export const CounterTypeSchema = z.enum(['PERSONAL', 'SHARED']);

export type CounterTypeType = `${z.infer<typeof CounterTypeSchema>}`;

export const ResetIntervalSchema = z.enum(['DAILY', 'WEEKLY', 'MONTHLY']);

export type ResetIntervalType = `${z.infer<typeof ResetIntervalSchema>}`;

export const ShareStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'REJECTED']);

export type ShareStatusType = `${z.infer<typeof ShareStatusSchema>}`;

export const IdempotencyStatusSchema = z.enum(['IN_PROGRESS', 'COMPLETED']);

export type IdempotencyStatusType = `${z.infer<typeof IdempotencyStatusSchema>}`;

export const EmailOtpPurposeSchema = z.enum(['EMAIL_VERIFICATION', 'PASSWORD_RESET']);

export type EmailOtpPurposeType = `${z.infer<typeof EmailOtpPurposeSchema>}`;

export const UserTierSchema = z.enum(['PREMIUM', 'BASIC']);

export type UserTierType = `${z.infer<typeof UserTierSchema>}`;

/////////////////////////////////////////
// MODELS
/////////////////////////////////////////

/////////////////////////////////////////
// COUNTER SCHEMA
/////////////////////////////////////////

export const CounterSchema = z.object({
    type: CounterTypeSchema,
    resetInterval: ResetIntervalSchema.nullable(),
    id: z.uuid(),
    title: z.string(),
    count: z.instanceof(Prisma.Decimal, {
        message: "Field 'count' must be a Decimal. Location: ['Models', 'Counter']",
    }),
    increment: z.instanceof(Prisma.Decimal, {
        message: "Field 'increment' must be a Decimal. Location: ['Models', 'Counter']",
    }),
    metric: z.string().nullable(),
    goal: z
        .instanceof(Prisma.Decimal, { message: "Field 'goal' must be a Decimal. Location: ['Models', 'Counter']" })
        .nullable(),
    color: z.string().nullable(),
    inviteCode: z.string().nullable(),
    resetZone: z.string().nullable(),
    resetWeekday: z.number().int().nullable(),
    resetMonthDay: z.number().int().nullable(),
    resetMinute: z.number().int().nullable(),
    periodStart: z.coerce.date().nullable(),
    userId: z.string(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
});

export type Counter = z.infer<typeof CounterSchema>;

/////////////////////////////////////////
// COUNTER CHANGE SCHEMA
/////////////////////////////////////////

export const CounterChangeSchema = z.object({
    id: z.bigint(),
    counterId: z.string(),
    userId: z.string().nullable(),
    amount: z.instanceof(Prisma.Decimal, {
        message: "Field 'amount' must be a Decimal. Location: ['Models', 'CounterChange']",
    }),
    at: z.coerce.date(),
});

export type CounterChange = z.infer<typeof CounterChangeSchema>;

/////////////////////////////////////////
// COUNTER ACTIVITY SCHEMA
/////////////////////////////////////////

export const CounterActivitySchema = z.object({
    counterId: z.string(),
    userId: z.string(),
    amount: z.instanceof(Prisma.Decimal, {
        message: "Field 'amount' must be a Decimal. Location: ['Models', 'CounterActivity']",
    }),
    at: z.coerce.date(),
});

export type CounterActivity = z.infer<typeof CounterActivitySchema>;

/////////////////////////////////////////
// COUNTER SHARE SCHEMA
/////////////////////////////////////////

export const CounterShareSchema = z.object({
    status: ShareStatusSchema,
    id: z.uuid(),
    counterId: z.string(),
    userId: z.string(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
});

export type CounterShare = z.infer<typeof CounterShareSchema>;

/////////////////////////////////////////
// IDEMPOTENCY LOG SCHEMA
/////////////////////////////////////////

export const IdempotencyLogSchema = z.object({
    status: IdempotencyStatusSchema,
    key: z.string(),
    userId: z.string(),
    requestHash: z.string().nullable(),
    responseStatus: z.number().int().nullable(),
    responseBody: JsonValueSchema.nullable(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
});

export type IdempotencyLog = z.infer<typeof IdempotencyLogSchema>;

/////////////////////////////////////////
// REFRESH TOKEN SCHEMA
/////////////////////////////////////////

export const RefreshTokenSchema = z.object({
    id: z.uuid(),
    userId: z.string(),
    sessionId: z.uuid(),
    appVersion: z.string().nullable(),
    expiresAt: z.coerce.date(),
    createdAt: z.coerce.date(),
    rotatedAt: z.coerce.date().nullable(),
    replacementId: z.string().nullable(),
});

export type RefreshToken = z.infer<typeof RefreshTokenSchema>;

/////////////////////////////////////////
// EMAIL OTP SCHEMA
/////////////////////////////////////////

export const EmailOtpSchema = z.object({
    purpose: EmailOtpPurposeSchema,
    id: z.uuid(),
    userId: z.string(),
    digest: z.string(),
    attempts: z.number().int(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().nullable(),
    createdAt: z.coerce.date(),
});

export type EmailOtp = z.infer<typeof EmailOtpSchema>;

/////////////////////////////////////////
// LOGIN RATE LIMIT SCHEMA
/////////////////////////////////////////

export const LoginRateLimitSchema = z.object({
    key: z.string(),
    hits: z.number().int(),
    resetAt: z.coerce.date(),
});

export type LoginRateLimit = z.infer<typeof LoginRateLimitSchema>;

/////////////////////////////////////////
// USER SCHEMA
/////////////////////////////////////////

export const UserSchema = z.object({
    tier: UserTierSchema,
    id: z.uuid(),
    email: z.string(),
    username: z.string().nullable(),
    usernameKey: z.string().nullable(),
    password: z.string().nullable(),
    googleSubject: z.string().nullable(),
    appleSubject: z.string().nullable(),
    appleRefreshToken: z.string().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().nullable(),
    emailVerifiedAt: z.coerce.date().nullable(),
    sessionVersion: z.number().int(),
    premiumExpiresAt: z.coerce.date().nullable(),
    billingCheckedAt: z.coerce.date().nullable(),
    billingSandbox: z.boolean(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
});

export type User = z.infer<typeof UserSchema>;

/////////////////////////////////////////
// SELECT & INCLUDE
/////////////////////////////////////////

// COUNTER
//------------------------------------------------------

export const CounterIncludeSchema: z.ZodType<Prisma.CounterInclude> = z
    .object({
        owner: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
        shares: z.union([z.boolean(), z.lazy(() => CounterShareFindManyArgsSchema)]).optional(),
        activity: z.union([z.boolean(), z.lazy(() => CounterActivityFindManyArgsSchema)]).optional(),
        changes: z.union([z.boolean(), z.lazy(() => CounterChangeFindManyArgsSchema)]).optional(),
        _count: z.union([z.boolean(), z.lazy(() => CounterCountOutputTypeArgsSchema)]).optional(),
    })
    .strict();

export const CounterArgsSchema: z.ZodType<Prisma.CounterDefaultArgs> = z
    .object({
        select: z.lazy(() => CounterSelectSchema).optional(),
        include: z.lazy(() => CounterIncludeSchema).optional(),
    })
    .strict();

export const CounterCountOutputTypeArgsSchema: z.ZodType<Prisma.CounterCountOutputTypeDefaultArgs> = z
    .object({
        select: z.lazy(() => CounterCountOutputTypeSelectSchema).nullish(),
    })
    .strict();

export const CounterCountOutputTypeSelectSchema: z.ZodType<Prisma.CounterCountOutputTypeSelect> = z
    .object({
        shares: z.boolean().optional(),
        activity: z.boolean().optional(),
        changes: z.boolean().optional(),
    })
    .strict();

export const CounterSelectSchema: z.ZodType<Prisma.CounterSelect> = z
    .object({
        id: z.boolean().optional(),
        title: z.boolean().optional(),
        count: z.boolean().optional(),
        increment: z.boolean().optional(),
        metric: z.boolean().optional(),
        goal: z.boolean().optional(),
        color: z.boolean().optional(),
        type: z.boolean().optional(),
        inviteCode: z.boolean().optional(),
        resetInterval: z.boolean().optional(),
        resetZone: z.boolean().optional(),
        resetWeekday: z.boolean().optional(),
        resetMonthDay: z.boolean().optional(),
        resetMinute: z.boolean().optional(),
        periodStart: z.boolean().optional(),
        userId: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        updatedAt: z.boolean().optional(),
        owner: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
        shares: z.union([z.boolean(), z.lazy(() => CounterShareFindManyArgsSchema)]).optional(),
        activity: z.union([z.boolean(), z.lazy(() => CounterActivityFindManyArgsSchema)]).optional(),
        changes: z.union([z.boolean(), z.lazy(() => CounterChangeFindManyArgsSchema)]).optional(),
        _count: z.union([z.boolean(), z.lazy(() => CounterCountOutputTypeArgsSchema)]).optional(),
    })
    .strict();

// COUNTER CHANGE
//------------------------------------------------------

export const CounterChangeIncludeSchema: z.ZodType<Prisma.CounterChangeInclude> = z
    .object({
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

export const CounterChangeArgsSchema: z.ZodType<Prisma.CounterChangeDefaultArgs> = z
    .object({
        select: z.lazy(() => CounterChangeSelectSchema).optional(),
        include: z.lazy(() => CounterChangeIncludeSchema).optional(),
    })
    .strict();

export const CounterChangeSelectSchema: z.ZodType<Prisma.CounterChangeSelect> = z
    .object({
        id: z.boolean().optional(),
        counterId: z.boolean().optional(),
        userId: z.boolean().optional(),
        amount: z.boolean().optional(),
        at: z.boolean().optional(),
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

// COUNTER ACTIVITY
//------------------------------------------------------

export const CounterActivityIncludeSchema: z.ZodType<Prisma.CounterActivityInclude> = z
    .object({
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

export const CounterActivityArgsSchema: z.ZodType<Prisma.CounterActivityDefaultArgs> = z
    .object({
        select: z.lazy(() => CounterActivitySelectSchema).optional(),
        include: z.lazy(() => CounterActivityIncludeSchema).optional(),
    })
    .strict();

export const CounterActivitySelectSchema: z.ZodType<Prisma.CounterActivitySelect> = z
    .object({
        counterId: z.boolean().optional(),
        userId: z.boolean().optional(),
        amount: z.boolean().optional(),
        at: z.boolean().optional(),
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

// COUNTER SHARE
//------------------------------------------------------

export const CounterShareIncludeSchema: z.ZodType<Prisma.CounterShareInclude> = z
    .object({
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

export const CounterShareArgsSchema: z.ZodType<Prisma.CounterShareDefaultArgs> = z
    .object({
        select: z.lazy(() => CounterShareSelectSchema).optional(),
        include: z.lazy(() => CounterShareIncludeSchema).optional(),
    })
    .strict();

export const CounterShareSelectSchema: z.ZodType<Prisma.CounterShareSelect> = z
    .object({
        id: z.boolean().optional(),
        status: z.boolean().optional(),
        counterId: z.boolean().optional(),
        userId: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        updatedAt: z.boolean().optional(),
        counter: z.union([z.boolean(), z.lazy(() => CounterArgsSchema)]).optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

// IDEMPOTENCY LOG
//------------------------------------------------------

export const IdempotencyLogSelectSchema: z.ZodType<Prisma.IdempotencyLogSelect> = z
    .object({
        key: z.boolean().optional(),
        userId: z.boolean().optional(),
        requestHash: z.boolean().optional(),
        status: z.boolean().optional(),
        responseStatus: z.boolean().optional(),
        responseBody: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        updatedAt: z.boolean().optional(),
    })
    .strict();

// REFRESH TOKEN
//------------------------------------------------------

export const RefreshTokenIncludeSchema: z.ZodType<Prisma.RefreshTokenInclude> = z
    .object({
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

export const RefreshTokenArgsSchema: z.ZodType<Prisma.RefreshTokenDefaultArgs> = z
    .object({
        select: z.lazy(() => RefreshTokenSelectSchema).optional(),
        include: z.lazy(() => RefreshTokenIncludeSchema).optional(),
    })
    .strict();

export const RefreshTokenSelectSchema: z.ZodType<Prisma.RefreshTokenSelect> = z
    .object({
        id: z.boolean().optional(),
        userId: z.boolean().optional(),
        sessionId: z.boolean().optional(),
        appVersion: z.boolean().optional(),
        expiresAt: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        rotatedAt: z.boolean().optional(),
        replacementId: z.boolean().optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

// EMAIL OTP
//------------------------------------------------------

export const EmailOtpIncludeSchema: z.ZodType<Prisma.EmailOtpInclude> = z
    .object({
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

export const EmailOtpArgsSchema: z.ZodType<Prisma.EmailOtpDefaultArgs> = z
    .object({
        select: z.lazy(() => EmailOtpSelectSchema).optional(),
        include: z.lazy(() => EmailOtpIncludeSchema).optional(),
    })
    .strict();

export const EmailOtpSelectSchema: z.ZodType<Prisma.EmailOtpSelect> = z
    .object({
        id: z.boolean().optional(),
        userId: z.boolean().optional(),
        purpose: z.boolean().optional(),
        digest: z.boolean().optional(),
        attempts: z.boolean().optional(),
        expiresAt: z.boolean().optional(),
        consumedAt: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        user: z.union([z.boolean(), z.lazy(() => UserArgsSchema)]).optional(),
    })
    .strict();

// LOGIN RATE LIMIT
//------------------------------------------------------

export const LoginRateLimitSelectSchema: z.ZodType<Prisma.LoginRateLimitSelect> = z
    .object({
        key: z.boolean().optional(),
        hits: z.boolean().optional(),
        resetAt: z.boolean().optional(),
    })
    .strict();

// USER
//------------------------------------------------------

export const UserIncludeSchema: z.ZodType<Prisma.UserInclude> = z
    .object({
        counters: z.union([z.boolean(), z.lazy(() => CounterFindManyArgsSchema)]).optional(),
        sharedCounters: z.union([z.boolean(), z.lazy(() => CounterShareFindManyArgsSchema)]).optional(),
        refreshTokens: z.union([z.boolean(), z.lazy(() => RefreshTokenFindManyArgsSchema)]).optional(),
        emailOtps: z.union([z.boolean(), z.lazy(() => EmailOtpFindManyArgsSchema)]).optional(),
        counterActivity: z.union([z.boolean(), z.lazy(() => CounterActivityFindManyArgsSchema)]).optional(),
        counterChanges: z.union([z.boolean(), z.lazy(() => CounterChangeFindManyArgsSchema)]).optional(),
        _count: z.union([z.boolean(), z.lazy(() => UserCountOutputTypeArgsSchema)]).optional(),
    })
    .strict();

export const UserArgsSchema: z.ZodType<Prisma.UserDefaultArgs> = z
    .object({
        select: z.lazy(() => UserSelectSchema).optional(),
        include: z.lazy(() => UserIncludeSchema).optional(),
    })
    .strict();

export const UserCountOutputTypeArgsSchema: z.ZodType<Prisma.UserCountOutputTypeDefaultArgs> = z
    .object({
        select: z.lazy(() => UserCountOutputTypeSelectSchema).nullish(),
    })
    .strict();

export const UserCountOutputTypeSelectSchema: z.ZodType<Prisma.UserCountOutputTypeSelect> = z
    .object({
        counters: z.boolean().optional(),
        sharedCounters: z.boolean().optional(),
        refreshTokens: z.boolean().optional(),
        emailOtps: z.boolean().optional(),
        counterActivity: z.boolean().optional(),
        counterChanges: z.boolean().optional(),
    })
    .strict();

export const UserSelectSchema: z.ZodType<Prisma.UserSelect> = z
    .object({
        id: z.boolean().optional(),
        email: z.boolean().optional(),
        username: z.boolean().optional(),
        usernameKey: z.boolean().optional(),
        password: z.boolean().optional(),
        googleSubject: z.boolean().optional(),
        appleSubject: z.boolean().optional(),
        appleRefreshToken: z.boolean().optional(),
        appleCredentialUpdatedAt: z.boolean().optional(),
        tier: z.boolean().optional(),
        emailVerifiedAt: z.boolean().optional(),
        sessionVersion: z.boolean().optional(),
        premiumExpiresAt: z.boolean().optional(),
        billingCheckedAt: z.boolean().optional(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.boolean().optional(),
        updatedAt: z.boolean().optional(),
        counters: z.union([z.boolean(), z.lazy(() => CounterFindManyArgsSchema)]).optional(),
        sharedCounters: z.union([z.boolean(), z.lazy(() => CounterShareFindManyArgsSchema)]).optional(),
        refreshTokens: z.union([z.boolean(), z.lazy(() => RefreshTokenFindManyArgsSchema)]).optional(),
        emailOtps: z.union([z.boolean(), z.lazy(() => EmailOtpFindManyArgsSchema)]).optional(),
        counterActivity: z.union([z.boolean(), z.lazy(() => CounterActivityFindManyArgsSchema)]).optional(),
        counterChanges: z.union([z.boolean(), z.lazy(() => CounterChangeFindManyArgsSchema)]).optional(),
        _count: z.union([z.boolean(), z.lazy(() => UserCountOutputTypeArgsSchema)]).optional(),
    })
    .strict();

/////////////////////////////////////////
// INPUT TYPES
/////////////////////////////////////////

export const CounterWhereInputSchema: z.ZodType<Prisma.CounterWhereInput> = z.strictObject({
    AND: z.union([z.lazy(() => CounterWhereInputSchema), z.lazy(() => CounterWhereInputSchema).array()]).optional(),
    OR: z
        .lazy(() => CounterWhereInputSchema)
        .array()
        .optional(),
    NOT: z.union([z.lazy(() => CounterWhereInputSchema), z.lazy(() => CounterWhereInputSchema).array()]).optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    title: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    count: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    increment: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    metric: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    goal: z
        .union([
            z.lazy(() => DecimalNullableFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    type: z.union([z.lazy(() => EnumCounterTypeFilterSchema), z.lazy(() => CounterTypeSchema)]).optional(),
    inviteCode: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    resetInterval: z
        .union([z.lazy(() => EnumResetIntervalNullableFilterSchema), z.lazy(() => ResetIntervalSchema)])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    owner: z.union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)]).optional(),
    shares: z.lazy(() => CounterShareListRelationFilterSchema).optional(),
    activity: z.lazy(() => CounterActivityListRelationFilterSchema).optional(),
    changes: z.lazy(() => CounterChangeListRelationFilterSchema).optional(),
});

export const CounterOrderByWithRelationInputSchema: z.ZodType<Prisma.CounterOrderByWithRelationInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    title: z.lazy(() => SortOrderSchema).optional(),
    count: z.lazy(() => SortOrderSchema).optional(),
    increment: z.lazy(() => SortOrderSchema).optional(),
    metric: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    goal: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    color: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    type: z.lazy(() => SortOrderSchema).optional(),
    inviteCode: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    resetInterval: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    resetZone: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    resetWeekday: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    resetMonthDay: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    resetMinute: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    periodStart: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    userId: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
    owner: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    shares: z.lazy(() => CounterShareOrderByRelationAggregateInputSchema).optional(),
    activity: z.lazy(() => CounterActivityOrderByRelationAggregateInputSchema).optional(),
    changes: z.lazy(() => CounterChangeOrderByRelationAggregateInputSchema).optional(),
});

export const CounterWhereUniqueInputSchema: z.ZodType<Prisma.CounterWhereUniqueInput> = z
    .union([
        z.object({
            id: z.uuid(),
            inviteCode: z.string(),
        }),
        z.object({
            id: z.uuid(),
        }),
        z.object({
            inviteCode: z.string(),
        }),
    ])
    .and(
        z.strictObject({
            id: z.uuid().optional(),
            inviteCode: z.string().optional(),
            AND: z
                .union([z.lazy(() => CounterWhereInputSchema), z.lazy(() => CounterWhereInputSchema).array()])
                .optional(),
            OR: z
                .lazy(() => CounterWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([z.lazy(() => CounterWhereInputSchema), z.lazy(() => CounterWhereInputSchema).array()])
                .optional(),
            title: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
            count: z
                .union([
                    z.lazy(() => DecimalFilterSchema),
                    z
                        .union([
                            z.number(),
                            z.string(),
                            z.instanceof(Decimal),
                            z.instanceof(Prisma.Decimal),
                            DecimalJsLikeSchema,
                        ])
                        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                ])
                .optional(),
            increment: z
                .union([
                    z.lazy(() => DecimalFilterSchema),
                    z
                        .union([
                            z.number(),
                            z.string(),
                            z.instanceof(Decimal),
                            z.instanceof(Prisma.Decimal),
                            DecimalJsLikeSchema,
                        ])
                        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                ])
                .optional(),
            metric: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            goal: z
                .union([
                    z.lazy(() => DecimalNullableFilterSchema),
                    z
                        .union([
                            z.number(),
                            z.string(),
                            z.instanceof(Decimal),
                            z.instanceof(Prisma.Decimal),
                            DecimalJsLikeSchema,
                        ])
                        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                ])
                .optional()
                .nullable(),
            color: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            type: z.union([z.lazy(() => EnumCounterTypeFilterSchema), z.lazy(() => CounterTypeSchema)]).optional(),
            resetInterval: z
                .union([z.lazy(() => EnumResetIntervalNullableFilterSchema), z.lazy(() => ResetIntervalSchema)])
                .optional()
                .nullable(),
            resetZone: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            resetWeekday: z
                .union([z.lazy(() => IntNullableFilterSchema), z.number().int()])
                .optional()
                .nullable(),
            resetMonthDay: z
                .union([z.lazy(() => IntNullableFilterSchema), z.number().int()])
                .optional()
                .nullable(),
            resetMinute: z
                .union([z.lazy(() => IntNullableFilterSchema), z.number().int()])
                .optional()
                .nullable(),
            periodStart: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            owner: z
                .union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional(),
            shares: z.lazy(() => CounterShareListRelationFilterSchema).optional(),
            activity: z.lazy(() => CounterActivityListRelationFilterSchema).optional(),
            changes: z.lazy(() => CounterChangeListRelationFilterSchema).optional(),
        }),
    );

export const CounterOrderByWithAggregationInputSchema: z.ZodType<Prisma.CounterOrderByWithAggregationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        title: z.lazy(() => SortOrderSchema).optional(),
        count: z.lazy(() => SortOrderSchema).optional(),
        increment: z.lazy(() => SortOrderSchema).optional(),
        metric: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        goal: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        color: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        type: z.lazy(() => SortOrderSchema).optional(),
        inviteCode: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        resetInterval: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        resetZone: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        resetWeekday: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        resetMonthDay: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        resetMinute: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        periodStart: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => CounterCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => CounterAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => CounterMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => CounterMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => CounterSumOrderByAggregateInputSchema).optional(),
    });

export const CounterScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.CounterScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => CounterScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => CounterScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => CounterScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        title: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        count: z
            .union([
                z.lazy(() => DecimalWithAggregatesFilterSchema),
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            ])
            .optional(),
        increment: z
            .union([
                z.lazy(() => DecimalWithAggregatesFilterSchema),
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            ])
            .optional(),
        metric: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        goal: z
            .union([
                z.lazy(() => DecimalNullableWithAggregatesFilterSchema),
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => EnumCounterTypeWithAggregatesFilterSchema), z.lazy(() => CounterTypeSchema)])
            .optional(),
        inviteCode: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => EnumResetIntervalNullableWithAggregatesFilterSchema),
                z.lazy(() => ResetIntervalSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.lazy(() => IntNullableWithAggregatesFilterSchema), z.number()])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.lazy(() => IntNullableWithAggregatesFilterSchema), z.number()])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.lazy(() => IntNullableWithAggregatesFilterSchema), z.number()])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        updatedAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const CounterChangeWhereInputSchema: z.ZodType<Prisma.CounterChangeWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => CounterChangeWhereInputSchema), z.lazy(() => CounterChangeWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => CounterChangeWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => CounterChangeWhereInputSchema), z.lazy(() => CounterChangeWhereInputSchema).array()])
        .optional(),
    id: z.union([z.lazy(() => BigIntFilterSchema), z.bigint()]).optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z
        .union([z.lazy(() => UuidNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    amount: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    counter: z
        .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
        .optional(),
    user: z
        .union([z.lazy(() => UserNullableScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
        .optional()
        .nullable(),
});

export const CounterChangeOrderByWithRelationInputSchema: z.ZodType<Prisma.CounterChangeOrderByWithRelationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
        counter: z.lazy(() => CounterOrderByWithRelationInputSchema).optional(),
        user: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    });

export const CounterChangeWhereUniqueInputSchema: z.ZodType<Prisma.CounterChangeWhereUniqueInput> = z
    .object({
        id: z.bigint(),
    })
    .and(
        z.strictObject({
            id: z.bigint().optional(),
            AND: z
                .union([
                    z.lazy(() => CounterChangeWhereInputSchema),
                    z.lazy(() => CounterChangeWhereInputSchema).array(),
                ])
                .optional(),
            OR: z
                .lazy(() => CounterChangeWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([
                    z.lazy(() => CounterChangeWhereInputSchema),
                    z.lazy(() => CounterChangeWhereInputSchema).array(),
                ])
                .optional(),
            counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
            userId: z
                .union([z.lazy(() => UuidNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            amount: z
                .union([
                    z.lazy(() => DecimalFilterSchema),
                    z
                        .union([
                            z.number(),
                            z.string(),
                            z.instanceof(Decimal),
                            z.instanceof(Prisma.Decimal),
                            DecimalJsLikeSchema,
                        ])
                        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                ])
                .optional(),
            at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            counter: z
                .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
                .optional(),
            user: z
                .union([z.lazy(() => UserNullableScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional()
                .nullable(),
        }),
    );

export const CounterChangeOrderByWithAggregationInputSchema: z.ZodType<Prisma.CounterChangeOrderByWithAggregationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => CounterChangeCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => CounterChangeAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => CounterChangeMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => CounterChangeMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => CounterChangeSumOrderByAggregateInputSchema).optional(),
    });

export const CounterChangeScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.CounterChangeScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => CounterChangeScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterChangeScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => CounterChangeScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => CounterChangeScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterChangeScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => BigIntWithAggregatesFilterSchema), z.bigint()]).optional(),
        counterId: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z
            .union([z.lazy(() => UuidNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        amount: z
            .union([
                z.lazy(() => DecimalWithAggregatesFilterSchema),
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            ])
            .optional(),
        at: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const CounterActivityWhereInputSchema: z.ZodType<Prisma.CounterActivityWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => CounterActivityWhereInputSchema), z.lazy(() => CounterActivityWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => CounterActivityWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => CounterActivityWhereInputSchema), z.lazy(() => CounterActivityWhereInputSchema).array()])
        .optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    amount: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    counter: z
        .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
        .optional(),
    user: z.union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)]).optional(),
});

export const CounterActivityOrderByWithRelationInputSchema: z.ZodType<Prisma.CounterActivityOrderByWithRelationInput> =
    z.strictObject({
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
        counter: z.lazy(() => CounterOrderByWithRelationInputSchema).optional(),
        user: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    });

export const CounterActivityWhereUniqueInputSchema: z.ZodType<Prisma.CounterActivityWhereUniqueInput> = z
    .object({
        counterId_userId: z.lazy(() => CounterActivityCounterIdUserIdCompoundUniqueInputSchema),
    })
    .and(
        z.strictObject({
            counterId_userId: z.lazy(() => CounterActivityCounterIdUserIdCompoundUniqueInputSchema).optional(),
            AND: z
                .union([
                    z.lazy(() => CounterActivityWhereInputSchema),
                    z.lazy(() => CounterActivityWhereInputSchema).array(),
                ])
                .optional(),
            OR: z
                .lazy(() => CounterActivityWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([
                    z.lazy(() => CounterActivityWhereInputSchema),
                    z.lazy(() => CounterActivityWhereInputSchema).array(),
                ])
                .optional(),
            counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            amount: z
                .union([
                    z.lazy(() => DecimalFilterSchema),
                    z
                        .union([
                            z.number(),
                            z.string(),
                            z.instanceof(Decimal),
                            z.instanceof(Prisma.Decimal),
                            DecimalJsLikeSchema,
                        ])
                        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                ])
                .optional(),
            at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            counter: z
                .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
                .optional(),
            user: z
                .union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional(),
        }),
    );

export const CounterActivityOrderByWithAggregationInputSchema: z.ZodType<Prisma.CounterActivityOrderByWithAggregationInput> =
    z.strictObject({
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => CounterActivityCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => CounterActivityAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => CounterActivityMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => CounterActivityMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => CounterActivitySumOrderByAggregateInputSchema).optional(),
    });

export const CounterActivityScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.CounterActivityScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => CounterActivityScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterActivityScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => CounterActivityScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => CounterActivityScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterActivityScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        counterId: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        amount: z
            .union([
                z.lazy(() => DecimalWithAggregatesFilterSchema),
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            ])
            .optional(),
        at: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const CounterShareWhereInputSchema: z.ZodType<Prisma.CounterShareWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => CounterShareWhereInputSchema), z.lazy(() => CounterShareWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => CounterShareWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => CounterShareWhereInputSchema), z.lazy(() => CounterShareWhereInputSchema).array()])
        .optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    status: z.union([z.lazy(() => EnumShareStatusFilterSchema), z.lazy(() => ShareStatusSchema)]).optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    counter: z
        .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
        .optional(),
    user: z.union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)]).optional(),
});

export const CounterShareOrderByWithRelationInputSchema: z.ZodType<Prisma.CounterShareOrderByWithRelationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
        counter: z.lazy(() => CounterOrderByWithRelationInputSchema).optional(),
        user: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    });

export const CounterShareWhereUniqueInputSchema: z.ZodType<Prisma.CounterShareWhereUniqueInput> = z
    .union([
        z.object({
            id: z.uuid(),
            counterId_userId: z.lazy(() => CounterShareCounterIdUserIdCompoundUniqueInputSchema),
        }),
        z.object({
            id: z.uuid(),
        }),
        z.object({
            counterId_userId: z.lazy(() => CounterShareCounterIdUserIdCompoundUniqueInputSchema),
        }),
    ])
    .and(
        z.strictObject({
            id: z.uuid().optional(),
            counterId_userId: z.lazy(() => CounterShareCounterIdUserIdCompoundUniqueInputSchema).optional(),
            AND: z
                .union([z.lazy(() => CounterShareWhereInputSchema), z.lazy(() => CounterShareWhereInputSchema).array()])
                .optional(),
            OR: z
                .lazy(() => CounterShareWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([z.lazy(() => CounterShareWhereInputSchema), z.lazy(() => CounterShareWhereInputSchema).array()])
                .optional(),
            status: z.union([z.lazy(() => EnumShareStatusFilterSchema), z.lazy(() => ShareStatusSchema)]).optional(),
            counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            counter: z
                .union([z.lazy(() => CounterScalarRelationFilterSchema), z.lazy(() => CounterWhereInputSchema)])
                .optional(),
            user: z
                .union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional(),
        }),
    );

export const CounterShareOrderByWithAggregationInputSchema: z.ZodType<Prisma.CounterShareOrderByWithAggregationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => CounterShareCountOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => CounterShareMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => CounterShareMinOrderByAggregateInputSchema).optional(),
    });

export const CounterShareScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.CounterShareScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => CounterShareScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterShareScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => CounterShareScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => CounterShareScalarWhereWithAggregatesInputSchema),
                z.lazy(() => CounterShareScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        status: z
            .union([z.lazy(() => EnumShareStatusWithAggregatesFilterSchema), z.lazy(() => ShareStatusSchema)])
            .optional(),
        counterId: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        updatedAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const IdempotencyLogWhereInputSchema: z.ZodType<Prisma.IdempotencyLogWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => IdempotencyLogWhereInputSchema), z.lazy(() => IdempotencyLogWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => IdempotencyLogWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => IdempotencyLogWhereInputSchema), z.lazy(() => IdempotencyLogWhereInputSchema).array()])
        .optional(),
    key: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    requestHash: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    status: z
        .union([z.lazy(() => EnumIdempotencyStatusFilterSchema), z.lazy(() => IdempotencyStatusSchema)])
        .optional(),
    responseStatus: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    responseBody: z.lazy(() => JsonNullableFilterSchema).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const IdempotencyLogOrderByWithRelationInputSchema: z.ZodType<Prisma.IdempotencyLogOrderByWithRelationInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        requestHash: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        responseStatus: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        responseBody: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const IdempotencyLogWhereUniqueInputSchema: z.ZodType<Prisma.IdempotencyLogWhereUniqueInput> = z
    .object({
        key: z.string(),
    })
    .and(
        z.strictObject({
            key: z.string().optional(),
            AND: z
                .union([
                    z.lazy(() => IdempotencyLogWhereInputSchema),
                    z.lazy(() => IdempotencyLogWhereInputSchema).array(),
                ])
                .optional(),
            OR: z
                .lazy(() => IdempotencyLogWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([
                    z.lazy(() => IdempotencyLogWhereInputSchema),
                    z.lazy(() => IdempotencyLogWhereInputSchema).array(),
                ])
                .optional(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            requestHash: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            status: z
                .union([z.lazy(() => EnumIdempotencyStatusFilterSchema), z.lazy(() => IdempotencyStatusSchema)])
                .optional(),
            responseStatus: z
                .union([z.lazy(() => IntNullableFilterSchema), z.number().int()])
                .optional()
                .nullable(),
            responseBody: z.lazy(() => JsonNullableFilterSchema).optional(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
        }),
    );

export const IdempotencyLogOrderByWithAggregationInputSchema: z.ZodType<Prisma.IdempotencyLogOrderByWithAggregationInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        requestHash: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        responseStatus: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        responseBody: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => IdempotencyLogCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => IdempotencyLogAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => IdempotencyLogMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => IdempotencyLogMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => IdempotencyLogSumOrderByAggregateInputSchema).optional(),
    });

export const IdempotencyLogScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.IdempotencyLogScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => IdempotencyLogScalarWhereWithAggregatesInputSchema),
                z.lazy(() => IdempotencyLogScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => IdempotencyLogScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => IdempotencyLogScalarWhereWithAggregatesInputSchema),
                z.lazy(() => IdempotencyLogScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        key: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        requestHash: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        status: z
            .union([
                z.lazy(() => EnumIdempotencyStatusWithAggregatesFilterSchema),
                z.lazy(() => IdempotencyStatusSchema),
            ])
            .optional(),
        responseStatus: z
            .union([z.lazy(() => IntNullableWithAggregatesFilterSchema), z.number()])
            .optional()
            .nullable(),
        responseBody: z.lazy(() => JsonNullableWithAggregatesFilterSchema).optional(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        updatedAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const RefreshTokenWhereInputSchema: z.ZodType<Prisma.RefreshTokenWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => RefreshTokenWhereInputSchema), z.lazy(() => RefreshTokenWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => RefreshTokenWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => RefreshTokenWhereInputSchema), z.lazy(() => RefreshTokenWhereInputSchema).array()])
        .optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    sessionId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    appVersion: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    rotatedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    replacementId: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    user: z.union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)]).optional(),
});

export const RefreshTokenOrderByWithRelationInputSchema: z.ZodType<Prisma.RefreshTokenOrderByWithRelationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        sessionId: z.lazy(() => SortOrderSchema).optional(),
        appVersion: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        rotatedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        replacementId: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        user: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    });

export const RefreshTokenWhereUniqueInputSchema: z.ZodType<Prisma.RefreshTokenWhereUniqueInput> = z
    .object({
        id: z.uuid(),
    })
    .and(
        z.strictObject({
            id: z.uuid().optional(),
            AND: z
                .union([z.lazy(() => RefreshTokenWhereInputSchema), z.lazy(() => RefreshTokenWhereInputSchema).array()])
                .optional(),
            OR: z
                .lazy(() => RefreshTokenWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([z.lazy(() => RefreshTokenWhereInputSchema), z.lazy(() => RefreshTokenWhereInputSchema).array()])
                .optional(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            sessionId: z.union([z.lazy(() => UuidFilterSchema), z.uuid()]).optional(),
            appVersion: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            rotatedAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            replacementId: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            user: z
                .union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional(),
        }),
    );

export const RefreshTokenOrderByWithAggregationInputSchema: z.ZodType<Prisma.RefreshTokenOrderByWithAggregationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        sessionId: z.lazy(() => SortOrderSchema).optional(),
        appVersion: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        rotatedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        replacementId: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        _count: z.lazy(() => RefreshTokenCountOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => RefreshTokenMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => RefreshTokenMinOrderByAggregateInputSchema).optional(),
    });

export const RefreshTokenScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.RefreshTokenScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => RefreshTokenScalarWhereWithAggregatesInputSchema),
                z.lazy(() => RefreshTokenScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => RefreshTokenScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => RefreshTokenScalarWhereWithAggregatesInputSchema),
                z.lazy(() => RefreshTokenScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        sessionId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        appVersion: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        expiresAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        rotatedAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
    });

export const EmailOtpWhereInputSchema: z.ZodType<Prisma.EmailOtpWhereInput> = z.strictObject({
    AND: z.union([z.lazy(() => EmailOtpWhereInputSchema), z.lazy(() => EmailOtpWhereInputSchema).array()]).optional(),
    OR: z
        .lazy(() => EmailOtpWhereInputSchema)
        .array()
        .optional(),
    NOT: z.union([z.lazy(() => EmailOtpWhereInputSchema), z.lazy(() => EmailOtpWhereInputSchema).array()]).optional(),
    id: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    purpose: z.union([z.lazy(() => EnumEmailOtpPurposeFilterSchema), z.lazy(() => EmailOtpPurposeSchema)]).optional(),
    digest: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    attempts: z.union([z.lazy(() => IntFilterSchema), z.number()]).optional(),
    expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    consumedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    user: z.union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)]).optional(),
});

export const EmailOtpOrderByWithRelationInputSchema: z.ZodType<Prisma.EmailOtpOrderByWithRelationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        purpose: z.lazy(() => SortOrderSchema).optional(),
        digest: z.lazy(() => SortOrderSchema).optional(),
        attempts: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        consumedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        user: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
    });

export const EmailOtpWhereUniqueInputSchema: z.ZodType<Prisma.EmailOtpWhereUniqueInput> = z
    .union([
        z.object({
            id: z.uuid(),
            userId_purpose: z.lazy(() => EmailOtpUserIdPurposeCompoundUniqueInputSchema),
        }),
        z.object({
            id: z.uuid(),
        }),
        z.object({
            userId_purpose: z.lazy(() => EmailOtpUserIdPurposeCompoundUniqueInputSchema),
        }),
    ])
    .and(
        z.strictObject({
            id: z.uuid().optional(),
            userId_purpose: z.lazy(() => EmailOtpUserIdPurposeCompoundUniqueInputSchema).optional(),
            AND: z
                .union([z.lazy(() => EmailOtpWhereInputSchema), z.lazy(() => EmailOtpWhereInputSchema).array()])
                .optional(),
            OR: z
                .lazy(() => EmailOtpWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([z.lazy(() => EmailOtpWhereInputSchema), z.lazy(() => EmailOtpWhereInputSchema).array()])
                .optional(),
            userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
            purpose: z
                .union([z.lazy(() => EnumEmailOtpPurposeFilterSchema), z.lazy(() => EmailOtpPurposeSchema)])
                .optional(),
            digest: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
            attempts: z.union([z.lazy(() => IntFilterSchema), z.number().int()]).optional(),
            expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            consumedAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            user: z
                .union([z.lazy(() => UserScalarRelationFilterSchema), z.lazy(() => UserWhereInputSchema)])
                .optional(),
        }),
    );

export const EmailOtpOrderByWithAggregationInputSchema: z.ZodType<Prisma.EmailOtpOrderByWithAggregationInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        purpose: z.lazy(() => SortOrderSchema).optional(),
        digest: z.lazy(() => SortOrderSchema).optional(),
        attempts: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        consumedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => EmailOtpCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => EmailOtpAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => EmailOtpMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => EmailOtpMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => EmailOtpSumOrderByAggregateInputSchema).optional(),
    });

export const EmailOtpScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.EmailOtpScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => EmailOtpScalarWhereWithAggregatesInputSchema),
                z.lazy(() => EmailOtpScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => EmailOtpScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => EmailOtpScalarWhereWithAggregatesInputSchema),
                z.lazy(() => EmailOtpScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        userId: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        purpose: z
            .union([z.lazy(() => EnumEmailOtpPurposeWithAggregatesFilterSchema), z.lazy(() => EmailOtpPurposeSchema)])
            .optional(),
        digest: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        attempts: z.union([z.lazy(() => IntWithAggregatesFilterSchema), z.number()]).optional(),
        expiresAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        consumedAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const LoginRateLimitWhereInputSchema: z.ZodType<Prisma.LoginRateLimitWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => LoginRateLimitWhereInputSchema), z.lazy(() => LoginRateLimitWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => LoginRateLimitWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => LoginRateLimitWhereInputSchema), z.lazy(() => LoginRateLimitWhereInputSchema).array()])
        .optional(),
    key: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    hits: z.union([z.lazy(() => IntFilterSchema), z.number()]).optional(),
    resetAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const LoginRateLimitOrderByWithRelationInputSchema: z.ZodType<Prisma.LoginRateLimitOrderByWithRelationInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        hits: z.lazy(() => SortOrderSchema).optional(),
        resetAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const LoginRateLimitWhereUniqueInputSchema: z.ZodType<Prisma.LoginRateLimitWhereUniqueInput> = z
    .object({
        key: z.string(),
    })
    .and(
        z.strictObject({
            key: z.string().optional(),
            AND: z
                .union([
                    z.lazy(() => LoginRateLimitWhereInputSchema),
                    z.lazy(() => LoginRateLimitWhereInputSchema).array(),
                ])
                .optional(),
            OR: z
                .lazy(() => LoginRateLimitWhereInputSchema)
                .array()
                .optional(),
            NOT: z
                .union([
                    z.lazy(() => LoginRateLimitWhereInputSchema),
                    z.lazy(() => LoginRateLimitWhereInputSchema).array(),
                ])
                .optional(),
            hits: z.union([z.lazy(() => IntFilterSchema), z.number().int()]).optional(),
            resetAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
        }),
    );

export const LoginRateLimitOrderByWithAggregationInputSchema: z.ZodType<Prisma.LoginRateLimitOrderByWithAggregationInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        hits: z.lazy(() => SortOrderSchema).optional(),
        resetAt: z.lazy(() => SortOrderSchema).optional(),
        _count: z.lazy(() => LoginRateLimitCountOrderByAggregateInputSchema).optional(),
        _avg: z.lazy(() => LoginRateLimitAvgOrderByAggregateInputSchema).optional(),
        _max: z.lazy(() => LoginRateLimitMaxOrderByAggregateInputSchema).optional(),
        _min: z.lazy(() => LoginRateLimitMinOrderByAggregateInputSchema).optional(),
        _sum: z.lazy(() => LoginRateLimitSumOrderByAggregateInputSchema).optional(),
    });

export const LoginRateLimitScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.LoginRateLimitScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => LoginRateLimitScalarWhereWithAggregatesInputSchema),
                z.lazy(() => LoginRateLimitScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => LoginRateLimitScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => LoginRateLimitScalarWhereWithAggregatesInputSchema),
                z.lazy(() => LoginRateLimitScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        key: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        hits: z.union([z.lazy(() => IntWithAggregatesFilterSchema), z.number()]).optional(),
        resetAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const UserWhereInputSchema: z.ZodType<Prisma.UserWhereInput> = z.strictObject({
    AND: z.union([z.lazy(() => UserWhereInputSchema), z.lazy(() => UserWhereInputSchema).array()]).optional(),
    OR: z
        .lazy(() => UserWhereInputSchema)
        .array()
        .optional(),
    NOT: z.union([z.lazy(() => UserWhereInputSchema), z.lazy(() => UserWhereInputSchema).array()]).optional(),
    id: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    email: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    username: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    password: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    tier: z.union([z.lazy(() => EnumUserTierFilterSchema), z.lazy(() => UserTierSchema)]).optional(),
    emailVerifiedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.lazy(() => IntFilterSchema), z.number()]).optional(),
    premiumExpiresAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.lazy(() => BoolFilterSchema), z.boolean()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    counters: z.lazy(() => CounterListRelationFilterSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareListRelationFilterSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenListRelationFilterSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpListRelationFilterSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityListRelationFilterSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeListRelationFilterSchema).optional(),
});

export const UserOrderByWithRelationInputSchema: z.ZodType<Prisma.UserOrderByWithRelationInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    email: z.lazy(() => SortOrderSchema).optional(),
    username: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    usernameKey: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    password: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    googleSubject: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleSubject: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleRefreshToken: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleCredentialUpdatedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    tier: z.lazy(() => SortOrderSchema).optional(),
    emailVerifiedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
    premiumExpiresAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    billingCheckedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    billingSandbox: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
    counters: z.lazy(() => CounterOrderByRelationAggregateInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareOrderByRelationAggregateInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenOrderByRelationAggregateInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpOrderByRelationAggregateInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityOrderByRelationAggregateInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeOrderByRelationAggregateInputSchema).optional(),
});

export const UserWhereUniqueInputSchema: z.ZodType<Prisma.UserWhereUniqueInput> = z
    .union([
        z.object({
            id: z.uuid(),
            email: z.string(),
            usernameKey: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            usernameKey: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            usernameKey: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            usernameKey: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            email: z.string(),
        }),
        z.object({
            id: z.uuid(),
            usernameKey: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            usernameKey: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            usernameKey: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            usernameKey: z.string(),
        }),
        z.object({
            id: z.uuid(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            googleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
            appleSubject: z.string(),
        }),
        z.object({
            id: z.uuid(),
        }),
        z.object({
            email: z.string(),
            usernameKey: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
            usernameKey: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
            usernameKey: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
            usernameKey: z.string(),
        }),
        z.object({
            email: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            email: z.string(),
        }),
        z.object({
            usernameKey: z.string(),
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            usernameKey: z.string(),
            googleSubject: z.string(),
        }),
        z.object({
            usernameKey: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            usernameKey: z.string(),
        }),
        z.object({
            googleSubject: z.string(),
            appleSubject: z.string(),
        }),
        z.object({
            googleSubject: z.string(),
        }),
        z.object({
            appleSubject: z.string(),
        }),
    ])
    .and(
        z.strictObject({
            id: z.uuid().optional(),
            email: z.string().optional(),
            usernameKey: z.string().optional(),
            googleSubject: z.string().optional(),
            appleSubject: z.string().optional(),
            AND: z.union([z.lazy(() => UserWhereInputSchema), z.lazy(() => UserWhereInputSchema).array()]).optional(),
            OR: z
                .lazy(() => UserWhereInputSchema)
                .array()
                .optional(),
            NOT: z.union([z.lazy(() => UserWhereInputSchema), z.lazy(() => UserWhereInputSchema).array()]).optional(),
            username: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            password: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            appleRefreshToken: z
                .union([z.lazy(() => StringNullableFilterSchema), z.string()])
                .optional()
                .nullable(),
            appleCredentialUpdatedAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            tier: z.union([z.lazy(() => EnumUserTierFilterSchema), z.lazy(() => UserTierSchema)]).optional(),
            emailVerifiedAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            sessionVersion: z.union([z.lazy(() => IntFilterSchema), z.number().int()]).optional(),
            premiumExpiresAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            billingCheckedAt: z
                .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
                .optional()
                .nullable(),
            billingSandbox: z.union([z.lazy(() => BoolFilterSchema), z.boolean()]).optional(),
            createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
            counters: z.lazy(() => CounterListRelationFilterSchema).optional(),
            sharedCounters: z.lazy(() => CounterShareListRelationFilterSchema).optional(),
            refreshTokens: z.lazy(() => RefreshTokenListRelationFilterSchema).optional(),
            emailOtps: z.lazy(() => EmailOtpListRelationFilterSchema).optional(),
            counterActivity: z.lazy(() => CounterActivityListRelationFilterSchema).optional(),
            counterChanges: z.lazy(() => CounterChangeListRelationFilterSchema).optional(),
        }),
    );

export const UserOrderByWithAggregationInputSchema: z.ZodType<Prisma.UserOrderByWithAggregationInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    email: z.lazy(() => SortOrderSchema).optional(),
    username: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    usernameKey: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    password: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    googleSubject: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleSubject: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleRefreshToken: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    appleCredentialUpdatedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    tier: z.lazy(() => SortOrderSchema).optional(),
    emailVerifiedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
    premiumExpiresAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    billingCheckedAt: z.union([z.lazy(() => SortOrderSchema), z.lazy(() => SortOrderInputSchema)]).optional(),
    billingSandbox: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
    _count: z.lazy(() => UserCountOrderByAggregateInputSchema).optional(),
    _avg: z.lazy(() => UserAvgOrderByAggregateInputSchema).optional(),
    _max: z.lazy(() => UserMaxOrderByAggregateInputSchema).optional(),
    _min: z.lazy(() => UserMinOrderByAggregateInputSchema).optional(),
    _sum: z.lazy(() => UserSumOrderByAggregateInputSchema).optional(),
});

export const UserScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.UserScalarWhereWithAggregatesInput> =
    z.strictObject({
        AND: z
            .union([
                z.lazy(() => UserScalarWhereWithAggregatesInputSchema),
                z.lazy(() => UserScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        OR: z
            .lazy(() => UserScalarWhereWithAggregatesInputSchema)
            .array()
            .optional(),
        NOT: z
            .union([
                z.lazy(() => UserScalarWhereWithAggregatesInputSchema),
                z.lazy(() => UserScalarWhereWithAggregatesInputSchema).array(),
            ])
            .optional(),
        id: z.union([z.lazy(() => UuidWithAggregatesFilterSchema), z.string()]).optional(),
        email: z.union([z.lazy(() => StringWithAggregatesFilterSchema), z.string()]).optional(),
        username: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        password: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.lazy(() => StringNullableWithAggregatesFilterSchema), z.string()])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        tier: z.union([z.lazy(() => EnumUserTierWithAggregatesFilterSchema), z.lazy(() => UserTierSchema)]).optional(),
        emailVerifiedAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.lazy(() => IntWithAggregatesFilterSchema), z.number()]).optional(),
        premiumExpiresAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.lazy(() => DateTimeNullableWithAggregatesFilterSchema), z.coerce.date()])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.lazy(() => BoolWithAggregatesFilterSchema), z.boolean()]).optional(),
        createdAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
        updatedAt: z.union([z.lazy(() => DateTimeWithAggregatesFilterSchema), z.coerce.date()]).optional(),
    });

export const CounterCreateInputSchema: z.ZodType<Prisma.CounterCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    owner: z.lazy(() => UserCreateNestedOneWithoutCountersInputSchema),
    shares: z.lazy(() => CounterShareCreateNestedManyWithoutCounterInputSchema).optional(),
    activity: z.lazy(() => CounterActivityCreateNestedManyWithoutCounterInputSchema).optional(),
    changes: z.lazy(() => CounterChangeCreateNestedManyWithoutCounterInputSchema).optional(),
});

export const CounterUncheckedCreateInputSchema: z.ZodType<Prisma.CounterUncheckedCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    userId: z.string(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    shares: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    activity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    changes: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
});

export const CounterUpdateInputSchema: z.ZodType<Prisma.CounterUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    owner: z.lazy(() => UserUpdateOneRequiredWithoutCountersNestedInputSchema).optional(),
    shares: z.lazy(() => CounterShareUpdateManyWithoutCounterNestedInputSchema).optional(),
    activity: z.lazy(() => CounterActivityUpdateManyWithoutCounterNestedInputSchema).optional(),
    changes: z.lazy(() => CounterChangeUpdateManyWithoutCounterNestedInputSchema).optional(),
});

export const CounterUncheckedUpdateInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    shares: z.lazy(() => CounterShareUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    activity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    changes: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
});

export const CounterCreateManyInputSchema: z.ZodType<Prisma.CounterCreateManyInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    userId: z.string(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const CounterUpdateManyMutationInputSchema: z.ZodType<Prisma.CounterUpdateManyMutationInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const CounterUncheckedUpdateManyInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateManyInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const CounterChangeCreateInputSchema: z.ZodType<Prisma.CounterChangeCreateInput> = z.strictObject({
    id: z.bigint().optional(),
    amount: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
    at: z.coerce.date(),
    counter: z.lazy(() => CounterCreateNestedOneWithoutChangesInputSchema),
    user: z.lazy(() => UserCreateNestedOneWithoutCounterChangesInputSchema).optional(),
});

export const CounterChangeUncheckedCreateInputSchema: z.ZodType<Prisma.CounterChangeUncheckedCreateInput> =
    z.strictObject({
        id: z.bigint().optional(),
        counterId: z.string(),
        userId: z.string().optional().nullable(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
    });

export const CounterChangeUpdateInputSchema: z.ZodType<Prisma.CounterChangeUpdateInput> = z.strictObject({
    id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
    amount: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counter: z.lazy(() => CounterUpdateOneRequiredWithoutChangesNestedInputSchema).optional(),
    user: z.lazy(() => UserUpdateOneWithoutCounterChangesNestedInputSchema).optional(),
});

export const CounterChangeUncheckedUpdateInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeCreateManyInputSchema: z.ZodType<Prisma.CounterChangeCreateManyInput> = z.strictObject({
    id: z.bigint().optional(),
    counterId: z.string(),
    userId: z.string().optional().nullable(),
    amount: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
    at: z.coerce.date(),
});

export const CounterChangeUpdateManyMutationInputSchema: z.ZodType<Prisma.CounterChangeUpdateManyMutationInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeUncheckedUpdateManyInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateManyInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityCreateInputSchema: z.ZodType<Prisma.CounterActivityCreateInput> = z.strictObject({
    amount: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
    at: z.coerce.date().optional(),
    counter: z.lazy(() => CounterCreateNestedOneWithoutActivityInputSchema),
    user: z.lazy(() => UserCreateNestedOneWithoutCounterActivityInputSchema),
});

export const CounterActivityUncheckedCreateInputSchema: z.ZodType<Prisma.CounterActivityUncheckedCreateInput> =
    z.strictObject({
        counterId: z.string(),
        userId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
    });

export const CounterActivityUpdateInputSchema: z.ZodType<Prisma.CounterActivityUpdateInput> = z.strictObject({
    amount: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counter: z.lazy(() => CounterUpdateOneRequiredWithoutActivityNestedInputSchema).optional(),
    user: z.lazy(() => UserUpdateOneRequiredWithoutCounterActivityNestedInputSchema).optional(),
});

export const CounterActivityUncheckedUpdateInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateInput> =
    z.strictObject({
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityCreateManyInputSchema: z.ZodType<Prisma.CounterActivityCreateManyInput> = z.strictObject({
    counterId: z.string(),
    userId: z.string(),
    amount: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
    at: z.coerce.date().optional(),
});

export const CounterActivityUpdateManyMutationInputSchema: z.ZodType<Prisma.CounterActivityUpdateManyMutationInput> =
    z.strictObject({
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityUncheckedUpdateManyInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateManyInput> =
    z.strictObject({
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareCreateInputSchema: z.ZodType<Prisma.CounterShareCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    status: z.lazy(() => ShareStatusSchema).optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    counter: z.lazy(() => CounterCreateNestedOneWithoutSharesInputSchema),
    user: z.lazy(() => UserCreateNestedOneWithoutSharedCountersInputSchema),
});

export const CounterShareUncheckedCreateInputSchema: z.ZodType<Prisma.CounterShareUncheckedCreateInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        counterId: z.string(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
    });

export const CounterShareUpdateInputSchema: z.ZodType<Prisma.CounterShareUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    status: z
        .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
        .optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counter: z.lazy(() => CounterUpdateOneRequiredWithoutSharesNestedInputSchema).optional(),
    user: z.lazy(() => UserUpdateOneRequiredWithoutSharedCountersNestedInputSchema).optional(),
});

export const CounterShareUncheckedUpdateInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareCreateManyInputSchema: z.ZodType<Prisma.CounterShareCreateManyInput> = z.strictObject({
    id: z.uuid().optional(),
    status: z.lazy(() => ShareStatusSchema).optional(),
    counterId: z.string(),
    userId: z.string(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const CounterShareUpdateManyMutationInputSchema: z.ZodType<Prisma.CounterShareUpdateManyMutationInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareUncheckedUpdateManyInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateManyInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const IdempotencyLogCreateInputSchema: z.ZodType<Prisma.IdempotencyLogCreateInput> = z.strictObject({
    key: z.string(),
    userId: z.string(),
    requestHash: z.string().optional().nullable(),
    status: z.lazy(() => IdempotencyStatusSchema).optional(),
    responseStatus: z.number().int().optional().nullable(),
    responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const IdempotencyLogUncheckedCreateInputSchema: z.ZodType<Prisma.IdempotencyLogUncheckedCreateInput> =
    z.strictObject({
        key: z.string(),
        userId: z.string(),
        requestHash: z.string().optional().nullable(),
        status: z.lazy(() => IdempotencyStatusSchema).optional(),
        responseStatus: z.number().int().optional().nullable(),
        responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
    });

export const IdempotencyLogUpdateInputSchema: z.ZodType<Prisma.IdempotencyLogUpdateInput> = z.strictObject({
    key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    requestHash: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    status: z
        .union([
            z.lazy(() => IdempotencyStatusSchema),
            z.lazy(() => EnumIdempotencyStatusFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    responseStatus: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const IdempotencyLogUncheckedUpdateInputSchema: z.ZodType<Prisma.IdempotencyLogUncheckedUpdateInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        requestHash: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        status: z
            .union([
                z.lazy(() => IdempotencyStatusSchema),
                z.lazy(() => EnumIdempotencyStatusFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        responseStatus: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const IdempotencyLogCreateManyInputSchema: z.ZodType<Prisma.IdempotencyLogCreateManyInput> = z.strictObject({
    key: z.string(),
    userId: z.string(),
    requestHash: z.string().optional().nullable(),
    status: z.lazy(() => IdempotencyStatusSchema).optional(),
    responseStatus: z.number().int().optional().nullable(),
    responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const IdempotencyLogUpdateManyMutationInputSchema: z.ZodType<Prisma.IdempotencyLogUpdateManyMutationInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        requestHash: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        status: z
            .union([
                z.lazy(() => IdempotencyStatusSchema),
                z.lazy(() => EnumIdempotencyStatusFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        responseStatus: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const IdempotencyLogUncheckedUpdateManyInputSchema: z.ZodType<Prisma.IdempotencyLogUncheckedUpdateManyInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        requestHash: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        status: z
            .union([
                z.lazy(() => IdempotencyStatusSchema),
                z.lazy(() => EnumIdempotencyStatusFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        responseStatus: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        responseBody: z.union([z.lazy(() => NullableJsonNullValueInputSchema), InputJsonValueSchema]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const RefreshTokenCreateInputSchema: z.ZodType<Prisma.RefreshTokenCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    sessionId: z.uuid().optional(),
    appVersion: z.string().optional().nullable(),
    expiresAt: z.coerce.date(),
    createdAt: z.coerce.date().optional(),
    rotatedAt: z.coerce.date().optional().nullable(),
    replacementId: z.string().optional().nullable(),
    user: z.lazy(() => UserCreateNestedOneWithoutRefreshTokensInputSchema),
});

export const RefreshTokenUncheckedCreateInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedCreateInput> =
    z.strictObject({
        id: z.uuid().optional(),
        userId: z.string(),
        sessionId: z.uuid().optional(),
        appVersion: z.string().optional().nullable(),
        expiresAt: z.coerce.date(),
        createdAt: z.coerce.date().optional(),
        rotatedAt: z.coerce.date().optional().nullable(),
        replacementId: z.string().optional().nullable(),
    });

export const RefreshTokenUpdateInputSchema: z.ZodType<Prisma.RefreshTokenUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    appVersion: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    rotatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    replacementId: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    user: z.lazy(() => UserUpdateOneRequiredWithoutRefreshTokensNestedInputSchema).optional(),
});

export const RefreshTokenUncheckedUpdateInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedUpdateInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const RefreshTokenCreateManyInputSchema: z.ZodType<Prisma.RefreshTokenCreateManyInput> = z.strictObject({
    id: z.uuid().optional(),
    userId: z.string(),
    sessionId: z.uuid().optional(),
    appVersion: z.string().optional().nullable(),
    expiresAt: z.coerce.date(),
    createdAt: z.coerce.date().optional(),
    rotatedAt: z.coerce.date().optional().nullable(),
    replacementId: z.string().optional().nullable(),
});

export const RefreshTokenUpdateManyMutationInputSchema: z.ZodType<Prisma.RefreshTokenUpdateManyMutationInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const RefreshTokenUncheckedUpdateManyInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedUpdateManyInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const EmailOtpCreateInputSchema: z.ZodType<Prisma.EmailOtpCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    purpose: z.lazy(() => EmailOtpPurposeSchema),
    digest: z.string(),
    attempts: z.number().int().optional(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
    user: z.lazy(() => UserCreateNestedOneWithoutEmailOtpsInputSchema),
});

export const EmailOtpUncheckedCreateInputSchema: z.ZodType<Prisma.EmailOtpUncheckedCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    userId: z.string(),
    purpose: z.lazy(() => EmailOtpPurposeSchema),
    digest: z.string(),
    attempts: z.number().int().optional(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
});

export const EmailOtpUpdateInputSchema: z.ZodType<Prisma.EmailOtpUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    purpose: z
        .union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema)])
        .optional(),
    digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    consumedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    user: z.lazy(() => UserUpdateOneRequiredWithoutEmailOtpsNestedInputSchema).optional(),
});

export const EmailOtpUncheckedUpdateInputSchema: z.ZodType<Prisma.EmailOtpUncheckedUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    purpose: z
        .union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema)])
        .optional(),
    digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    consumedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const EmailOtpCreateManyInputSchema: z.ZodType<Prisma.EmailOtpCreateManyInput> = z.strictObject({
    id: z.uuid().optional(),
    userId: z.string(),
    purpose: z.lazy(() => EmailOtpPurposeSchema),
    digest: z.string(),
    attempts: z.number().int().optional(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
});

export const EmailOtpUpdateManyMutationInputSchema: z.ZodType<Prisma.EmailOtpUpdateManyMutationInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    purpose: z
        .union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema)])
        .optional(),
    digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    consumedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const EmailOtpUncheckedUpdateManyInputSchema: z.ZodType<Prisma.EmailOtpUncheckedUpdateManyInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        purpose: z
            .union([
                z.lazy(() => EmailOtpPurposeSchema),
                z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        consumedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const LoginRateLimitCreateInputSchema: z.ZodType<Prisma.LoginRateLimitCreateInput> = z.strictObject({
    key: z.string(),
    hits: z.number().int(),
    resetAt: z.coerce.date(),
});

export const LoginRateLimitUncheckedCreateInputSchema: z.ZodType<Prisma.LoginRateLimitUncheckedCreateInput> =
    z.strictObject({
        key: z.string(),
        hits: z.number().int(),
        resetAt: z.coerce.date(),
    });

export const LoginRateLimitUpdateInputSchema: z.ZodType<Prisma.LoginRateLimitUpdateInput> = z.strictObject({
    key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    hits: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    resetAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const LoginRateLimitUncheckedUpdateInputSchema: z.ZodType<Prisma.LoginRateLimitUncheckedUpdateInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        hits: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        resetAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const LoginRateLimitCreateManyInputSchema: z.ZodType<Prisma.LoginRateLimitCreateManyInput> = z.strictObject({
    key: z.string(),
    hits: z.number().int(),
    resetAt: z.coerce.date(),
});

export const LoginRateLimitUpdateManyMutationInputSchema: z.ZodType<Prisma.LoginRateLimitUpdateManyMutationInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        hits: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        resetAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const LoginRateLimitUncheckedUpdateManyInputSchema: z.ZodType<Prisma.LoginRateLimitUncheckedUpdateManyInput> =
    z.strictObject({
        key: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        hits: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        resetAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const UserCreateInputSchema: z.ZodType<Prisma.UserCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    email: z.string(),
    username: z.string().optional().nullable(),
    usernameKey: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    googleSubject: z.string().optional().nullable(),
    appleSubject: z.string().optional().nullable(),
    appleRefreshToken: z.string().optional().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
    tier: z.lazy(() => UserTierSchema).optional(),
    emailVerifiedAt: z.coerce.date().optional().nullable(),
    sessionVersion: z.number().int().optional(),
    premiumExpiresAt: z.coerce.date().optional().nullable(),
    billingCheckedAt: z.coerce.date().optional().nullable(),
    billingSandbox: z.boolean().optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
});

export const UserUncheckedCreateInputSchema: z.ZodType<Prisma.UserUncheckedCreateInput> = z.strictObject({
    id: z.uuid().optional(),
    email: z.string(),
    username: z.string().optional().nullable(),
    usernameKey: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    googleSubject: z.string().optional().nullable(),
    appleSubject: z.string().optional().nullable(),
    appleRefreshToken: z.string().optional().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
    tier: z.lazy(() => UserTierSchema).optional(),
    emailVerifiedAt: z.coerce.date().optional().nullable(),
    sessionVersion: z.number().int().optional(),
    premiumExpiresAt: z.coerce.date().optional().nullable(),
    billingCheckedAt: z.coerce.date().optional().nullable(),
    billingSandbox: z.boolean().optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
});

export const UserUpdateInputSchema: z.ZodType<Prisma.UserUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
});

export const UserUncheckedUpdateInputSchema: z.ZodType<Prisma.UserUncheckedUpdateInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
});

export const UserCreateManyInputSchema: z.ZodType<Prisma.UserCreateManyInput> = z.strictObject({
    id: z.uuid().optional(),
    email: z.string(),
    username: z.string().optional().nullable(),
    usernameKey: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    googleSubject: z.string().optional().nullable(),
    appleSubject: z.string().optional().nullable(),
    appleRefreshToken: z.string().optional().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
    tier: z.lazy(() => UserTierSchema).optional(),
    emailVerifiedAt: z.coerce.date().optional().nullable(),
    sessionVersion: z.number().int().optional(),
    premiumExpiresAt: z.coerce.date().optional().nullable(),
    billingCheckedAt: z.coerce.date().optional().nullable(),
    billingSandbox: z.boolean().optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const UserUpdateManyMutationInputSchema: z.ZodType<Prisma.UserUpdateManyMutationInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const UserUncheckedUpdateManyInputSchema: z.ZodType<Prisma.UserUncheckedUpdateManyInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const StringFilterSchema: z.ZodType<Prisma.StringFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z.union([z.string(), z.lazy(() => NestedStringFilterSchema)]).optional(),
});

export const DecimalFilterSchema: z.ZodType<Prisma.DecimalFilter> = z.strictObject({
    equals: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    in: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    notIn: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    lt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    lte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    not: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NestedDecimalFilterSchema),
        ])
        .optional(),
});

export const StringNullableFilterSchema: z.ZodType<Prisma.StringNullableFilter> = z.strictObject({
    equals: z.string().optional().nullable(),
    in: z.string().array().optional().nullable(),
    notIn: z.string().array().optional().nullable(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z
        .union([z.string(), z.lazy(() => NestedStringNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const DecimalNullableFilterSchema: z.ZodType<Prisma.DecimalNullableFilter> = z.strictObject({
    equals: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    in: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional()
        .nullable(),
    notIn: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional()
        .nullable(),
    lt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    lte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    not: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NestedDecimalNullableFilterSchema),
        ])
        .optional()
        .nullable(),
});

export const EnumCounterTypeFilterSchema: z.ZodType<Prisma.EnumCounterTypeFilter> = z.strictObject({
    equals: z.lazy(() => CounterTypeSchema).optional(),
    in: z
        .lazy(() => CounterTypeSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => CounterTypeSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => CounterTypeSchema), z.lazy(() => NestedEnumCounterTypeFilterSchema)]).optional(),
});

export const EnumResetIntervalNullableFilterSchema: z.ZodType<Prisma.EnumResetIntervalNullableFilter> = z.strictObject({
    equals: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    in: z
        .lazy(() => ResetIntervalSchema)
        .array()
        .optional()
        .nullable(),
    notIn: z
        .lazy(() => ResetIntervalSchema)
        .array()
        .optional()
        .nullable(),
    not: z
        .union([z.lazy(() => ResetIntervalSchema), z.lazy(() => NestedEnumResetIntervalNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const IntNullableFilterSchema: z.ZodType<Prisma.IntNullableFilter> = z.strictObject({
    equals: z.number().optional().nullable(),
    in: z.number().array().optional().nullable(),
    notIn: z.number().array().optional().nullable(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z
        .union([z.number(), z.lazy(() => NestedIntNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const DateTimeNullableFilterSchema: z.ZodType<Prisma.DateTimeNullableFilter> = z.strictObject({
    equals: z.coerce.date().optional().nullable(),
    in: z.coerce.date().array().optional().nullable(),
    notIn: z.coerce.date().array().optional().nullable(),
    lt: z.coerce.date().optional(),
    lte: z.coerce.date().optional(),
    gt: z.coerce.date().optional(),
    gte: z.coerce.date().optional(),
    not: z
        .union([z.coerce.date(), z.lazy(() => NestedDateTimeNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const UuidFilterSchema: z.ZodType<Prisma.UuidFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z.union([z.string(), z.lazy(() => NestedUuidFilterSchema)]).optional(),
});

export const DateTimeFilterSchema: z.ZodType<Prisma.DateTimeFilter> = z.strictObject({
    equals: z.coerce.date().optional(),
    in: z.coerce.date().array().optional(),
    notIn: z.coerce.date().array().optional(),
    lt: z.coerce.date().optional(),
    lte: z.coerce.date().optional(),
    gt: z.coerce.date().optional(),
    gte: z.coerce.date().optional(),
    not: z.union([z.coerce.date(), z.lazy(() => NestedDateTimeFilterSchema)]).optional(),
});

export const UserScalarRelationFilterSchema: z.ZodType<Prisma.UserScalarRelationFilter> = z.strictObject({
    is: z.lazy(() => UserWhereInputSchema).optional(),
    isNot: z.lazy(() => UserWhereInputSchema).optional(),
});

export const CounterShareListRelationFilterSchema: z.ZodType<Prisma.CounterShareListRelationFilter> = z.strictObject({
    every: z.lazy(() => CounterShareWhereInputSchema).optional(),
    some: z.lazy(() => CounterShareWhereInputSchema).optional(),
    none: z.lazy(() => CounterShareWhereInputSchema).optional(),
});

export const CounterActivityListRelationFilterSchema: z.ZodType<Prisma.CounterActivityListRelationFilter> =
    z.strictObject({
        every: z.lazy(() => CounterActivityWhereInputSchema).optional(),
        some: z.lazy(() => CounterActivityWhereInputSchema).optional(),
        none: z.lazy(() => CounterActivityWhereInputSchema).optional(),
    });

export const CounterChangeListRelationFilterSchema: z.ZodType<Prisma.CounterChangeListRelationFilter> = z.strictObject({
    every: z.lazy(() => CounterChangeWhereInputSchema).optional(),
    some: z.lazy(() => CounterChangeWhereInputSchema).optional(),
    none: z.lazy(() => CounterChangeWhereInputSchema).optional(),
});

export const SortOrderInputSchema: z.ZodType<Prisma.SortOrderInput> = z.strictObject({
    sort: z.lazy(() => SortOrderSchema),
    nulls: z.lazy(() => NullsOrderSchema).optional(),
});

export const CounterShareOrderByRelationAggregateInputSchema: z.ZodType<Prisma.CounterShareOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterActivityOrderByRelationAggregateInputSchema: z.ZodType<Prisma.CounterActivityOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterChangeOrderByRelationAggregateInputSchema: z.ZodType<Prisma.CounterChangeOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterCountOrderByAggregateInputSchema: z.ZodType<Prisma.CounterCountOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        title: z.lazy(() => SortOrderSchema).optional(),
        count: z.lazy(() => SortOrderSchema).optional(),
        increment: z.lazy(() => SortOrderSchema).optional(),
        metric: z.lazy(() => SortOrderSchema).optional(),
        goal: z.lazy(() => SortOrderSchema).optional(),
        color: z.lazy(() => SortOrderSchema).optional(),
        type: z.lazy(() => SortOrderSchema).optional(),
        inviteCode: z.lazy(() => SortOrderSchema).optional(),
        resetInterval: z.lazy(() => SortOrderSchema).optional(),
        resetZone: z.lazy(() => SortOrderSchema).optional(),
        resetWeekday: z.lazy(() => SortOrderSchema).optional(),
        resetMonthDay: z.lazy(() => SortOrderSchema).optional(),
        resetMinute: z.lazy(() => SortOrderSchema).optional(),
        periodStart: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterAvgOrderByAggregateInputSchema: z.ZodType<Prisma.CounterAvgOrderByAggregateInput> = z.strictObject({
    count: z.lazy(() => SortOrderSchema).optional(),
    increment: z.lazy(() => SortOrderSchema).optional(),
    goal: z.lazy(() => SortOrderSchema).optional(),
    resetWeekday: z.lazy(() => SortOrderSchema).optional(),
    resetMonthDay: z.lazy(() => SortOrderSchema).optional(),
    resetMinute: z.lazy(() => SortOrderSchema).optional(),
});

export const CounterMaxOrderByAggregateInputSchema: z.ZodType<Prisma.CounterMaxOrderByAggregateInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    title: z.lazy(() => SortOrderSchema).optional(),
    count: z.lazy(() => SortOrderSchema).optional(),
    increment: z.lazy(() => SortOrderSchema).optional(),
    metric: z.lazy(() => SortOrderSchema).optional(),
    goal: z.lazy(() => SortOrderSchema).optional(),
    color: z.lazy(() => SortOrderSchema).optional(),
    type: z.lazy(() => SortOrderSchema).optional(),
    inviteCode: z.lazy(() => SortOrderSchema).optional(),
    resetInterval: z.lazy(() => SortOrderSchema).optional(),
    resetZone: z.lazy(() => SortOrderSchema).optional(),
    resetWeekday: z.lazy(() => SortOrderSchema).optional(),
    resetMonthDay: z.lazy(() => SortOrderSchema).optional(),
    resetMinute: z.lazy(() => SortOrderSchema).optional(),
    periodStart: z.lazy(() => SortOrderSchema).optional(),
    userId: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
});

export const CounterMinOrderByAggregateInputSchema: z.ZodType<Prisma.CounterMinOrderByAggregateInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    title: z.lazy(() => SortOrderSchema).optional(),
    count: z.lazy(() => SortOrderSchema).optional(),
    increment: z.lazy(() => SortOrderSchema).optional(),
    metric: z.lazy(() => SortOrderSchema).optional(),
    goal: z.lazy(() => SortOrderSchema).optional(),
    color: z.lazy(() => SortOrderSchema).optional(),
    type: z.lazy(() => SortOrderSchema).optional(),
    inviteCode: z.lazy(() => SortOrderSchema).optional(),
    resetInterval: z.lazy(() => SortOrderSchema).optional(),
    resetZone: z.lazy(() => SortOrderSchema).optional(),
    resetWeekday: z.lazy(() => SortOrderSchema).optional(),
    resetMonthDay: z.lazy(() => SortOrderSchema).optional(),
    resetMinute: z.lazy(() => SortOrderSchema).optional(),
    periodStart: z.lazy(() => SortOrderSchema).optional(),
    userId: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
});

export const CounterSumOrderByAggregateInputSchema: z.ZodType<Prisma.CounterSumOrderByAggregateInput> = z.strictObject({
    count: z.lazy(() => SortOrderSchema).optional(),
    increment: z.lazy(() => SortOrderSchema).optional(),
    goal: z.lazy(() => SortOrderSchema).optional(),
    resetWeekday: z.lazy(() => SortOrderSchema).optional(),
    resetMonthDay: z.lazy(() => SortOrderSchema).optional(),
    resetMinute: z.lazy(() => SortOrderSchema).optional(),
});

export const StringWithAggregatesFilterSchema: z.ZodType<Prisma.StringWithAggregatesFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z.union([z.string(), z.lazy(() => NestedStringWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedStringFilterSchema).optional(),
    _max: z.lazy(() => NestedStringFilterSchema).optional(),
});

export const DecimalWithAggregatesFilterSchema: z.ZodType<Prisma.DecimalWithAggregatesFilter> = z.strictObject({
    equals: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    in: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    notIn: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    lt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    lte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    not: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NestedDecimalWithAggregatesFilterSchema),
        ])
        .optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _avg: z.lazy(() => NestedDecimalFilterSchema).optional(),
    _sum: z.lazy(() => NestedDecimalFilterSchema).optional(),
    _min: z.lazy(() => NestedDecimalFilterSchema).optional(),
    _max: z.lazy(() => NestedDecimalFilterSchema).optional(),
});

export const StringNullableWithAggregatesFilterSchema: z.ZodType<Prisma.StringNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.string().optional().nullable(),
        in: z.string().array().optional().nullable(),
        notIn: z.string().array().optional().nullable(),
        lt: z.string().optional(),
        lte: z.string().optional(),
        gt: z.string().optional(),
        gte: z.string().optional(),
        contains: z.string().optional(),
        startsWith: z.string().optional(),
        endsWith: z.string().optional(),
        mode: z.lazy(() => QueryModeSchema).optional(),
        not: z
            .union([z.string(), z.lazy(() => NestedStringNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedStringNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedStringNullableFilterSchema).optional(),
    });

export const DecimalNullableWithAggregatesFilterSchema: z.ZodType<Prisma.DecimalNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        in: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional()
            .nullable(),
        notIn: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional()
            .nullable(),
        lt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        lte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        not: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NestedDecimalNullableWithAggregatesFilterSchema),
            ])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _avg: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _sum: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
    });

export const EnumCounterTypeWithAggregatesFilterSchema: z.ZodType<Prisma.EnumCounterTypeWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => CounterTypeSchema).optional(),
        in: z
            .lazy(() => CounterTypeSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => CounterTypeSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => NestedEnumCounterTypeWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumCounterTypeFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumCounterTypeFilterSchema).optional(),
    });

export const EnumResetIntervalNullableWithAggregatesFilterSchema: z.ZodType<Prisma.EnumResetIntervalNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        in: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        notIn: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        not: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NestedEnumResetIntervalNullableWithAggregatesFilterSchema),
            ])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumResetIntervalNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumResetIntervalNullableFilterSchema).optional(),
    });

export const IntNullableWithAggregatesFilterSchema: z.ZodType<Prisma.IntNullableWithAggregatesFilter> = z.strictObject({
    equals: z.number().optional().nullable(),
    in: z.number().array().optional().nullable(),
    notIn: z.number().array().optional().nullable(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z
        .union([z.number(), z.lazy(() => NestedIntNullableWithAggregatesFilterSchema)])
        .optional()
        .nullable(),
    _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
    _avg: z.lazy(() => NestedFloatNullableFilterSchema).optional(),
    _sum: z.lazy(() => NestedIntNullableFilterSchema).optional(),
    _min: z.lazy(() => NestedIntNullableFilterSchema).optional(),
    _max: z.lazy(() => NestedIntNullableFilterSchema).optional(),
});

export const DateTimeNullableWithAggregatesFilterSchema: z.ZodType<Prisma.DateTimeNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.coerce.date().optional().nullable(),
        in: z.coerce.date().array().optional().nullable(),
        notIn: z.coerce.date().array().optional().nullable(),
        lt: z.coerce.date().optional(),
        lte: z.coerce.date().optional(),
        gt: z.coerce.date().optional(),
        gte: z.coerce.date().optional(),
        not: z
            .union([z.coerce.date(), z.lazy(() => NestedDateTimeNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedDateTimeNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedDateTimeNullableFilterSchema).optional(),
    });

export const UuidWithAggregatesFilterSchema: z.ZodType<Prisma.UuidWithAggregatesFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z.union([z.string(), z.lazy(() => NestedUuidWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedStringFilterSchema).optional(),
    _max: z.lazy(() => NestedStringFilterSchema).optional(),
});

export const DateTimeWithAggregatesFilterSchema: z.ZodType<Prisma.DateTimeWithAggregatesFilter> = z.strictObject({
    equals: z.coerce.date().optional(),
    in: z.coerce.date().array().optional(),
    notIn: z.coerce.date().array().optional(),
    lt: z.coerce.date().optional(),
    lte: z.coerce.date().optional(),
    gt: z.coerce.date().optional(),
    gte: z.coerce.date().optional(),
    not: z.union([z.coerce.date(), z.lazy(() => NestedDateTimeWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedDateTimeFilterSchema).optional(),
    _max: z.lazy(() => NestedDateTimeFilterSchema).optional(),
});

export const BigIntFilterSchema: z.ZodType<Prisma.BigIntFilter> = z.strictObject({
    equals: z.bigint().optional(),
    in: z.bigint().array().optional(),
    notIn: z.bigint().array().optional(),
    lt: z.bigint().optional(),
    lte: z.bigint().optional(),
    gt: z.bigint().optional(),
    gte: z.bigint().optional(),
    not: z.union([z.bigint(), z.lazy(() => NestedBigIntFilterSchema)]).optional(),
});

export const UuidNullableFilterSchema: z.ZodType<Prisma.UuidNullableFilter> = z.strictObject({
    equals: z.string().optional().nullable(),
    in: z.string().array().optional().nullable(),
    notIn: z.string().array().optional().nullable(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    not: z
        .union([z.string(), z.lazy(() => NestedUuidNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const CounterScalarRelationFilterSchema: z.ZodType<Prisma.CounterScalarRelationFilter> = z.strictObject({
    is: z.lazy(() => CounterWhereInputSchema).optional(),
    isNot: z.lazy(() => CounterWhereInputSchema).optional(),
});

export const UserNullableScalarRelationFilterSchema: z.ZodType<Prisma.UserNullableScalarRelationFilter> =
    z.strictObject({
        is: z
            .lazy(() => UserWhereInputSchema)
            .optional()
            .nullable(),
        isNot: z
            .lazy(() => UserWhereInputSchema)
            .optional()
            .nullable(),
    });

export const CounterChangeCountOrderByAggregateInputSchema: z.ZodType<Prisma.CounterChangeCountOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterChangeAvgOrderByAggregateInputSchema: z.ZodType<Prisma.CounterChangeAvgOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterChangeMaxOrderByAggregateInputSchema: z.ZodType<Prisma.CounterChangeMaxOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterChangeMinOrderByAggregateInputSchema: z.ZodType<Prisma.CounterChangeMinOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterChangeSumOrderByAggregateInputSchema: z.ZodType<Prisma.CounterChangeSumOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
    });

export const BigIntWithAggregatesFilterSchema: z.ZodType<Prisma.BigIntWithAggregatesFilter> = z.strictObject({
    equals: z.bigint().optional(),
    in: z.bigint().array().optional(),
    notIn: z.bigint().array().optional(),
    lt: z.bigint().optional(),
    lte: z.bigint().optional(),
    gt: z.bigint().optional(),
    gte: z.bigint().optional(),
    not: z.union([z.bigint(), z.lazy(() => NestedBigIntWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _avg: z.lazy(() => NestedFloatFilterSchema).optional(),
    _sum: z.lazy(() => NestedBigIntFilterSchema).optional(),
    _min: z.lazy(() => NestedBigIntFilterSchema).optional(),
    _max: z.lazy(() => NestedBigIntFilterSchema).optional(),
});

export const UuidNullableWithAggregatesFilterSchema: z.ZodType<Prisma.UuidNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.string().optional().nullable(),
        in: z.string().array().optional().nullable(),
        notIn: z.string().array().optional().nullable(),
        lt: z.string().optional(),
        lte: z.string().optional(),
        gt: z.string().optional(),
        gte: z.string().optional(),
        mode: z.lazy(() => QueryModeSchema).optional(),
        not: z
            .union([z.string(), z.lazy(() => NestedUuidNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedStringNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedStringNullableFilterSchema).optional(),
    });

export const CounterActivityCounterIdUserIdCompoundUniqueInputSchema: z.ZodType<Prisma.CounterActivityCounterIdUserIdCompoundUniqueInput> =
    z.strictObject({
        counterId: z.string(),
        userId: z.string(),
    });

export const CounterActivityCountOrderByAggregateInputSchema: z.ZodType<Prisma.CounterActivityCountOrderByAggregateInput> =
    z.strictObject({
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterActivityAvgOrderByAggregateInputSchema: z.ZodType<Prisma.CounterActivityAvgOrderByAggregateInput> =
    z.strictObject({
        amount: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterActivityMaxOrderByAggregateInputSchema: z.ZodType<Prisma.CounterActivityMaxOrderByAggregateInput> =
    z.strictObject({
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterActivityMinOrderByAggregateInputSchema: z.ZodType<Prisma.CounterActivityMinOrderByAggregateInput> =
    z.strictObject({
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        amount: z.lazy(() => SortOrderSchema).optional(),
        at: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterActivitySumOrderByAggregateInputSchema: z.ZodType<Prisma.CounterActivitySumOrderByAggregateInput> =
    z.strictObject({
        amount: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumShareStatusFilterSchema: z.ZodType<Prisma.EnumShareStatusFilter> = z.strictObject({
    equals: z.lazy(() => ShareStatusSchema).optional(),
    in: z
        .lazy(() => ShareStatusSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => ShareStatusSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => ShareStatusSchema), z.lazy(() => NestedEnumShareStatusFilterSchema)]).optional(),
});

export const CounterShareCounterIdUserIdCompoundUniqueInputSchema: z.ZodType<Prisma.CounterShareCounterIdUserIdCompoundUniqueInput> =
    z.strictObject({
        counterId: z.string(),
        userId: z.string(),
    });

export const CounterShareCountOrderByAggregateInputSchema: z.ZodType<Prisma.CounterShareCountOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterShareMaxOrderByAggregateInputSchema: z.ZodType<Prisma.CounterShareMaxOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const CounterShareMinOrderByAggregateInputSchema: z.ZodType<Prisma.CounterShareMinOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        counterId: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumShareStatusWithAggregatesFilterSchema: z.ZodType<Prisma.EnumShareStatusWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => ShareStatusSchema).optional(),
        in: z
            .lazy(() => ShareStatusSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => ShareStatusSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => NestedEnumShareStatusWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumShareStatusFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumShareStatusFilterSchema).optional(),
    });

export const EnumIdempotencyStatusFilterSchema: z.ZodType<Prisma.EnumIdempotencyStatusFilter> = z.strictObject({
    equals: z.lazy(() => IdempotencyStatusSchema).optional(),
    in: z
        .lazy(() => IdempotencyStatusSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => IdempotencyStatusSchema)
        .array()
        .optional(),
    not: z
        .union([z.lazy(() => IdempotencyStatusSchema), z.lazy(() => NestedEnumIdempotencyStatusFilterSchema)])
        .optional(),
});

export const JsonNullableFilterSchema: z.ZodType<Prisma.JsonNullableFilter> = z.strictObject({
    equals: InputJsonValueSchema.optional(),
    path: z.string().array().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    string_contains: z.string().optional(),
    string_starts_with: z.string().optional(),
    string_ends_with: z.string().optional(),
    array_starts_with: InputJsonValueSchema.optional().nullable(),
    array_ends_with: InputJsonValueSchema.optional().nullable(),
    array_contains: InputJsonValueSchema.optional().nullable(),
    lt: InputJsonValueSchema.optional(),
    lte: InputJsonValueSchema.optional(),
    gt: InputJsonValueSchema.optional(),
    gte: InputJsonValueSchema.optional(),
    not: InputJsonValueSchema.optional(),
});

export const IdempotencyLogCountOrderByAggregateInputSchema: z.ZodType<Prisma.IdempotencyLogCountOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        requestHash: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        responseStatus: z.lazy(() => SortOrderSchema).optional(),
        responseBody: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const IdempotencyLogAvgOrderByAggregateInputSchema: z.ZodType<Prisma.IdempotencyLogAvgOrderByAggregateInput> =
    z.strictObject({
        responseStatus: z.lazy(() => SortOrderSchema).optional(),
    });

export const IdempotencyLogMaxOrderByAggregateInputSchema: z.ZodType<Prisma.IdempotencyLogMaxOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        requestHash: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        responseStatus: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const IdempotencyLogMinOrderByAggregateInputSchema: z.ZodType<Prisma.IdempotencyLogMinOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        requestHash: z.lazy(() => SortOrderSchema).optional(),
        status: z.lazy(() => SortOrderSchema).optional(),
        responseStatus: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        updatedAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const IdempotencyLogSumOrderByAggregateInputSchema: z.ZodType<Prisma.IdempotencyLogSumOrderByAggregateInput> =
    z.strictObject({
        responseStatus: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumIdempotencyStatusWithAggregatesFilterSchema: z.ZodType<Prisma.EnumIdempotencyStatusWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => IdempotencyStatusSchema).optional(),
        in: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        not: z
            .union([
                z.lazy(() => IdempotencyStatusSchema),
                z.lazy(() => NestedEnumIdempotencyStatusWithAggregatesFilterSchema),
            ])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumIdempotencyStatusFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumIdempotencyStatusFilterSchema).optional(),
    });

export const JsonNullableWithAggregatesFilterSchema: z.ZodType<Prisma.JsonNullableWithAggregatesFilter> =
    z.strictObject({
        equals: InputJsonValueSchema.optional(),
        path: z.string().array().optional(),
        mode: z.lazy(() => QueryModeSchema).optional(),
        string_contains: z.string().optional(),
        string_starts_with: z.string().optional(),
        string_ends_with: z.string().optional(),
        array_starts_with: InputJsonValueSchema.optional().nullable(),
        array_ends_with: InputJsonValueSchema.optional().nullable(),
        array_contains: InputJsonValueSchema.optional().nullable(),
        lt: InputJsonValueSchema.optional(),
        lte: InputJsonValueSchema.optional(),
        gt: InputJsonValueSchema.optional(),
        gte: InputJsonValueSchema.optional(),
        not: InputJsonValueSchema.optional(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedJsonNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedJsonNullableFilterSchema).optional(),
    });

export const RefreshTokenCountOrderByAggregateInputSchema: z.ZodType<Prisma.RefreshTokenCountOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        sessionId: z.lazy(() => SortOrderSchema).optional(),
        appVersion: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        rotatedAt: z.lazy(() => SortOrderSchema).optional(),
        replacementId: z.lazy(() => SortOrderSchema).optional(),
    });

export const RefreshTokenMaxOrderByAggregateInputSchema: z.ZodType<Prisma.RefreshTokenMaxOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        sessionId: z.lazy(() => SortOrderSchema).optional(),
        appVersion: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        rotatedAt: z.lazy(() => SortOrderSchema).optional(),
        replacementId: z.lazy(() => SortOrderSchema).optional(),
    });

export const RefreshTokenMinOrderByAggregateInputSchema: z.ZodType<Prisma.RefreshTokenMinOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        sessionId: z.lazy(() => SortOrderSchema).optional(),
        appVersion: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
        rotatedAt: z.lazy(() => SortOrderSchema).optional(),
        replacementId: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumEmailOtpPurposeFilterSchema: z.ZodType<Prisma.EnumEmailOtpPurposeFilter> = z.strictObject({
    equals: z.lazy(() => EmailOtpPurposeSchema).optional(),
    in: z
        .lazy(() => EmailOtpPurposeSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => EmailOtpPurposeSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema)]).optional(),
});

export const IntFilterSchema: z.ZodType<Prisma.IntFilter> = z.strictObject({
    equals: z.number().optional(),
    in: z.number().array().optional(),
    notIn: z.number().array().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z.union([z.number(), z.lazy(() => NestedIntFilterSchema)]).optional(),
});

export const EmailOtpUserIdPurposeCompoundUniqueInputSchema: z.ZodType<Prisma.EmailOtpUserIdPurposeCompoundUniqueInput> =
    z.strictObject({
        userId: z.string(),
        purpose: z.lazy(() => EmailOtpPurposeSchema),
    });

export const EmailOtpCountOrderByAggregateInputSchema: z.ZodType<Prisma.EmailOtpCountOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        purpose: z.lazy(() => SortOrderSchema).optional(),
        digest: z.lazy(() => SortOrderSchema).optional(),
        attempts: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        consumedAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const EmailOtpAvgOrderByAggregateInputSchema: z.ZodType<Prisma.EmailOtpAvgOrderByAggregateInput> =
    z.strictObject({
        attempts: z.lazy(() => SortOrderSchema).optional(),
    });

export const EmailOtpMaxOrderByAggregateInputSchema: z.ZodType<Prisma.EmailOtpMaxOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        purpose: z.lazy(() => SortOrderSchema).optional(),
        digest: z.lazy(() => SortOrderSchema).optional(),
        attempts: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        consumedAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const EmailOtpMinOrderByAggregateInputSchema: z.ZodType<Prisma.EmailOtpMinOrderByAggregateInput> =
    z.strictObject({
        id: z.lazy(() => SortOrderSchema).optional(),
        userId: z.lazy(() => SortOrderSchema).optional(),
        purpose: z.lazy(() => SortOrderSchema).optional(),
        digest: z.lazy(() => SortOrderSchema).optional(),
        attempts: z.lazy(() => SortOrderSchema).optional(),
        expiresAt: z.lazy(() => SortOrderSchema).optional(),
        consumedAt: z.lazy(() => SortOrderSchema).optional(),
        createdAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const EmailOtpSumOrderByAggregateInputSchema: z.ZodType<Prisma.EmailOtpSumOrderByAggregateInput> =
    z.strictObject({
        attempts: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumEmailOtpPurposeWithAggregatesFilterSchema: z.ZodType<Prisma.EnumEmailOtpPurposeWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => EmailOtpPurposeSchema).optional(),
        in: z
            .lazy(() => EmailOtpPurposeSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => EmailOtpPurposeSchema)
            .array()
            .optional(),
        not: z
            .union([
                z.lazy(() => EmailOtpPurposeSchema),
                z.lazy(() => NestedEnumEmailOtpPurposeWithAggregatesFilterSchema),
            ])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema).optional(),
    });

export const IntWithAggregatesFilterSchema: z.ZodType<Prisma.IntWithAggregatesFilter> = z.strictObject({
    equals: z.number().optional(),
    in: z.number().array().optional(),
    notIn: z.number().array().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z.union([z.number(), z.lazy(() => NestedIntWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _avg: z.lazy(() => NestedFloatFilterSchema).optional(),
    _sum: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedIntFilterSchema).optional(),
    _max: z.lazy(() => NestedIntFilterSchema).optional(),
});

export const LoginRateLimitCountOrderByAggregateInputSchema: z.ZodType<Prisma.LoginRateLimitCountOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        hits: z.lazy(() => SortOrderSchema).optional(),
        resetAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const LoginRateLimitAvgOrderByAggregateInputSchema: z.ZodType<Prisma.LoginRateLimitAvgOrderByAggregateInput> =
    z.strictObject({
        hits: z.lazy(() => SortOrderSchema).optional(),
    });

export const LoginRateLimitMaxOrderByAggregateInputSchema: z.ZodType<Prisma.LoginRateLimitMaxOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        hits: z.lazy(() => SortOrderSchema).optional(),
        resetAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const LoginRateLimitMinOrderByAggregateInputSchema: z.ZodType<Prisma.LoginRateLimitMinOrderByAggregateInput> =
    z.strictObject({
        key: z.lazy(() => SortOrderSchema).optional(),
        hits: z.lazy(() => SortOrderSchema).optional(),
        resetAt: z.lazy(() => SortOrderSchema).optional(),
    });

export const LoginRateLimitSumOrderByAggregateInputSchema: z.ZodType<Prisma.LoginRateLimitSumOrderByAggregateInput> =
    z.strictObject({
        hits: z.lazy(() => SortOrderSchema).optional(),
    });

export const EnumUserTierFilterSchema: z.ZodType<Prisma.EnumUserTierFilter> = z.strictObject({
    equals: z.lazy(() => UserTierSchema).optional(),
    in: z
        .lazy(() => UserTierSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => UserTierSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => UserTierSchema), z.lazy(() => NestedEnumUserTierFilterSchema)]).optional(),
});

export const BoolFilterSchema: z.ZodType<Prisma.BoolFilter> = z.strictObject({
    equals: z.boolean().optional(),
    not: z.union([z.boolean(), z.lazy(() => NestedBoolFilterSchema)]).optional(),
});

export const CounterListRelationFilterSchema: z.ZodType<Prisma.CounterListRelationFilter> = z.strictObject({
    every: z.lazy(() => CounterWhereInputSchema).optional(),
    some: z.lazy(() => CounterWhereInputSchema).optional(),
    none: z.lazy(() => CounterWhereInputSchema).optional(),
});

export const RefreshTokenListRelationFilterSchema: z.ZodType<Prisma.RefreshTokenListRelationFilter> = z.strictObject({
    every: z.lazy(() => RefreshTokenWhereInputSchema).optional(),
    some: z.lazy(() => RefreshTokenWhereInputSchema).optional(),
    none: z.lazy(() => RefreshTokenWhereInputSchema).optional(),
});

export const EmailOtpListRelationFilterSchema: z.ZodType<Prisma.EmailOtpListRelationFilter> = z.strictObject({
    every: z.lazy(() => EmailOtpWhereInputSchema).optional(),
    some: z.lazy(() => EmailOtpWhereInputSchema).optional(),
    none: z.lazy(() => EmailOtpWhereInputSchema).optional(),
});

export const CounterOrderByRelationAggregateInputSchema: z.ZodType<Prisma.CounterOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const RefreshTokenOrderByRelationAggregateInputSchema: z.ZodType<Prisma.RefreshTokenOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const EmailOtpOrderByRelationAggregateInputSchema: z.ZodType<Prisma.EmailOtpOrderByRelationAggregateInput> =
    z.strictObject({
        _count: z.lazy(() => SortOrderSchema).optional(),
    });

export const UserCountOrderByAggregateInputSchema: z.ZodType<Prisma.UserCountOrderByAggregateInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    email: z.lazy(() => SortOrderSchema).optional(),
    username: z.lazy(() => SortOrderSchema).optional(),
    usernameKey: z.lazy(() => SortOrderSchema).optional(),
    password: z.lazy(() => SortOrderSchema).optional(),
    googleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleRefreshToken: z.lazy(() => SortOrderSchema).optional(),
    appleCredentialUpdatedAt: z.lazy(() => SortOrderSchema).optional(),
    tier: z.lazy(() => SortOrderSchema).optional(),
    emailVerifiedAt: z.lazy(() => SortOrderSchema).optional(),
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
    premiumExpiresAt: z.lazy(() => SortOrderSchema).optional(),
    billingCheckedAt: z.lazy(() => SortOrderSchema).optional(),
    billingSandbox: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
});

export const UserAvgOrderByAggregateInputSchema: z.ZodType<Prisma.UserAvgOrderByAggregateInput> = z.strictObject({
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
});

export const UserMaxOrderByAggregateInputSchema: z.ZodType<Prisma.UserMaxOrderByAggregateInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    email: z.lazy(() => SortOrderSchema).optional(),
    username: z.lazy(() => SortOrderSchema).optional(),
    usernameKey: z.lazy(() => SortOrderSchema).optional(),
    password: z.lazy(() => SortOrderSchema).optional(),
    googleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleRefreshToken: z.lazy(() => SortOrderSchema).optional(),
    appleCredentialUpdatedAt: z.lazy(() => SortOrderSchema).optional(),
    tier: z.lazy(() => SortOrderSchema).optional(),
    emailVerifiedAt: z.lazy(() => SortOrderSchema).optional(),
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
    premiumExpiresAt: z.lazy(() => SortOrderSchema).optional(),
    billingCheckedAt: z.lazy(() => SortOrderSchema).optional(),
    billingSandbox: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
});

export const UserMinOrderByAggregateInputSchema: z.ZodType<Prisma.UserMinOrderByAggregateInput> = z.strictObject({
    id: z.lazy(() => SortOrderSchema).optional(),
    email: z.lazy(() => SortOrderSchema).optional(),
    username: z.lazy(() => SortOrderSchema).optional(),
    usernameKey: z.lazy(() => SortOrderSchema).optional(),
    password: z.lazy(() => SortOrderSchema).optional(),
    googleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleSubject: z.lazy(() => SortOrderSchema).optional(),
    appleRefreshToken: z.lazy(() => SortOrderSchema).optional(),
    appleCredentialUpdatedAt: z.lazy(() => SortOrderSchema).optional(),
    tier: z.lazy(() => SortOrderSchema).optional(),
    emailVerifiedAt: z.lazy(() => SortOrderSchema).optional(),
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
    premiumExpiresAt: z.lazy(() => SortOrderSchema).optional(),
    billingCheckedAt: z.lazy(() => SortOrderSchema).optional(),
    billingSandbox: z.lazy(() => SortOrderSchema).optional(),
    createdAt: z.lazy(() => SortOrderSchema).optional(),
    updatedAt: z.lazy(() => SortOrderSchema).optional(),
});

export const UserSumOrderByAggregateInputSchema: z.ZodType<Prisma.UserSumOrderByAggregateInput> = z.strictObject({
    sessionVersion: z.lazy(() => SortOrderSchema).optional(),
});

export const EnumUserTierWithAggregatesFilterSchema: z.ZodType<Prisma.EnumUserTierWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => UserTierSchema).optional(),
        in: z
            .lazy(() => UserTierSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => UserTierSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => NestedEnumUserTierWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumUserTierFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumUserTierFilterSchema).optional(),
    });

export const BoolWithAggregatesFilterSchema: z.ZodType<Prisma.BoolWithAggregatesFilter> = z.strictObject({
    equals: z.boolean().optional(),
    not: z.union([z.boolean(), z.lazy(() => NestedBoolWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedBoolFilterSchema).optional(),
    _max: z.lazy(() => NestedBoolFilterSchema).optional(),
});

export const UserCreateNestedOneWithoutCountersInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutCountersInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCountersInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCountersInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCountersInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const CounterShareCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterActivityCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterShareUncheckedCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUncheckedCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterActivityUncheckedCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUncheckedCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUncheckedCreateNestedManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUncheckedCreateNestedManyWithoutCounterInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyCounterInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const StringFieldUpdateOperationsInputSchema: z.ZodType<Prisma.StringFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.string().optional(),
    });

export const DecimalFieldUpdateOperationsInputSchema: z.ZodType<Prisma.DecimalFieldUpdateOperationsInput> =
    z.strictObject({
        set: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        decrement: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        multiply: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        divide: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
    });

export const NullableStringFieldUpdateOperationsInputSchema: z.ZodType<Prisma.NullableStringFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.string().optional().nullable(),
    });

export const NullableDecimalFieldUpdateOperationsInputSchema: z.ZodType<Prisma.NullableDecimalFieldUpdateOperationsInput> =
    z.strictObject({
        set: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        decrement: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        multiply: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        divide: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
    });

export const EnumCounterTypeFieldUpdateOperationsInputSchema: z.ZodType<Prisma.EnumCounterTypeFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.lazy(() => CounterTypeSchema).optional(),
    });

export const NullableEnumResetIntervalFieldUpdateOperationsInputSchema: z.ZodType<Prisma.NullableEnumResetIntervalFieldUpdateOperationsInput> =
    z.strictObject({
        set: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
    });

export const NullableIntFieldUpdateOperationsInputSchema: z.ZodType<Prisma.NullableIntFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.number().optional().nullable(),
        increment: z.number().optional(),
        decrement: z.number().optional(),
        multiply: z.number().optional(),
        divide: z.number().optional(),
    });

export const NullableDateTimeFieldUpdateOperationsInputSchema: z.ZodType<Prisma.NullableDateTimeFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.coerce.date().optional().nullable(),
    });

export const DateTimeFieldUpdateOperationsInputSchema: z.ZodType<Prisma.DateTimeFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.coerce.date().optional(),
    });

export const UserUpdateOneRequiredWithoutCountersNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutCountersNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCountersInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCountersInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCountersInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutCountersInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutCountersInputSchema),
                z.lazy(() => UserUpdateWithoutCountersInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutCountersInputSchema),
            ])
            .optional(),
    });

export const CounterShareUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterShareUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterShareScalarWhereInputSchema),
                z.lazy(() => CounterShareScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterActivityUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterActivityUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterActivityScalarWhereInputSchema),
                z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterChangeUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterChangeScalarWhereInputSchema),
                z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterShareUncheckedUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterShareScalarWhereInputSchema),
                z.lazy(() => CounterShareScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterActivityUncheckedUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterActivityScalarWhereInputSchema),
                z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUncheckedUpdateManyWithoutCounterNestedInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateManyWithoutCounterNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateWithoutCounterInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutCounterInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyCounterInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutCounterInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutCounterInputSchema),
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutCounterInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterChangeScalarWhereInputSchema),
                z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterCreateNestedOneWithoutChangesInputSchema: z.ZodType<Prisma.CounterCreateNestedOneWithoutChangesInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutChangesInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutChangesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutChangesInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
    });

export const UserCreateNestedOneWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutCounterChangesInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCounterChangesInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCounterChangesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCounterChangesInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const BigIntFieldUpdateOperationsInputSchema: z.ZodType<Prisma.BigIntFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.bigint().optional(),
        increment: z.bigint().optional(),
        decrement: z.bigint().optional(),
        multiply: z.bigint().optional(),
        divide: z.bigint().optional(),
    });

export const CounterUpdateOneRequiredWithoutChangesNestedInputSchema: z.ZodType<Prisma.CounterUpdateOneRequiredWithoutChangesNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutChangesInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutChangesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutChangesInputSchema).optional(),
        upsert: z.lazy(() => CounterUpsertWithoutChangesInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => CounterUpdateToOneWithWhereWithoutChangesInputSchema),
                z.lazy(() => CounterUpdateWithoutChangesInputSchema),
                z.lazy(() => CounterUncheckedUpdateWithoutChangesInputSchema),
            ])
            .optional(),
    });

export const UserUpdateOneWithoutCounterChangesNestedInputSchema: z.ZodType<Prisma.UserUpdateOneWithoutCounterChangesNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCounterChangesInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCounterChangesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCounterChangesInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutCounterChangesInputSchema).optional(),
        disconnect: z.union([z.boolean(), z.lazy(() => UserWhereInputSchema)]).optional(),
        delete: z.union([z.boolean(), z.lazy(() => UserWhereInputSchema)]).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutCounterChangesInputSchema),
                z.lazy(() => UserUpdateWithoutCounterChangesInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutCounterChangesInputSchema),
            ])
            .optional(),
    });

export const CounterCreateNestedOneWithoutActivityInputSchema: z.ZodType<Prisma.CounterCreateNestedOneWithoutActivityInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutActivityInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutActivityInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutActivityInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
    });

export const UserCreateNestedOneWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutCounterActivityInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCounterActivityInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCounterActivityInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCounterActivityInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const CounterUpdateOneRequiredWithoutActivityNestedInputSchema: z.ZodType<Prisma.CounterUpdateOneRequiredWithoutActivityNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutActivityInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutActivityInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutActivityInputSchema).optional(),
        upsert: z.lazy(() => CounterUpsertWithoutActivityInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => CounterUpdateToOneWithWhereWithoutActivityInputSchema),
                z.lazy(() => CounterUpdateWithoutActivityInputSchema),
                z.lazy(() => CounterUncheckedUpdateWithoutActivityInputSchema),
            ])
            .optional(),
    });

export const UserUpdateOneRequiredWithoutCounterActivityNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutCounterActivityNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutCounterActivityInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutCounterActivityInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutCounterActivityInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutCounterActivityInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutCounterActivityInputSchema),
                z.lazy(() => UserUpdateWithoutCounterActivityInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutCounterActivityInputSchema),
            ])
            .optional(),
    });

export const CounterCreateNestedOneWithoutSharesInputSchema: z.ZodType<Prisma.CounterCreateNestedOneWithoutSharesInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutSharesInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutSharesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutSharesInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
    });

export const UserCreateNestedOneWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutSharedCountersInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutSharedCountersInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutSharedCountersInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutSharedCountersInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const EnumShareStatusFieldUpdateOperationsInputSchema: z.ZodType<Prisma.EnumShareStatusFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.lazy(() => ShareStatusSchema).optional(),
    });

export const CounterUpdateOneRequiredWithoutSharesNestedInputSchema: z.ZodType<Prisma.CounterUpdateOneRequiredWithoutSharesNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutSharesInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutSharesInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => CounterCreateOrConnectWithoutSharesInputSchema).optional(),
        upsert: z.lazy(() => CounterUpsertWithoutSharesInputSchema).optional(),
        connect: z.lazy(() => CounterWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => CounterUpdateToOneWithWhereWithoutSharesInputSchema),
                z.lazy(() => CounterUpdateWithoutSharesInputSchema),
                z.lazy(() => CounterUncheckedUpdateWithoutSharesInputSchema),
            ])
            .optional(),
    });

export const UserUpdateOneRequiredWithoutSharedCountersNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutSharedCountersNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutSharedCountersInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutSharedCountersInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutSharedCountersInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutSharedCountersInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutSharedCountersInputSchema),
                z.lazy(() => UserUpdateWithoutSharedCountersInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutSharedCountersInputSchema),
            ])
            .optional(),
    });

export const EnumIdempotencyStatusFieldUpdateOperationsInputSchema: z.ZodType<Prisma.EnumIdempotencyStatusFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.lazy(() => IdempotencyStatusSchema).optional(),
    });

export const UserCreateNestedOneWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutRefreshTokensInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutRefreshTokensInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutRefreshTokensInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutRefreshTokensInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const UserUpdateOneRequiredWithoutRefreshTokensNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutRefreshTokensNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutRefreshTokensInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutRefreshTokensInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutRefreshTokensInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutRefreshTokensInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutRefreshTokensInputSchema),
                z.lazy(() => UserUpdateWithoutRefreshTokensInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutRefreshTokensInputSchema),
            ])
            .optional(),
    });

export const UserCreateNestedOneWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutEmailOtpsInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutEmailOtpsInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutEmailOtpsInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutEmailOtpsInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
    });

export const EnumEmailOtpPurposeFieldUpdateOperationsInputSchema: z.ZodType<Prisma.EnumEmailOtpPurposeFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.lazy(() => EmailOtpPurposeSchema).optional(),
    });

export const IntFieldUpdateOperationsInputSchema: z.ZodType<Prisma.IntFieldUpdateOperationsInput> = z.strictObject({
    set: z.number().optional(),
    increment: z.number().optional(),
    decrement: z.number().optional(),
    multiply: z.number().optional(),
    divide: z.number().optional(),
});

export const UserUpdateOneRequiredWithoutEmailOtpsNestedInputSchema: z.ZodType<Prisma.UserUpdateOneRequiredWithoutEmailOtpsNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => UserCreateWithoutEmailOtpsInputSchema),
                z.lazy(() => UserUncheckedCreateWithoutEmailOtpsInputSchema),
            ])
            .optional(),
        connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutEmailOtpsInputSchema).optional(),
        upsert: z.lazy(() => UserUpsertWithoutEmailOtpsInputSchema).optional(),
        connect: z.lazy(() => UserWhereUniqueInputSchema).optional(),
        update: z
            .union([
                z.lazy(() => UserUpdateToOneWithWhereWithoutEmailOtpsInputSchema),
                z.lazy(() => UserUpdateWithoutEmailOtpsInputSchema),
                z.lazy(() => UserUncheckedUpdateWithoutEmailOtpsInputSchema),
            ])
            .optional(),
    });

export const CounterCreateNestedManyWithoutOwnerInputSchema: z.ZodType<Prisma.CounterCreateNestedManyWithoutOwnerInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateWithoutOwnerInputSchema).array(),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterCreateManyOwnerInputEnvelopeSchema).optional(),
        connect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
    });

export const CounterShareCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterShareCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const RefreshTokenCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema).array(),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => RefreshTokenCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const EmailOtpCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema).array(),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => EmailOtpCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
    });

export const CounterActivityCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterUncheckedCreateNestedManyWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUncheckedCreateNestedManyWithoutOwnerInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateWithoutOwnerInputSchema).array(),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterCreateManyOwnerInputEnvelopeSchema).optional(),
        connect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
    });

export const CounterShareUncheckedCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUncheckedCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema).array(),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => RefreshTokenCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUncheckedCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema).array(),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => EmailOtpCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
    });

export const CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUncheckedCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUncheckedCreateNestedManyWithoutUserInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyUserInputEnvelopeSchema).optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
    });

export const EnumUserTierFieldUpdateOperationsInputSchema: z.ZodType<Prisma.EnumUserTierFieldUpdateOperationsInput> =
    z.strictObject({
        set: z.lazy(() => UserTierSchema).optional(),
    });

export const BoolFieldUpdateOperationsInputSchema: z.ZodType<Prisma.BoolFieldUpdateOperationsInput> = z.strictObject({
    set: z.boolean().optional(),
});

export const CounterUpdateManyWithoutOwnerNestedInputSchema: z.ZodType<Prisma.CounterUpdateManyWithoutOwnerNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateWithoutOwnerInputSchema).array(),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterUpsertWithWhereUniqueWithoutOwnerInputSchema),
                z.lazy(() => CounterUpsertWithWhereUniqueWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterCreateManyOwnerInputEnvelopeSchema).optional(),
        set: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        disconnect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        delete: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        connect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterUpdateWithWhereUniqueWithoutOwnerInputSchema),
                z.lazy(() => CounterUpdateWithWhereUniqueWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterUpdateManyWithWhereWithoutOwnerInputSchema),
                z.lazy(() => CounterUpdateManyWithWhereWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([z.lazy(() => CounterScalarWhereInputSchema), z.lazy(() => CounterScalarWhereInputSchema).array()])
            .optional(),
    });

export const CounterShareUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterShareUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterShareScalarWhereInputSchema),
                z.lazy(() => CounterShareScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const RefreshTokenUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.RefreshTokenUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema).array(),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => RefreshTokenUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => RefreshTokenCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => RefreshTokenUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => RefreshTokenUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => RefreshTokenScalarWhereInputSchema),
                z.lazy(() => RefreshTokenScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const EmailOtpUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.EmailOtpUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema).array(),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => EmailOtpUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => EmailOtpCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        disconnect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        delete: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        connect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        update: z
            .union([
                z.lazy(() => EmailOtpUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => EmailOtpUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([z.lazy(() => EmailOtpScalarWhereInputSchema), z.lazy(() => EmailOtpScalarWhereInputSchema).array()])
            .optional(),
    });

export const CounterActivityUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterActivityUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterActivityScalarWhereInputSchema),
                z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterChangeUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterChangeScalarWhereInputSchema),
                z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateManyWithoutOwnerNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateWithoutOwnerInputSchema).array(),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
                z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema),
                z.lazy(() => CounterCreateOrConnectWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterUpsertWithWhereUniqueWithoutOwnerInputSchema),
                z.lazy(() => CounterUpsertWithWhereUniqueWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterCreateManyOwnerInputEnvelopeSchema).optional(),
        set: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        disconnect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        delete: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        connect: z
            .union([z.lazy(() => CounterWhereUniqueInputSchema), z.lazy(() => CounterWhereUniqueInputSchema).array()])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterUpdateWithWhereUniqueWithoutOwnerInputSchema),
                z.lazy(() => CounterUpdateWithWhereUniqueWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterUpdateManyWithWhereWithoutOwnerInputSchema),
                z.lazy(() => CounterUpdateManyWithWhereWithoutOwnerInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([z.lazy(() => CounterScalarWhereInputSchema), z.lazy(() => CounterScalarWhereInputSchema).array()])
            .optional(),
    });

export const CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterShareCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterShareCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterShareUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterShareCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterShareWhereUniqueInputSchema),
                z.lazy(() => CounterShareWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterShareUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterShareUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterShareScalarWhereInputSchema),
                z.lazy(() => CounterShareScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateWithoutUserInputSchema).array(),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => RefreshTokenCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => RefreshTokenUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => RefreshTokenCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => RefreshTokenWhereUniqueInputSchema),
                z.lazy(() => RefreshTokenWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => RefreshTokenUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => RefreshTokenUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => RefreshTokenUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => RefreshTokenScalarWhereInputSchema),
                z.lazy(() => RefreshTokenScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.EmailOtpUncheckedUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateWithoutUserInputSchema).array(),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => EmailOtpCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => EmailOtpUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => EmailOtpCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        disconnect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        delete: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        connect: z
            .union([z.lazy(() => EmailOtpWhereUniqueInputSchema), z.lazy(() => EmailOtpWhereUniqueInputSchema).array()])
            .optional(),
        update: z
            .union([
                z.lazy(() => EmailOtpUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => EmailOtpUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => EmailOtpUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([z.lazy(() => EmailOtpScalarWhereInputSchema), z.lazy(() => EmailOtpScalarWhereInputSchema).array()])
            .optional(),
    });

export const CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterActivityCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterActivityCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterActivityWhereUniqueInputSchema),
                z.lazy(() => CounterActivityWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterActivityUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterActivityScalarWhereInputSchema),
                z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateManyWithoutUserNestedInput> =
    z.strictObject({
        create: z
            .union([
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateWithoutUserInputSchema).array(),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
                z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema).array(),
            ])
            .optional(),
        connectOrCreate: z
            .union([
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema),
                z.lazy(() => CounterChangeCreateOrConnectWithoutUserInputSchema).array(),
            ])
            .optional(),
        upsert: z
            .union([
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpsertWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        createMany: z.lazy(() => CounterChangeCreateManyUserInputEnvelopeSchema).optional(),
        set: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        disconnect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        delete: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        connect: z
            .union([
                z.lazy(() => CounterChangeWhereUniqueInputSchema),
                z.lazy(() => CounterChangeWhereUniqueInputSchema).array(),
            ])
            .optional(),
        update: z
            .union([
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpdateWithWhereUniqueWithoutUserInputSchema).array(),
            ])
            .optional(),
        updateMany: z
            .union([
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutUserInputSchema),
                z.lazy(() => CounterChangeUpdateManyWithWhereWithoutUserInputSchema).array(),
            ])
            .optional(),
        deleteMany: z
            .union([
                z.lazy(() => CounterChangeScalarWhereInputSchema),
                z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
            ])
            .optional(),
    });

export const NestedStringFilterSchema: z.ZodType<Prisma.NestedStringFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
    not: z.union([z.string(), z.lazy(() => NestedStringFilterSchema)]).optional(),
});

export const NestedDecimalFilterSchema: z.ZodType<Prisma.NestedDecimalFilter> = z.strictObject({
    equals: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    in: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    notIn: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional(),
    lt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    lte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    not: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NestedDecimalFilterSchema),
        ])
        .optional(),
});

export const NestedStringNullableFilterSchema: z.ZodType<Prisma.NestedStringNullableFilter> = z.strictObject({
    equals: z.string().optional().nullable(),
    in: z.string().array().optional().nullable(),
    notIn: z.string().array().optional().nullable(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
    not: z
        .union([z.string(), z.lazy(() => NestedStringNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const NestedDecimalNullableFilterSchema: z.ZodType<Prisma.NestedDecimalNullableFilter> = z.strictObject({
    equals: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    in: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional()
        .nullable(),
    notIn: z
        .union([
            z.number().array(),
            z.string().array(),
            z.instanceof(Decimal).array(),
            z.instanceof(Prisma.Decimal).array(),
            DecimalJsLikeSchema.array(),
        ])
        .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
            message: 'Must be a Decimal',
        })
        .optional()
        .nullable(),
    lt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    lte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gt: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    gte: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    not: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NestedDecimalNullableFilterSchema),
        ])
        .optional()
        .nullable(),
});

export const NestedEnumCounterTypeFilterSchema: z.ZodType<Prisma.NestedEnumCounterTypeFilter> = z.strictObject({
    equals: z.lazy(() => CounterTypeSchema).optional(),
    in: z
        .lazy(() => CounterTypeSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => CounterTypeSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => CounterTypeSchema), z.lazy(() => NestedEnumCounterTypeFilterSchema)]).optional(),
});

export const NestedEnumResetIntervalNullableFilterSchema: z.ZodType<Prisma.NestedEnumResetIntervalNullableFilter> =
    z.strictObject({
        equals: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        in: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        notIn: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        not: z
            .union([z.lazy(() => ResetIntervalSchema), z.lazy(() => NestedEnumResetIntervalNullableFilterSchema)])
            .optional()
            .nullable(),
    });

export const NestedIntNullableFilterSchema: z.ZodType<Prisma.NestedIntNullableFilter> = z.strictObject({
    equals: z.number().optional().nullable(),
    in: z.number().array().optional().nullable(),
    notIn: z.number().array().optional().nullable(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z
        .union([z.number(), z.lazy(() => NestedIntNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const NestedDateTimeNullableFilterSchema: z.ZodType<Prisma.NestedDateTimeNullableFilter> = z.strictObject({
    equals: z.coerce.date().optional().nullable(),
    in: z.coerce.date().array().optional().nullable(),
    notIn: z.coerce.date().array().optional().nullable(),
    lt: z.coerce.date().optional(),
    lte: z.coerce.date().optional(),
    gt: z.coerce.date().optional(),
    gte: z.coerce.date().optional(),
    not: z
        .union([z.coerce.date(), z.lazy(() => NestedDateTimeNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const NestedUuidFilterSchema: z.ZodType<Prisma.NestedUuidFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    not: z.union([z.string(), z.lazy(() => NestedUuidFilterSchema)]).optional(),
});

export const NestedDateTimeFilterSchema: z.ZodType<Prisma.NestedDateTimeFilter> = z.strictObject({
    equals: z.coerce.date().optional(),
    in: z.coerce.date().array().optional(),
    notIn: z.coerce.date().array().optional(),
    lt: z.coerce.date().optional(),
    lte: z.coerce.date().optional(),
    gt: z.coerce.date().optional(),
    gte: z.coerce.date().optional(),
    not: z.union([z.coerce.date(), z.lazy(() => NestedDateTimeFilterSchema)]).optional(),
});

export const NestedStringWithAggregatesFilterSchema: z.ZodType<Prisma.NestedStringWithAggregatesFilter> =
    z.strictObject({
        equals: z.string().optional(),
        in: z.string().array().optional(),
        notIn: z.string().array().optional(),
        lt: z.string().optional(),
        lte: z.string().optional(),
        gt: z.string().optional(),
        gte: z.string().optional(),
        contains: z.string().optional(),
        startsWith: z.string().optional(),
        endsWith: z.string().optional(),
        not: z.union([z.string(), z.lazy(() => NestedStringWithAggregatesFilterSchema)]).optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedStringFilterSchema).optional(),
        _max: z.lazy(() => NestedStringFilterSchema).optional(),
    });

export const NestedIntFilterSchema: z.ZodType<Prisma.NestedIntFilter> = z.strictObject({
    equals: z.number().optional(),
    in: z.number().array().optional(),
    notIn: z.number().array().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z.union([z.number(), z.lazy(() => NestedIntFilterSchema)]).optional(),
});

export const NestedDecimalWithAggregatesFilterSchema: z.ZodType<Prisma.NestedDecimalWithAggregatesFilter> =
    z.strictObject({
        equals: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        in: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional(),
        notIn: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional(),
        lt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        lte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        not: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NestedDecimalWithAggregatesFilterSchema),
            ])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _avg: z.lazy(() => NestedDecimalFilterSchema).optional(),
        _sum: z.lazy(() => NestedDecimalFilterSchema).optional(),
        _min: z.lazy(() => NestedDecimalFilterSchema).optional(),
        _max: z.lazy(() => NestedDecimalFilterSchema).optional(),
    });

export const NestedStringNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedStringNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.string().optional().nullable(),
        in: z.string().array().optional().nullable(),
        notIn: z.string().array().optional().nullable(),
        lt: z.string().optional(),
        lte: z.string().optional(),
        gt: z.string().optional(),
        gte: z.string().optional(),
        contains: z.string().optional(),
        startsWith: z.string().optional(),
        endsWith: z.string().optional(),
        not: z
            .union([z.string(), z.lazy(() => NestedStringNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedStringNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedStringNullableFilterSchema).optional(),
    });

export const NestedDecimalNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedDecimalNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        in: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional()
            .nullable(),
        notIn: z
            .union([
                z.number().array(),
                z.string().array(),
                z.instanceof(Decimal).array(),
                z.instanceof(Prisma.Decimal).array(),
                DecimalJsLikeSchema.array(),
            ])
            .refine((v) => Array.isArray(v) && (v as any[]).every((v) => isValidDecimalInput(v)), {
                message: 'Must be a Decimal',
            })
            .optional()
            .nullable(),
        lt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        lte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gt: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        gte: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        not: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NestedDecimalNullableWithAggregatesFilterSchema),
            ])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _avg: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _sum: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedDecimalNullableFilterSchema).optional(),
    });

export const NestedEnumCounterTypeWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumCounterTypeWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => CounterTypeSchema).optional(),
        in: z
            .lazy(() => CounterTypeSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => CounterTypeSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => NestedEnumCounterTypeWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumCounterTypeFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumCounterTypeFilterSchema).optional(),
    });

export const NestedEnumResetIntervalNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumResetIntervalNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        in: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        notIn: z
            .lazy(() => ResetIntervalSchema)
            .array()
            .optional()
            .nullable(),
        not: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NestedEnumResetIntervalNullableWithAggregatesFilterSchema),
            ])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumResetIntervalNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumResetIntervalNullableFilterSchema).optional(),
    });

export const NestedIntNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedIntNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.number().optional().nullable(),
        in: z.number().array().optional().nullable(),
        notIn: z.number().array().optional().nullable(),
        lt: z.number().optional(),
        lte: z.number().optional(),
        gt: z.number().optional(),
        gte: z.number().optional(),
        not: z
            .union([z.number(), z.lazy(() => NestedIntNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _avg: z.lazy(() => NestedFloatNullableFilterSchema).optional(),
        _sum: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedIntNullableFilterSchema).optional(),
    });

export const NestedFloatNullableFilterSchema: z.ZodType<Prisma.NestedFloatNullableFilter> = z.strictObject({
    equals: z.number().optional().nullable(),
    in: z.number().array().optional().nullable(),
    notIn: z.number().array().optional().nullable(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z
        .union([z.number(), z.lazy(() => NestedFloatNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const NestedDateTimeNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedDateTimeNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.coerce.date().optional().nullable(),
        in: z.coerce.date().array().optional().nullable(),
        notIn: z.coerce.date().array().optional().nullable(),
        lt: z.coerce.date().optional(),
        lte: z.coerce.date().optional(),
        gt: z.coerce.date().optional(),
        gte: z.coerce.date().optional(),
        not: z
            .union([z.coerce.date(), z.lazy(() => NestedDateTimeNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedDateTimeNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedDateTimeNullableFilterSchema).optional(),
    });

export const NestedUuidWithAggregatesFilterSchema: z.ZodType<Prisma.NestedUuidWithAggregatesFilter> = z.strictObject({
    equals: z.string().optional(),
    in: z.string().array().optional(),
    notIn: z.string().array().optional(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    not: z.union([z.string(), z.lazy(() => NestedUuidWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedStringFilterSchema).optional(),
    _max: z.lazy(() => NestedStringFilterSchema).optional(),
});

export const NestedDateTimeWithAggregatesFilterSchema: z.ZodType<Prisma.NestedDateTimeWithAggregatesFilter> =
    z.strictObject({
        equals: z.coerce.date().optional(),
        in: z.coerce.date().array().optional(),
        notIn: z.coerce.date().array().optional(),
        lt: z.coerce.date().optional(),
        lte: z.coerce.date().optional(),
        gt: z.coerce.date().optional(),
        gte: z.coerce.date().optional(),
        not: z.union([z.coerce.date(), z.lazy(() => NestedDateTimeWithAggregatesFilterSchema)]).optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedDateTimeFilterSchema).optional(),
        _max: z.lazy(() => NestedDateTimeFilterSchema).optional(),
    });

export const NestedBigIntFilterSchema: z.ZodType<Prisma.NestedBigIntFilter> = z.strictObject({
    equals: z.bigint().optional(),
    in: z.bigint().array().optional(),
    notIn: z.bigint().array().optional(),
    lt: z.bigint().optional(),
    lte: z.bigint().optional(),
    gt: z.bigint().optional(),
    gte: z.bigint().optional(),
    not: z.union([z.bigint(), z.lazy(() => NestedBigIntFilterSchema)]).optional(),
});

export const NestedUuidNullableFilterSchema: z.ZodType<Prisma.NestedUuidNullableFilter> = z.strictObject({
    equals: z.string().optional().nullable(),
    in: z.string().array().optional().nullable(),
    notIn: z.string().array().optional().nullable(),
    lt: z.string().optional(),
    lte: z.string().optional(),
    gt: z.string().optional(),
    gte: z.string().optional(),
    not: z
        .union([z.string(), z.lazy(() => NestedUuidNullableFilterSchema)])
        .optional()
        .nullable(),
});

export const NestedBigIntWithAggregatesFilterSchema: z.ZodType<Prisma.NestedBigIntWithAggregatesFilter> =
    z.strictObject({
        equals: z.bigint().optional(),
        in: z.bigint().array().optional(),
        notIn: z.bigint().array().optional(),
        lt: z.bigint().optional(),
        lte: z.bigint().optional(),
        gt: z.bigint().optional(),
        gte: z.bigint().optional(),
        not: z.union([z.bigint(), z.lazy(() => NestedBigIntWithAggregatesFilterSchema)]).optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _avg: z.lazy(() => NestedFloatFilterSchema).optional(),
        _sum: z.lazy(() => NestedBigIntFilterSchema).optional(),
        _min: z.lazy(() => NestedBigIntFilterSchema).optional(),
        _max: z.lazy(() => NestedBigIntFilterSchema).optional(),
    });

export const NestedFloatFilterSchema: z.ZodType<Prisma.NestedFloatFilter> = z.strictObject({
    equals: z.number().optional(),
    in: z.number().array().optional(),
    notIn: z.number().array().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z.union([z.number(), z.lazy(() => NestedFloatFilterSchema)]).optional(),
});

export const NestedUuidNullableWithAggregatesFilterSchema: z.ZodType<Prisma.NestedUuidNullableWithAggregatesFilter> =
    z.strictObject({
        equals: z.string().optional().nullable(),
        in: z.string().array().optional().nullable(),
        notIn: z.string().array().optional().nullable(),
        lt: z.string().optional(),
        lte: z.string().optional(),
        gt: z.string().optional(),
        gte: z.string().optional(),
        not: z
            .union([z.string(), z.lazy(() => NestedUuidNullableWithAggregatesFilterSchema)])
            .optional()
            .nullable(),
        _count: z.lazy(() => NestedIntNullableFilterSchema).optional(),
        _min: z.lazy(() => NestedStringNullableFilterSchema).optional(),
        _max: z.lazy(() => NestedStringNullableFilterSchema).optional(),
    });

export const NestedEnumShareStatusFilterSchema: z.ZodType<Prisma.NestedEnumShareStatusFilter> = z.strictObject({
    equals: z.lazy(() => ShareStatusSchema).optional(),
    in: z
        .lazy(() => ShareStatusSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => ShareStatusSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => ShareStatusSchema), z.lazy(() => NestedEnumShareStatusFilterSchema)]).optional(),
});

export const NestedEnumShareStatusWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumShareStatusWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => ShareStatusSchema).optional(),
        in: z
            .lazy(() => ShareStatusSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => ShareStatusSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => NestedEnumShareStatusWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumShareStatusFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumShareStatusFilterSchema).optional(),
    });

export const NestedEnumIdempotencyStatusFilterSchema: z.ZodType<Prisma.NestedEnumIdempotencyStatusFilter> =
    z.strictObject({
        equals: z.lazy(() => IdempotencyStatusSchema).optional(),
        in: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => IdempotencyStatusSchema), z.lazy(() => NestedEnumIdempotencyStatusFilterSchema)])
            .optional(),
    });

export const NestedEnumIdempotencyStatusWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumIdempotencyStatusWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => IdempotencyStatusSchema).optional(),
        in: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => IdempotencyStatusSchema)
            .array()
            .optional(),
        not: z
            .union([
                z.lazy(() => IdempotencyStatusSchema),
                z.lazy(() => NestedEnumIdempotencyStatusWithAggregatesFilterSchema),
            ])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumIdempotencyStatusFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumIdempotencyStatusFilterSchema).optional(),
    });

export const NestedJsonNullableFilterSchema: z.ZodType<Prisma.NestedJsonNullableFilter> = z.strictObject({
    equals: InputJsonValueSchema.optional(),
    path: z.string().array().optional(),
    mode: z.lazy(() => QueryModeSchema).optional(),
    string_contains: z.string().optional(),
    string_starts_with: z.string().optional(),
    string_ends_with: z.string().optional(),
    array_starts_with: InputJsonValueSchema.optional().nullable(),
    array_ends_with: InputJsonValueSchema.optional().nullable(),
    array_contains: InputJsonValueSchema.optional().nullable(),
    lt: InputJsonValueSchema.optional(),
    lte: InputJsonValueSchema.optional(),
    gt: InputJsonValueSchema.optional(),
    gte: InputJsonValueSchema.optional(),
    not: InputJsonValueSchema.optional(),
});

export const NestedEnumEmailOtpPurposeFilterSchema: z.ZodType<Prisma.NestedEnumEmailOtpPurposeFilter> = z.strictObject({
    equals: z.lazy(() => EmailOtpPurposeSchema).optional(),
    in: z
        .lazy(() => EmailOtpPurposeSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => EmailOtpPurposeSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema)]).optional(),
});

export const NestedEnumEmailOtpPurposeWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumEmailOtpPurposeWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => EmailOtpPurposeSchema).optional(),
        in: z
            .lazy(() => EmailOtpPurposeSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => EmailOtpPurposeSchema)
            .array()
            .optional(),
        not: z
            .union([
                z.lazy(() => EmailOtpPurposeSchema),
                z.lazy(() => NestedEnumEmailOtpPurposeWithAggregatesFilterSchema),
            ])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumEmailOtpPurposeFilterSchema).optional(),
    });

export const NestedIntWithAggregatesFilterSchema: z.ZodType<Prisma.NestedIntWithAggregatesFilter> = z.strictObject({
    equals: z.number().optional(),
    in: z.number().array().optional(),
    notIn: z.number().array().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    not: z.union([z.number(), z.lazy(() => NestedIntWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _avg: z.lazy(() => NestedFloatFilterSchema).optional(),
    _sum: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedIntFilterSchema).optional(),
    _max: z.lazy(() => NestedIntFilterSchema).optional(),
});

export const NestedEnumUserTierFilterSchema: z.ZodType<Prisma.NestedEnumUserTierFilter> = z.strictObject({
    equals: z.lazy(() => UserTierSchema).optional(),
    in: z
        .lazy(() => UserTierSchema)
        .array()
        .optional(),
    notIn: z
        .lazy(() => UserTierSchema)
        .array()
        .optional(),
    not: z.union([z.lazy(() => UserTierSchema), z.lazy(() => NestedEnumUserTierFilterSchema)]).optional(),
});

export const NestedBoolFilterSchema: z.ZodType<Prisma.NestedBoolFilter> = z.strictObject({
    equals: z.boolean().optional(),
    not: z.union([z.boolean(), z.lazy(() => NestedBoolFilterSchema)]).optional(),
});

export const NestedEnumUserTierWithAggregatesFilterSchema: z.ZodType<Prisma.NestedEnumUserTierWithAggregatesFilter> =
    z.strictObject({
        equals: z.lazy(() => UserTierSchema).optional(),
        in: z
            .lazy(() => UserTierSchema)
            .array()
            .optional(),
        notIn: z
            .lazy(() => UserTierSchema)
            .array()
            .optional(),
        not: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => NestedEnumUserTierWithAggregatesFilterSchema)])
            .optional(),
        _count: z.lazy(() => NestedIntFilterSchema).optional(),
        _min: z.lazy(() => NestedEnumUserTierFilterSchema).optional(),
        _max: z.lazy(() => NestedEnumUserTierFilterSchema).optional(),
    });

export const NestedBoolWithAggregatesFilterSchema: z.ZodType<Prisma.NestedBoolWithAggregatesFilter> = z.strictObject({
    equals: z.boolean().optional(),
    not: z.union([z.boolean(), z.lazy(() => NestedBoolWithAggregatesFilterSchema)]).optional(),
    _count: z.lazy(() => NestedIntFilterSchema).optional(),
    _min: z.lazy(() => NestedBoolFilterSchema).optional(),
    _max: z.lazy(() => NestedBoolFilterSchema).optional(),
});

export const UserCreateWithoutCountersInputSchema: z.ZodType<Prisma.UserCreateWithoutCountersInput> = z.strictObject({
    id: z.uuid().optional(),
    email: z.string(),
    username: z.string().optional().nullable(),
    usernameKey: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    googleSubject: z.string().optional().nullable(),
    appleSubject: z.string().optional().nullable(),
    appleRefreshToken: z.string().optional().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
    tier: z.lazy(() => UserTierSchema).optional(),
    emailVerifiedAt: z.coerce.date().optional().nullable(),
    sessionVersion: z.number().int().optional(),
    premiumExpiresAt: z.coerce.date().optional().nullable(),
    billingCheckedAt: z.coerce.date().optional().nullable(),
    billingSandbox: z.boolean().optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
});

export const UserUncheckedCreateWithoutCountersInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutCountersInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutCountersInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutCountersInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutCountersInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutCountersInputSchema),
        ]),
    });

export const CounterShareCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareCreateWithoutCounterInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        user: z.lazy(() => UserCreateNestedOneWithoutSharedCountersInputSchema),
    });

export const CounterShareUncheckedCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUncheckedCreateWithoutCounterInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
    });

export const CounterShareCreateOrConnectWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareCreateOrConnectWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
            z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterShareCreateManyCounterInputEnvelopeSchema: z.ZodType<Prisma.CounterShareCreateManyCounterInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterShareCreateManyCounterInputSchema),
            z.lazy(() => CounterShareCreateManyCounterInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterActivityCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityCreateWithoutCounterInput> =
    z.strictObject({
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
        user: z.lazy(() => UserCreateNestedOneWithoutCounterActivityInputSchema),
    });

export const CounterActivityUncheckedCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUncheckedCreateWithoutCounterInput> =
    z.strictObject({
        userId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
    });

export const CounterActivityCreateOrConnectWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityCreateOrConnectWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
            z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterActivityCreateManyCounterInputEnvelopeSchema: z.ZodType<Prisma.CounterActivityCreateManyCounterInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterActivityCreateManyCounterInputSchema),
            z.lazy(() => CounterActivityCreateManyCounterInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterChangeCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeCreateWithoutCounterInput> =
    z.strictObject({
        id: z.bigint().optional(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
        user: z.lazy(() => UserCreateNestedOneWithoutCounterChangesInputSchema).optional(),
    });

export const CounterChangeUncheckedCreateWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUncheckedCreateWithoutCounterInput> =
    z.strictObject({
        id: z.bigint().optional(),
        userId: z.string().optional().nullable(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
    });

export const CounterChangeCreateOrConnectWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeCreateOrConnectWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
            z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterChangeCreateManyCounterInputEnvelopeSchema: z.ZodType<Prisma.CounterChangeCreateManyCounterInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterChangeCreateManyCounterInputSchema),
            z.lazy(() => CounterChangeCreateManyCounterInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const UserUpsertWithoutCountersInputSchema: z.ZodType<Prisma.UserUpsertWithoutCountersInput> = z.strictObject({
    update: z.union([
        z.lazy(() => UserUpdateWithoutCountersInputSchema),
        z.lazy(() => UserUncheckedUpdateWithoutCountersInputSchema),
    ]),
    create: z.union([
        z.lazy(() => UserCreateWithoutCountersInputSchema),
        z.lazy(() => UserUncheckedCreateWithoutCountersInputSchema),
    ]),
    where: z.lazy(() => UserWhereInputSchema).optional(),
});

export const UserUpdateToOneWithWhereWithoutCountersInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutCountersInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutCountersInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutCountersInputSchema),
        ]),
    });

export const UserUpdateWithoutCountersInputSchema: z.ZodType<Prisma.UserUpdateWithoutCountersInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
    emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
});

export const UserUncheckedUpdateWithoutCountersInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutCountersInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const CounterShareUpsertWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUpsertWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterShareUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateWithoutCounterInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterShareCreateWithoutCounterInputSchema),
            z.lazy(() => CounterShareUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterShareUpdateWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUpdateWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterShareUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateWithoutCounterInputSchema),
        ]),
    });

export const CounterShareUpdateManyWithWhereWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUpdateManyWithWhereWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterShareUpdateManyMutationInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateManyWithoutCounterInputSchema),
        ]),
    });

export const CounterShareScalarWhereInputSchema: z.ZodType<Prisma.CounterShareScalarWhereInput> = z.strictObject({
    AND: z
        .union([
            z.lazy(() => CounterShareScalarWhereInputSchema),
            z.lazy(() => CounterShareScalarWhereInputSchema).array(),
        ])
        .optional(),
    OR: z
        .lazy(() => CounterShareScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([
            z.lazy(() => CounterShareScalarWhereInputSchema),
            z.lazy(() => CounterShareScalarWhereInputSchema).array(),
        ])
        .optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    status: z.union([z.lazy(() => EnumShareStatusFilterSchema), z.lazy(() => ShareStatusSchema)]).optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const CounterActivityUpsertWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUpsertWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterActivityUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateWithoutCounterInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterActivityCreateWithoutCounterInputSchema),
            z.lazy(() => CounterActivityUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterActivityUpdateWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUpdateWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterActivityUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateWithoutCounterInputSchema),
        ]),
    });

export const CounterActivityUpdateManyWithWhereWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUpdateManyWithWhereWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterActivityUpdateManyMutationInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateManyWithoutCounterInputSchema),
        ]),
    });

export const CounterActivityScalarWhereInputSchema: z.ZodType<Prisma.CounterActivityScalarWhereInput> = z.strictObject({
    AND: z
        .union([
            z.lazy(() => CounterActivityScalarWhereInputSchema),
            z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
        ])
        .optional(),
    OR: z
        .lazy(() => CounterActivityScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([
            z.lazy(() => CounterActivityScalarWhereInputSchema),
            z.lazy(() => CounterActivityScalarWhereInputSchema).array(),
        ])
        .optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    amount: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const CounterChangeUpsertWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUpsertWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterChangeUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateWithoutCounterInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterChangeCreateWithoutCounterInputSchema),
            z.lazy(() => CounterChangeUncheckedCreateWithoutCounterInputSchema),
        ]),
    });

export const CounterChangeUpdateWithWhereUniqueWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUpdateWithWhereUniqueWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterChangeUpdateWithoutCounterInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateWithoutCounterInputSchema),
        ]),
    });

export const CounterChangeUpdateManyWithWhereWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUpdateManyWithWhereWithoutCounterInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterChangeUpdateManyMutationInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateManyWithoutCounterInputSchema),
        ]),
    });

export const CounterChangeScalarWhereInputSchema: z.ZodType<Prisma.CounterChangeScalarWhereInput> = z.strictObject({
    AND: z
        .union([
            z.lazy(() => CounterChangeScalarWhereInputSchema),
            z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
        ])
        .optional(),
    OR: z
        .lazy(() => CounterChangeScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([
            z.lazy(() => CounterChangeScalarWhereInputSchema),
            z.lazy(() => CounterChangeScalarWhereInputSchema).array(),
        ])
        .optional(),
    id: z.union([z.lazy(() => BigIntFilterSchema), z.bigint()]).optional(),
    counterId: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z
        .union([z.lazy(() => UuidNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    amount: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    at: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const CounterCreateWithoutChangesInputSchema: z.ZodType<Prisma.CounterCreateWithoutChangesInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        owner: z.lazy(() => UserCreateNestedOneWithoutCountersInputSchema),
        shares: z.lazy(() => CounterShareCreateNestedManyWithoutCounterInputSchema).optional(),
        activity: z.lazy(() => CounterActivityCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterUncheckedCreateWithoutChangesInputSchema: z.ZodType<Prisma.CounterUncheckedCreateWithoutChangesInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        shares: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
        activity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterCreateOrConnectWithoutChangesInputSchema: z.ZodType<Prisma.CounterCreateOrConnectWithoutChangesInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterCreateWithoutChangesInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutChangesInputSchema),
        ]),
    });

export const UserCreateWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserCreateWithoutCounterChangesInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserUncheckedCreateWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutCounterChangesInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutCounterChangesInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutCounterChangesInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutCounterChangesInputSchema),
        ]),
    });

export const CounterUpsertWithoutChangesInputSchema: z.ZodType<Prisma.CounterUpsertWithoutChangesInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => CounterUpdateWithoutChangesInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutChangesInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterCreateWithoutChangesInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutChangesInputSchema),
        ]),
        where: z.lazy(() => CounterWhereInputSchema).optional(),
    });

export const CounterUpdateToOneWithWhereWithoutChangesInputSchema: z.ZodType<Prisma.CounterUpdateToOneWithWhereWithoutChangesInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => CounterUpdateWithoutChangesInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutChangesInputSchema),
        ]),
    });

export const CounterUpdateWithoutChangesInputSchema: z.ZodType<Prisma.CounterUpdateWithoutChangesInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        owner: z.lazy(() => UserUpdateOneRequiredWithoutCountersNestedInputSchema).optional(),
        shares: z.lazy(() => CounterShareUpdateManyWithoutCounterNestedInputSchema).optional(),
        activity: z.lazy(() => CounterActivityUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const CounterUncheckedUpdateWithoutChangesInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateWithoutChangesInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        shares: z.lazy(() => CounterShareUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
        activity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const UserUpsertWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserUpsertWithoutCounterChangesInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => UserUpdateWithoutCounterChangesInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutCounterChangesInputSchema),
        ]),
        create: z.union([
            z.lazy(() => UserCreateWithoutCounterChangesInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutCounterChangesInputSchema),
        ]),
        where: z.lazy(() => UserWhereInputSchema).optional(),
    });

export const UserUpdateToOneWithWhereWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutCounterChangesInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutCounterChangesInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutCounterChangesInputSchema),
        ]),
    });

export const UserUpdateWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserUpdateWithoutCounterChangesInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserUncheckedUpdateWithoutCounterChangesInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutCounterChangesInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const CounterCreateWithoutActivityInputSchema: z.ZodType<Prisma.CounterCreateWithoutActivityInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        owner: z.lazy(() => UserCreateNestedOneWithoutCountersInputSchema),
        shares: z.lazy(() => CounterShareCreateNestedManyWithoutCounterInputSchema).optional(),
        changes: z.lazy(() => CounterChangeCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterUncheckedCreateWithoutActivityInputSchema: z.ZodType<Prisma.CounterUncheckedCreateWithoutActivityInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        shares: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterCreateOrConnectWithoutActivityInputSchema: z.ZodType<Prisma.CounterCreateOrConnectWithoutActivityInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterCreateWithoutActivityInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutActivityInputSchema),
        ]),
    });

export const UserCreateWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserCreateWithoutCounterActivityInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserUncheckedCreateWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutCounterActivityInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutCounterActivityInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutCounterActivityInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutCounterActivityInputSchema),
        ]),
    });

export const CounterUpsertWithoutActivityInputSchema: z.ZodType<Prisma.CounterUpsertWithoutActivityInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => CounterUpdateWithoutActivityInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutActivityInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterCreateWithoutActivityInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutActivityInputSchema),
        ]),
        where: z.lazy(() => CounterWhereInputSchema).optional(),
    });

export const CounterUpdateToOneWithWhereWithoutActivityInputSchema: z.ZodType<Prisma.CounterUpdateToOneWithWhereWithoutActivityInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => CounterUpdateWithoutActivityInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutActivityInputSchema),
        ]),
    });

export const CounterUpdateWithoutActivityInputSchema: z.ZodType<Prisma.CounterUpdateWithoutActivityInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        owner: z.lazy(() => UserUpdateOneRequiredWithoutCountersNestedInputSchema).optional(),
        shares: z.lazy(() => CounterShareUpdateManyWithoutCounterNestedInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const CounterUncheckedUpdateWithoutActivityInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateWithoutActivityInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        shares: z.lazy(() => CounterShareUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const UserUpsertWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserUpsertWithoutCounterActivityInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => UserUpdateWithoutCounterActivityInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutCounterActivityInputSchema),
        ]),
        create: z.union([
            z.lazy(() => UserCreateWithoutCounterActivityInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutCounterActivityInputSchema),
        ]),
        where: z.lazy(() => UserWhereInputSchema).optional(),
    });

export const UserUpdateToOneWithWhereWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutCounterActivityInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutCounterActivityInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutCounterActivityInputSchema),
        ]),
    });

export const UserUpdateWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserUpdateWithoutCounterActivityInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserUncheckedUpdateWithoutCounterActivityInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutCounterActivityInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const CounterCreateWithoutSharesInputSchema: z.ZodType<Prisma.CounterCreateWithoutSharesInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    owner: z.lazy(() => UserCreateNestedOneWithoutCountersInputSchema),
    activity: z.lazy(() => CounterActivityCreateNestedManyWithoutCounterInputSchema).optional(),
    changes: z.lazy(() => CounterChangeCreateNestedManyWithoutCounterInputSchema).optional(),
});

export const CounterUncheckedCreateWithoutSharesInputSchema: z.ZodType<Prisma.CounterUncheckedCreateWithoutSharesInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        activity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterCreateOrConnectWithoutSharesInputSchema: z.ZodType<Prisma.CounterCreateOrConnectWithoutSharesInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterCreateWithoutSharesInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutSharesInputSchema),
        ]),
    });

export const UserCreateWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserCreateWithoutSharedCountersInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserUncheckedCreateWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutSharedCountersInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutSharedCountersInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutSharedCountersInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutSharedCountersInputSchema),
        ]),
    });

export const CounterUpsertWithoutSharesInputSchema: z.ZodType<Prisma.CounterUpsertWithoutSharesInput> = z.strictObject({
    update: z.union([
        z.lazy(() => CounterUpdateWithoutSharesInputSchema),
        z.lazy(() => CounterUncheckedUpdateWithoutSharesInputSchema),
    ]),
    create: z.union([
        z.lazy(() => CounterCreateWithoutSharesInputSchema),
        z.lazy(() => CounterUncheckedCreateWithoutSharesInputSchema),
    ]),
    where: z.lazy(() => CounterWhereInputSchema).optional(),
});

export const CounterUpdateToOneWithWhereWithoutSharesInputSchema: z.ZodType<Prisma.CounterUpdateToOneWithWhereWithoutSharesInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => CounterUpdateWithoutSharesInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutSharesInputSchema),
        ]),
    });

export const CounterUpdateWithoutSharesInputSchema: z.ZodType<Prisma.CounterUpdateWithoutSharesInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    owner: z.lazy(() => UserUpdateOneRequiredWithoutCountersNestedInputSchema).optional(),
    activity: z.lazy(() => CounterActivityUpdateManyWithoutCounterNestedInputSchema).optional(),
    changes: z.lazy(() => CounterChangeUpdateManyWithoutCounterNestedInputSchema).optional(),
});

export const CounterUncheckedUpdateWithoutSharesInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateWithoutSharesInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        activity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const UserUpsertWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserUpsertWithoutSharedCountersInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => UserUpdateWithoutSharedCountersInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutSharedCountersInputSchema),
        ]),
        create: z.union([
            z.lazy(() => UserCreateWithoutSharedCountersInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutSharedCountersInputSchema),
        ]),
        where: z.lazy(() => UserWhereInputSchema).optional(),
    });

export const UserUpdateToOneWithWhereWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutSharedCountersInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutSharedCountersInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutSharedCountersInputSchema),
        ]),
    });

export const UserUpdateWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserUpdateWithoutSharedCountersInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserUncheckedUpdateWithoutSharedCountersInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutSharedCountersInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserCreateWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserCreateWithoutRefreshTokensInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserUncheckedCreateWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutRefreshTokensInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutRefreshTokensInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutRefreshTokensInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutRefreshTokensInputSchema),
        ]),
    });

export const UserUpsertWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserUpsertWithoutRefreshTokensInput> =
    z.strictObject({
        update: z.union([
            z.lazy(() => UserUpdateWithoutRefreshTokensInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutRefreshTokensInputSchema),
        ]),
        create: z.union([
            z.lazy(() => UserCreateWithoutRefreshTokensInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutRefreshTokensInputSchema),
        ]),
        where: z.lazy(() => UserWhereInputSchema).optional(),
    });

export const UserUpdateToOneWithWhereWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutRefreshTokensInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutRefreshTokensInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutRefreshTokensInputSchema),
        ]),
    });

export const UserUpdateWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserUpdateWithoutRefreshTokensInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserUncheckedUpdateWithoutRefreshTokensInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutRefreshTokensInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        emailOtps: z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const UserCreateWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserCreateWithoutEmailOtpsInput> = z.strictObject({
    id: z.uuid().optional(),
    email: z.string(),
    username: z.string().optional().nullable(),
    usernameKey: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    googleSubject: z.string().optional().nullable(),
    appleSubject: z.string().optional().nullable(),
    appleRefreshToken: z.string().optional().nullable(),
    appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
    tier: z.lazy(() => UserTierSchema).optional(),
    emailVerifiedAt: z.coerce.date().optional().nullable(),
    sessionVersion: z.number().int().optional(),
    premiumExpiresAt: z.coerce.date().optional().nullable(),
    billingCheckedAt: z.coerce.date().optional().nullable(),
    billingSandbox: z.boolean().optional(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    counters: z.lazy(() => CounterCreateNestedManyWithoutOwnerInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareCreateNestedManyWithoutUserInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenCreateNestedManyWithoutUserInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityCreateNestedManyWithoutUserInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeCreateNestedManyWithoutUserInputSchema).optional(),
});

export const UserUncheckedCreateWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserUncheckedCreateWithoutEmailOtpsInput> =
    z.strictObject({
        id: z.uuid().optional(),
        email: z.string(),
        username: z.string().optional().nullable(),
        usernameKey: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        googleSubject: z.string().optional().nullable(),
        appleSubject: z.string().optional().nullable(),
        appleRefreshToken: z.string().optional().nullable(),
        appleCredentialUpdatedAt: z.coerce.date().optional().nullable(),
        tier: z.lazy(() => UserTierSchema).optional(),
        emailVerifiedAt: z.coerce.date().optional().nullable(),
        sessionVersion: z.number().int().optional(),
        premiumExpiresAt: z.coerce.date().optional().nullable(),
        billingCheckedAt: z.coerce.date().optional().nullable(),
        billingSandbox: z.boolean().optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counters: z.lazy(() => CounterUncheckedCreateNestedManyWithoutOwnerInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutUserInputSchema).optional(),
    });

export const UserCreateOrConnectWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutEmailOtpsInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => UserCreateWithoutEmailOtpsInputSchema),
            z.lazy(() => UserUncheckedCreateWithoutEmailOtpsInputSchema),
        ]),
    });

export const UserUpsertWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserUpsertWithoutEmailOtpsInput> = z.strictObject({
    update: z.union([
        z.lazy(() => UserUpdateWithoutEmailOtpsInputSchema),
        z.lazy(() => UserUncheckedUpdateWithoutEmailOtpsInputSchema),
    ]),
    create: z.union([
        z.lazy(() => UserCreateWithoutEmailOtpsInputSchema),
        z.lazy(() => UserUncheckedCreateWithoutEmailOtpsInputSchema),
    ]),
    where: z.lazy(() => UserWhereInputSchema).optional(),
});

export const UserUpdateToOneWithWhereWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserUpdateToOneWithWhereWithoutEmailOtpsInput> =
    z.strictObject({
        where: z.lazy(() => UserWhereInputSchema).optional(),
        data: z.union([
            z.lazy(() => UserUpdateWithoutEmailOtpsInputSchema),
            z.lazy(() => UserUncheckedUpdateWithoutEmailOtpsInputSchema),
        ]),
    });

export const UserUpdateWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserUpdateWithoutEmailOtpsInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    username: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    usernameKey: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    password: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    googleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleSubject: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleRefreshToken: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    appleCredentialUpdatedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    tier: z
        .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
        .optional(),
    emailVerifiedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    premiumExpiresAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingCheckedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    counters: z.lazy(() => CounterUpdateManyWithoutOwnerNestedInputSchema).optional(),
    sharedCounters: z.lazy(() => CounterShareUpdateManyWithoutUserNestedInputSchema).optional(),
    refreshTokens: z.lazy(() => RefreshTokenUpdateManyWithoutUserNestedInputSchema).optional(),
    counterActivity: z.lazy(() => CounterActivityUpdateManyWithoutUserNestedInputSchema).optional(),
    counterChanges: z.lazy(() => CounterChangeUpdateManyWithoutUserNestedInputSchema).optional(),
});

export const UserUncheckedUpdateWithoutEmailOtpsInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutEmailOtpsInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        email: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        username: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        usernameKey: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        password: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        googleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleSubject: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleRefreshToken: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        appleCredentialUpdatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        tier: z
            .union([z.lazy(() => UserTierSchema), z.lazy(() => EnumUserTierFieldUpdateOperationsInputSchema)])
            .optional(),
        emailVerifiedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        sessionVersion: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        premiumExpiresAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingCheckedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        billingSandbox: z.union([z.boolean(), z.lazy(() => BoolFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counters: z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
        sharedCounters: z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        refreshTokens: z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterActivity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
        counterChanges: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserNestedInputSchema).optional(),
    });

export const CounterCreateWithoutOwnerInputSchema: z.ZodType<Prisma.CounterCreateWithoutOwnerInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
    shares: z.lazy(() => CounterShareCreateNestedManyWithoutCounterInputSchema).optional(),
    activity: z.lazy(() => CounterActivityCreateNestedManyWithoutCounterInputSchema).optional(),
    changes: z.lazy(() => CounterChangeCreateNestedManyWithoutCounterInputSchema).optional(),
});

export const CounterUncheckedCreateWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUncheckedCreateWithoutOwnerInput> =
    z.strictObject({
        id: z.uuid().optional(),
        title: z.string(),
        count: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        increment: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional(),
        metric: z.string().optional().nullable(),
        goal: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
            .optional()
            .nullable(),
        color: z.string().optional().nullable(),
        type: z.lazy(() => CounterTypeSchema).optional(),
        inviteCode: z.string().optional().nullable(),
        resetInterval: z
            .lazy(() => ResetIntervalSchema)
            .optional()
            .nullable(),
        resetZone: z.string().optional().nullable(),
        resetWeekday: z.number().int().optional().nullable(),
        resetMonthDay: z.number().int().optional().nullable(),
        resetMinute: z.number().int().optional().nullable(),
        periodStart: z.coerce.date().optional().nullable(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        shares: z.lazy(() => CounterShareUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
        activity: z.lazy(() => CounterActivityUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedCreateNestedManyWithoutCounterInputSchema).optional(),
    });

export const CounterCreateOrConnectWithoutOwnerInputSchema: z.ZodType<Prisma.CounterCreateOrConnectWithoutOwnerInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterCreateWithoutOwnerInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
        ]),
    });

export const CounterCreateManyOwnerInputEnvelopeSchema: z.ZodType<Prisma.CounterCreateManyOwnerInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterCreateManyOwnerInputSchema),
            z.lazy(() => CounterCreateManyOwnerInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterShareCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterShareCreateWithoutUserInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
        counter: z.lazy(() => CounterCreateNestedOneWithoutSharesInputSchema),
    });

export const CounterShareUncheckedCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUncheckedCreateWithoutUserInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        counterId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
    });

export const CounterShareCreateOrConnectWithoutUserInputSchema: z.ZodType<Prisma.CounterShareCreateOrConnectWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterShareCreateWithoutUserInputSchema),
            z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterShareCreateManyUserInputEnvelopeSchema: z.ZodType<Prisma.CounterShareCreateManyUserInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterShareCreateManyUserInputSchema),
            z.lazy(() => CounterShareCreateManyUserInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const RefreshTokenCreateWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenCreateWithoutUserInput> =
    z.strictObject({
        id: z.uuid().optional(),
        sessionId: z.uuid().optional(),
        appVersion: z.string().optional().nullable(),
        expiresAt: z.coerce.date(),
        createdAt: z.coerce.date().optional(),
        rotatedAt: z.coerce.date().optional().nullable(),
        replacementId: z.string().optional().nullable(),
    });

export const RefreshTokenUncheckedCreateWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedCreateWithoutUserInput> =
    z.strictObject({
        id: z.uuid().optional(),
        sessionId: z.uuid().optional(),
        appVersion: z.string().optional().nullable(),
        expiresAt: z.coerce.date(),
        createdAt: z.coerce.date().optional(),
        rotatedAt: z.coerce.date().optional().nullable(),
        replacementId: z.string().optional().nullable(),
    });

export const RefreshTokenCreateOrConnectWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenCreateOrConnectWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => RefreshTokenWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
            z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const RefreshTokenCreateManyUserInputEnvelopeSchema: z.ZodType<Prisma.RefreshTokenCreateManyUserInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => RefreshTokenCreateManyUserInputSchema),
            z.lazy(() => RefreshTokenCreateManyUserInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const EmailOtpCreateWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpCreateWithoutUserInput> = z.strictObject({
    id: z.uuid().optional(),
    purpose: z.lazy(() => EmailOtpPurposeSchema),
    digest: z.string(),
    attempts: z.number().int().optional(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
});

export const EmailOtpUncheckedCreateWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUncheckedCreateWithoutUserInput> =
    z.strictObject({
        id: z.uuid().optional(),
        purpose: z.lazy(() => EmailOtpPurposeSchema),
        digest: z.string(),
        attempts: z.number().int().optional(),
        expiresAt: z.coerce.date(),
        consumedAt: z.coerce.date().optional().nullable(),
        createdAt: z.coerce.date().optional(),
    });

export const EmailOtpCreateOrConnectWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpCreateOrConnectWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => EmailOtpWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
            z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const EmailOtpCreateManyUserInputEnvelopeSchema: z.ZodType<Prisma.EmailOtpCreateManyUserInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => EmailOtpCreateManyUserInputSchema),
            z.lazy(() => EmailOtpCreateManyUserInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterActivityCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityCreateWithoutUserInput> =
    z.strictObject({
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
        counter: z.lazy(() => CounterCreateNestedOneWithoutActivityInputSchema),
    });

export const CounterActivityUncheckedCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUncheckedCreateWithoutUserInput> =
    z.strictObject({
        counterId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
    });

export const CounterActivityCreateOrConnectWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityCreateOrConnectWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
            z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterActivityCreateManyUserInputEnvelopeSchema: z.ZodType<Prisma.CounterActivityCreateManyUserInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterActivityCreateManyUserInputSchema),
            z.lazy(() => CounterActivityCreateManyUserInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterChangeCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeCreateWithoutUserInput> =
    z.strictObject({
        id: z.bigint().optional(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
        counter: z.lazy(() => CounterCreateNestedOneWithoutChangesInputSchema),
    });

export const CounterChangeUncheckedCreateWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUncheckedCreateWithoutUserInput> =
    z.strictObject({
        id: z.bigint().optional(),
        counterId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
    });

export const CounterChangeCreateOrConnectWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeCreateOrConnectWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        create: z.union([
            z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
            z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterChangeCreateManyUserInputEnvelopeSchema: z.ZodType<Prisma.CounterChangeCreateManyUserInputEnvelope> =
    z.strictObject({
        data: z.union([
            z.lazy(() => CounterChangeCreateManyUserInputSchema),
            z.lazy(() => CounterChangeCreateManyUserInputSchema).array(),
        ]),
        skipDuplicates: z.boolean().optional(),
    });

export const CounterUpsertWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUpsertWithWhereUniqueWithoutOwnerInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterUpdateWithoutOwnerInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutOwnerInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterCreateWithoutOwnerInputSchema),
            z.lazy(() => CounterUncheckedCreateWithoutOwnerInputSchema),
        ]),
    });

export const CounterUpdateWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUpdateWithWhereUniqueWithoutOwnerInput> =
    z.strictObject({
        where: z.lazy(() => CounterWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterUpdateWithoutOwnerInputSchema),
            z.lazy(() => CounterUncheckedUpdateWithoutOwnerInputSchema),
        ]),
    });

export const CounterUpdateManyWithWhereWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUpdateManyWithWhereWithoutOwnerInput> =
    z.strictObject({
        where: z.lazy(() => CounterScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterUpdateManyMutationInputSchema),
            z.lazy(() => CounterUncheckedUpdateManyWithoutOwnerInputSchema),
        ]),
    });

export const CounterScalarWhereInputSchema: z.ZodType<Prisma.CounterScalarWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => CounterScalarWhereInputSchema), z.lazy(() => CounterScalarWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => CounterScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => CounterScalarWhereInputSchema), z.lazy(() => CounterScalarWhereInputSchema).array()])
        .optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    title: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    count: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    increment: z
        .union([
            z.lazy(() => DecimalFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional(),
    metric: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    goal: z
        .union([
            z.lazy(() => DecimalNullableFilterSchema),
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    type: z.union([z.lazy(() => EnumCounterTypeFilterSchema), z.lazy(() => CounterTypeSchema)]).optional(),
    inviteCode: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    resetInterval: z
        .union([z.lazy(() => EnumResetIntervalNullableFilterSchema), z.lazy(() => ResetIntervalSchema)])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.lazy(() => IntNullableFilterSchema), z.number()])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    updatedAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const CounterShareUpsertWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUpsertWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterShareUpdateWithoutUserInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateWithoutUserInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterShareCreateWithoutUserInputSchema),
            z.lazy(() => CounterShareUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterShareUpdateWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUpdateWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterShareUpdateWithoutUserInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateWithoutUserInputSchema),
        ]),
    });

export const CounterShareUpdateManyWithWhereWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUpdateManyWithWhereWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterShareScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterShareUpdateManyMutationInputSchema),
            z.lazy(() => CounterShareUncheckedUpdateManyWithoutUserInputSchema),
        ]),
    });

export const RefreshTokenUpsertWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUpsertWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => RefreshTokenWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => RefreshTokenUpdateWithoutUserInputSchema),
            z.lazy(() => RefreshTokenUncheckedUpdateWithoutUserInputSchema),
        ]),
        create: z.union([
            z.lazy(() => RefreshTokenCreateWithoutUserInputSchema),
            z.lazy(() => RefreshTokenUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const RefreshTokenUpdateWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUpdateWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => RefreshTokenWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => RefreshTokenUpdateWithoutUserInputSchema),
            z.lazy(() => RefreshTokenUncheckedUpdateWithoutUserInputSchema),
        ]),
    });

export const RefreshTokenUpdateManyWithWhereWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUpdateManyWithWhereWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => RefreshTokenScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => RefreshTokenUpdateManyMutationInputSchema),
            z.lazy(() => RefreshTokenUncheckedUpdateManyWithoutUserInputSchema),
        ]),
    });

export const RefreshTokenScalarWhereInputSchema: z.ZodType<Prisma.RefreshTokenScalarWhereInput> = z.strictObject({
    AND: z
        .union([
            z.lazy(() => RefreshTokenScalarWhereInputSchema),
            z.lazy(() => RefreshTokenScalarWhereInputSchema).array(),
        ])
        .optional(),
    OR: z
        .lazy(() => RefreshTokenScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([
            z.lazy(() => RefreshTokenScalarWhereInputSchema),
            z.lazy(() => RefreshTokenScalarWhereInputSchema).array(),
        ])
        .optional(),
    id: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    sessionId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    appVersion: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
    expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    rotatedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    replacementId: z
        .union([z.lazy(() => StringNullableFilterSchema), z.string()])
        .optional()
        .nullable(),
});

export const EmailOtpUpsertWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUpsertWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => EmailOtpWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => EmailOtpUpdateWithoutUserInputSchema),
            z.lazy(() => EmailOtpUncheckedUpdateWithoutUserInputSchema),
        ]),
        create: z.union([
            z.lazy(() => EmailOtpCreateWithoutUserInputSchema),
            z.lazy(() => EmailOtpUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const EmailOtpUpdateWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUpdateWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => EmailOtpWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => EmailOtpUpdateWithoutUserInputSchema),
            z.lazy(() => EmailOtpUncheckedUpdateWithoutUserInputSchema),
        ]),
    });

export const EmailOtpUpdateManyWithWhereWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUpdateManyWithWhereWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => EmailOtpScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => EmailOtpUpdateManyMutationInputSchema),
            z.lazy(() => EmailOtpUncheckedUpdateManyWithoutUserInputSchema),
        ]),
    });

export const EmailOtpScalarWhereInputSchema: z.ZodType<Prisma.EmailOtpScalarWhereInput> = z.strictObject({
    AND: z
        .union([z.lazy(() => EmailOtpScalarWhereInputSchema), z.lazy(() => EmailOtpScalarWhereInputSchema).array()])
        .optional(),
    OR: z
        .lazy(() => EmailOtpScalarWhereInputSchema)
        .array()
        .optional(),
    NOT: z
        .union([z.lazy(() => EmailOtpScalarWhereInputSchema), z.lazy(() => EmailOtpScalarWhereInputSchema).array()])
        .optional(),
    id: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    userId: z.union([z.lazy(() => UuidFilterSchema), z.string()]).optional(),
    purpose: z.union([z.lazy(() => EnumEmailOtpPurposeFilterSchema), z.lazy(() => EmailOtpPurposeSchema)]).optional(),
    digest: z.union([z.lazy(() => StringFilterSchema), z.string()]).optional(),
    attempts: z.union([z.lazy(() => IntFilterSchema), z.number()]).optional(),
    expiresAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
    consumedAt: z
        .union([z.lazy(() => DateTimeNullableFilterSchema), z.coerce.date()])
        .optional()
        .nullable(),
    createdAt: z.union([z.lazy(() => DateTimeFilterSchema), z.coerce.date()]).optional(),
});

export const CounterActivityUpsertWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUpsertWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterActivityUpdateWithoutUserInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateWithoutUserInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterActivityCreateWithoutUserInputSchema),
            z.lazy(() => CounterActivityUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterActivityUpdateWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUpdateWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterActivityUpdateWithoutUserInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateWithoutUserInputSchema),
        ]),
    });

export const CounterActivityUpdateManyWithWhereWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUpdateManyWithWhereWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterActivityScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterActivityUpdateManyMutationInputSchema),
            z.lazy(() => CounterActivityUncheckedUpdateManyWithoutUserInputSchema),
        ]),
    });

export const CounterChangeUpsertWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUpsertWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        update: z.union([
            z.lazy(() => CounterChangeUpdateWithoutUserInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateWithoutUserInputSchema),
        ]),
        create: z.union([
            z.lazy(() => CounterChangeCreateWithoutUserInputSchema),
            z.lazy(() => CounterChangeUncheckedCreateWithoutUserInputSchema),
        ]),
    });

export const CounterChangeUpdateWithWhereUniqueWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUpdateWithWhereUniqueWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeWhereUniqueInputSchema),
        data: z.union([
            z.lazy(() => CounterChangeUpdateWithoutUserInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateWithoutUserInputSchema),
        ]),
    });

export const CounterChangeUpdateManyWithWhereWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUpdateManyWithWhereWithoutUserInput> =
    z.strictObject({
        where: z.lazy(() => CounterChangeScalarWhereInputSchema),
        data: z.union([
            z.lazy(() => CounterChangeUpdateManyMutationInputSchema),
            z.lazy(() => CounterChangeUncheckedUpdateManyWithoutUserInputSchema),
        ]),
    });

export const CounterShareCreateManyCounterInputSchema: z.ZodType<Prisma.CounterShareCreateManyCounterInput> =
    z.strictObject({
        id: z.uuid().optional(),
        status: z.lazy(() => ShareStatusSchema).optional(),
        userId: z.string(),
        createdAt: z.coerce.date().optional(),
        updatedAt: z.coerce.date().optional(),
    });

export const CounterActivityCreateManyCounterInputSchema: z.ZodType<Prisma.CounterActivityCreateManyCounterInput> =
    z.strictObject({
        userId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
    });

export const CounterChangeCreateManyCounterInputSchema: z.ZodType<Prisma.CounterChangeCreateManyCounterInput> =
    z.strictObject({
        id: z.bigint().optional(),
        userId: z.string().optional().nullable(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
    });

export const CounterShareUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUpdateWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        user: z.lazy(() => UserUpdateOneRequiredWithoutSharedCountersNestedInputSchema).optional(),
    });

export const CounterShareUncheckedUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareUncheckedUpdateManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateManyWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUpdateWithoutCounterInput> =
    z.strictObject({
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        user: z.lazy(() => UserUpdateOneRequiredWithoutCounterActivityNestedInputSchema).optional(),
    });

export const CounterActivityUncheckedUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateWithoutCounterInput> =
    z.strictObject({
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityUncheckedUpdateManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateManyWithoutCounterInput> =
    z.strictObject({
        userId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUpdateWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        user: z.lazy(() => UserUpdateOneWithoutCounterChangesNestedInputSchema).optional(),
    });

export const CounterChangeUncheckedUpdateWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        userId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeUncheckedUpdateManyWithoutCounterInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateManyWithoutCounterInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        userId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterCreateManyOwnerInputSchema: z.ZodType<Prisma.CounterCreateManyOwnerInput> = z.strictObject({
    id: z.uuid().optional(),
    title: z.string(),
    count: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    increment: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional(),
    metric: z.string().optional().nullable(),
    goal: z
        .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
        .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' })
        .optional()
        .nullable(),
    color: z.string().optional().nullable(),
    type: z.lazy(() => CounterTypeSchema).optional(),
    inviteCode: z.string().optional().nullable(),
    resetInterval: z
        .lazy(() => ResetIntervalSchema)
        .optional()
        .nullable(),
    resetZone: z.string().optional().nullable(),
    resetWeekday: z.number().int().optional().nullable(),
    resetMonthDay: z.number().int().optional().nullable(),
    resetMinute: z.number().int().optional().nullable(),
    periodStart: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const CounterShareCreateManyUserInputSchema: z.ZodType<Prisma.CounterShareCreateManyUserInput> = z.strictObject({
    id: z.uuid().optional(),
    status: z.lazy(() => ShareStatusSchema).optional(),
    counterId: z.string(),
    createdAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date().optional(),
});

export const RefreshTokenCreateManyUserInputSchema: z.ZodType<Prisma.RefreshTokenCreateManyUserInput> = z.strictObject({
    id: z.uuid().optional(),
    sessionId: z.uuid().optional(),
    appVersion: z.string().optional().nullable(),
    expiresAt: z.coerce.date(),
    createdAt: z.coerce.date().optional(),
    rotatedAt: z.coerce.date().optional().nullable(),
    replacementId: z.string().optional().nullable(),
});

export const EmailOtpCreateManyUserInputSchema: z.ZodType<Prisma.EmailOtpCreateManyUserInput> = z.strictObject({
    id: z.uuid().optional(),
    purpose: z.lazy(() => EmailOtpPurposeSchema),
    digest: z.string(),
    attempts: z.number().int().optional(),
    expiresAt: z.coerce.date(),
    consumedAt: z.coerce.date().optional().nullable(),
    createdAt: z.coerce.date().optional(),
});

export const CounterActivityCreateManyUserInputSchema: z.ZodType<Prisma.CounterActivityCreateManyUserInput> =
    z.strictObject({
        counterId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date().optional(),
    });

export const CounterChangeCreateManyUserInputSchema: z.ZodType<Prisma.CounterChangeCreateManyUserInput> =
    z.strictObject({
        id: z.bigint().optional(),
        counterId: z.string(),
        amount: z
            .union([z.number(), z.string(), z.instanceof(Decimal), z.instanceof(Prisma.Decimal), DecimalJsLikeSchema])
            .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
        at: z.coerce.date(),
    });

export const CounterUpdateWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUpdateWithoutOwnerInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    count: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    increment: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
        ])
        .optional(),
    metric: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    goal: z
        .union([
            z
                .union([
                    z.number(),
                    z.string(),
                    z.instanceof(Decimal),
                    z.instanceof(Prisma.Decimal),
                    DecimalJsLikeSchema,
                ])
                .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
            z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    color: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    type: z
        .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
        .optional(),
    inviteCode: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetInterval: z
        .union([
            z.lazy(() => ResetIntervalSchema),
            z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
        ])
        .optional()
        .nullable(),
    resetZone: z
        .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetWeekday: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMonthDay: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    resetMinute: z
        .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    periodStart: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    shares: z.lazy(() => CounterShareUpdateManyWithoutCounterNestedInputSchema).optional(),
    activity: z.lazy(() => CounterActivityUpdateManyWithoutCounterNestedInputSchema).optional(),
    changes: z.lazy(() => CounterChangeUpdateManyWithoutCounterNestedInputSchema).optional(),
});

export const CounterUncheckedUpdateWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateWithoutOwnerInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        shares: z.lazy(() => CounterShareUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
        activity: z.lazy(() => CounterActivityUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
        changes: z.lazy(() => CounterChangeUncheckedUpdateManyWithoutCounterNestedInputSchema).optional(),
    });

export const CounterUncheckedUpdateManyWithoutOwnerInputSchema: z.ZodType<Prisma.CounterUncheckedUpdateManyWithoutOwnerInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        title: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        count: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        increment: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        metric: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        goal: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => NullableDecimalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        color: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        type: z
            .union([z.lazy(() => CounterTypeSchema), z.lazy(() => EnumCounterTypeFieldUpdateOperationsInputSchema)])
            .optional(),
        inviteCode: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetInterval: z
            .union([
                z.lazy(() => ResetIntervalSchema),
                z.lazy(() => NullableEnumResetIntervalFieldUpdateOperationsInputSchema),
            ])
            .optional()
            .nullable(),
        resetZone: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetWeekday: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMonthDay: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        resetMinute: z
            .union([z.number().int(), z.lazy(() => NullableIntFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        periodStart: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counter: z.lazy(() => CounterUpdateOneRequiredWithoutSharesNestedInputSchema).optional(),
    });

export const CounterShareUncheckedUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterShareUncheckedUpdateManyWithoutUserInputSchema: z.ZodType<Prisma.CounterShareUncheckedUpdateManyWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        status: z
            .union([z.lazy(() => ShareStatusSchema), z.lazy(() => EnumShareStatusFieldUpdateOperationsInputSchema)])
            .optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        updatedAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const RefreshTokenUpdateWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const RefreshTokenUncheckedUpdateWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const RefreshTokenUncheckedUpdateManyWithoutUserInputSchema: z.ZodType<Prisma.RefreshTokenUncheckedUpdateManyWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        sessionId: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        appVersion: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        rotatedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        replacementId: z
            .union([z.string(), z.lazy(() => NullableStringFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
    });

export const EmailOtpUpdateWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUpdateWithoutUserInput> = z.strictObject({
    id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    purpose: z
        .union([z.lazy(() => EmailOtpPurposeSchema), z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema)])
        .optional(),
    digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
    attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
    expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    consumedAt: z
        .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
        .optional()
        .nullable(),
    createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
});

export const EmailOtpUncheckedUpdateWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUncheckedUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        purpose: z
            .union([
                z.lazy(() => EmailOtpPurposeSchema),
                z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        consumedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const EmailOtpUncheckedUpdateManyWithoutUserInputSchema: z.ZodType<Prisma.EmailOtpUncheckedUpdateManyWithoutUserInput> =
    z.strictObject({
        id: z.union([z.uuid(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        purpose: z
            .union([
                z.lazy(() => EmailOtpPurposeSchema),
                z.lazy(() => EnumEmailOtpPurposeFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        digest: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        attempts: z.union([z.number().int(), z.lazy(() => IntFieldUpdateOperationsInputSchema)]).optional(),
        expiresAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        consumedAt: z
            .union([z.coerce.date(), z.lazy(() => NullableDateTimeFieldUpdateOperationsInputSchema)])
            .optional()
            .nullable(),
        createdAt: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUpdateWithoutUserInput> =
    z.strictObject({
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counter: z.lazy(() => CounterUpdateOneRequiredWithoutActivityNestedInputSchema).optional(),
    });

export const CounterActivityUncheckedUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateWithoutUserInput> =
    z.strictObject({
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterActivityUncheckedUpdateManyWithoutUserInputSchema: z.ZodType<Prisma.CounterActivityUncheckedUpdateManyWithoutUserInput> =
    z.strictObject({
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
        counter: z.lazy(() => CounterUpdateOneRequiredWithoutChangesNestedInputSchema).optional(),
    });

export const CounterChangeUncheckedUpdateWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateWithoutUserInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

export const CounterChangeUncheckedUpdateManyWithoutUserInputSchema: z.ZodType<Prisma.CounterChangeUncheckedUpdateManyWithoutUserInput> =
    z.strictObject({
        id: z.union([z.bigint(), z.lazy(() => BigIntFieldUpdateOperationsInputSchema)]).optional(),
        counterId: z.union([z.string(), z.lazy(() => StringFieldUpdateOperationsInputSchema)]).optional(),
        amount: z
            .union([
                z
                    .union([
                        z.number(),
                        z.string(),
                        z.instanceof(Decimal),
                        z.instanceof(Prisma.Decimal),
                        DecimalJsLikeSchema,
                    ])
                    .refine((v) => isValidDecimalInput(v), { message: 'Must be a Decimal' }),
                z.lazy(() => DecimalFieldUpdateOperationsInputSchema),
            ])
            .optional(),
        at: z.union([z.coerce.date(), z.lazy(() => DateTimeFieldUpdateOperationsInputSchema)]).optional(),
    });

/////////////////////////////////////////
// ARGS
/////////////////////////////////////////

export const CounterFindFirstArgsSchema: z.ZodType<Prisma.CounterFindFirstArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereInputSchema.optional(),
        orderBy: z
            .union([CounterOrderByWithRelationInputSchema.array(), CounterOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterScalarFieldEnumSchema, CounterScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterFindFirstOrThrowArgsSchema: z.ZodType<Prisma.CounterFindFirstOrThrowArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereInputSchema.optional(),
        orderBy: z
            .union([CounterOrderByWithRelationInputSchema.array(), CounterOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterScalarFieldEnumSchema, CounterScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterFindManyArgsSchema: z.ZodType<Prisma.CounterFindManyArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereInputSchema.optional(),
        orderBy: z
            .union([CounterOrderByWithRelationInputSchema.array(), CounterOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterScalarFieldEnumSchema, CounterScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterAggregateArgsSchema: z.ZodType<Prisma.CounterAggregateArgs> = z
    .object({
        where: CounterWhereInputSchema.optional(),
        orderBy: z
            .union([CounterOrderByWithRelationInputSchema.array(), CounterOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterGroupByArgsSchema: z.ZodType<Prisma.CounterGroupByArgs> = z
    .object({
        where: CounterWhereInputSchema.optional(),
        orderBy: z
            .union([CounterOrderByWithAggregationInputSchema.array(), CounterOrderByWithAggregationInputSchema])
            .optional(),
        by: CounterScalarFieldEnumSchema.array(),
        having: CounterScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterFindUniqueArgsSchema: z.ZodType<Prisma.CounterFindUniqueArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereUniqueInputSchema,
    })
    .strict();

export const CounterFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.CounterFindUniqueOrThrowArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereUniqueInputSchema,
    })
    .strict();

export const CounterChangeFindFirstArgsSchema: z.ZodType<Prisma.CounterChangeFindFirstArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereInputSchema.optional(),
        orderBy: z
            .union([CounterChangeOrderByWithRelationInputSchema.array(), CounterChangeOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterChangeWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterChangeScalarFieldEnumSchema, CounterChangeScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterChangeFindFirstOrThrowArgsSchema: z.ZodType<Prisma.CounterChangeFindFirstOrThrowArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereInputSchema.optional(),
        orderBy: z
            .union([CounterChangeOrderByWithRelationInputSchema.array(), CounterChangeOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterChangeWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterChangeScalarFieldEnumSchema, CounterChangeScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterChangeFindManyArgsSchema: z.ZodType<Prisma.CounterChangeFindManyArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereInputSchema.optional(),
        orderBy: z
            .union([CounterChangeOrderByWithRelationInputSchema.array(), CounterChangeOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterChangeWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterChangeScalarFieldEnumSchema, CounterChangeScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterChangeAggregateArgsSchema: z.ZodType<Prisma.CounterChangeAggregateArgs> = z
    .object({
        where: CounterChangeWhereInputSchema.optional(),
        orderBy: z
            .union([CounterChangeOrderByWithRelationInputSchema.array(), CounterChangeOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterChangeWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterChangeGroupByArgsSchema: z.ZodType<Prisma.CounterChangeGroupByArgs> = z
    .object({
        where: CounterChangeWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterChangeOrderByWithAggregationInputSchema.array(),
                CounterChangeOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: CounterChangeScalarFieldEnumSchema.array(),
        having: CounterChangeScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterChangeFindUniqueArgsSchema: z.ZodType<Prisma.CounterChangeFindUniqueArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereUniqueInputSchema,
    })
    .strict();

export const CounterChangeFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.CounterChangeFindUniqueOrThrowArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereUniqueInputSchema,
    })
    .strict();

export const CounterActivityFindFirstArgsSchema: z.ZodType<Prisma.CounterActivityFindFirstArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterActivityOrderByWithRelationInputSchema.array(),
                CounterActivityOrderByWithRelationInputSchema,
            ])
            .optional(),
        cursor: CounterActivityWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([CounterActivityScalarFieldEnumSchema, CounterActivityScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const CounterActivityFindFirstOrThrowArgsSchema: z.ZodType<Prisma.CounterActivityFindFirstOrThrowArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterActivityOrderByWithRelationInputSchema.array(),
                CounterActivityOrderByWithRelationInputSchema,
            ])
            .optional(),
        cursor: CounterActivityWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([CounterActivityScalarFieldEnumSchema, CounterActivityScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const CounterActivityFindManyArgsSchema: z.ZodType<Prisma.CounterActivityFindManyArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterActivityOrderByWithRelationInputSchema.array(),
                CounterActivityOrderByWithRelationInputSchema,
            ])
            .optional(),
        cursor: CounterActivityWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([CounterActivityScalarFieldEnumSchema, CounterActivityScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const CounterActivityAggregateArgsSchema: z.ZodType<Prisma.CounterActivityAggregateArgs> = z
    .object({
        where: CounterActivityWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterActivityOrderByWithRelationInputSchema.array(),
                CounterActivityOrderByWithRelationInputSchema,
            ])
            .optional(),
        cursor: CounterActivityWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterActivityGroupByArgsSchema: z.ZodType<Prisma.CounterActivityGroupByArgs> = z
    .object({
        where: CounterActivityWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterActivityOrderByWithAggregationInputSchema.array(),
                CounterActivityOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: CounterActivityScalarFieldEnumSchema.array(),
        having: CounterActivityScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterActivityFindUniqueArgsSchema: z.ZodType<Prisma.CounterActivityFindUniqueArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereUniqueInputSchema,
    })
    .strict();

export const CounterActivityFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.CounterActivityFindUniqueOrThrowArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereUniqueInputSchema,
    })
    .strict();

export const CounterShareFindFirstArgsSchema: z.ZodType<Prisma.CounterShareFindFirstArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereInputSchema.optional(),
        orderBy: z
            .union([CounterShareOrderByWithRelationInputSchema.array(), CounterShareOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterShareWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterShareScalarFieldEnumSchema, CounterShareScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterShareFindFirstOrThrowArgsSchema: z.ZodType<Prisma.CounterShareFindFirstOrThrowArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereInputSchema.optional(),
        orderBy: z
            .union([CounterShareOrderByWithRelationInputSchema.array(), CounterShareOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterShareWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterShareScalarFieldEnumSchema, CounterShareScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterShareFindManyArgsSchema: z.ZodType<Prisma.CounterShareFindManyArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereInputSchema.optional(),
        orderBy: z
            .union([CounterShareOrderByWithRelationInputSchema.array(), CounterShareOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterShareWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([CounterShareScalarFieldEnumSchema, CounterShareScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const CounterShareAggregateArgsSchema: z.ZodType<Prisma.CounterShareAggregateArgs> = z
    .object({
        where: CounterShareWhereInputSchema.optional(),
        orderBy: z
            .union([CounterShareOrderByWithRelationInputSchema.array(), CounterShareOrderByWithRelationInputSchema])
            .optional(),
        cursor: CounterShareWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterShareGroupByArgsSchema: z.ZodType<Prisma.CounterShareGroupByArgs> = z
    .object({
        where: CounterShareWhereInputSchema.optional(),
        orderBy: z
            .union([
                CounterShareOrderByWithAggregationInputSchema.array(),
                CounterShareOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: CounterShareScalarFieldEnumSchema.array(),
        having: CounterShareScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const CounterShareFindUniqueArgsSchema: z.ZodType<Prisma.CounterShareFindUniqueArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereUniqueInputSchema,
    })
    .strict();

export const CounterShareFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.CounterShareFindUniqueOrThrowArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereUniqueInputSchema,
    })
    .strict();

export const IdempotencyLogFindFirstArgsSchema: z.ZodType<Prisma.IdempotencyLogFindFirstArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereInputSchema.optional(),
        orderBy: z
            .union([IdempotencyLogOrderByWithRelationInputSchema.array(), IdempotencyLogOrderByWithRelationInputSchema])
            .optional(),
        cursor: IdempotencyLogWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([IdempotencyLogScalarFieldEnumSchema, IdempotencyLogScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const IdempotencyLogFindFirstOrThrowArgsSchema: z.ZodType<Prisma.IdempotencyLogFindFirstOrThrowArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereInputSchema.optional(),
        orderBy: z
            .union([IdempotencyLogOrderByWithRelationInputSchema.array(), IdempotencyLogOrderByWithRelationInputSchema])
            .optional(),
        cursor: IdempotencyLogWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([IdempotencyLogScalarFieldEnumSchema, IdempotencyLogScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const IdempotencyLogFindManyArgsSchema: z.ZodType<Prisma.IdempotencyLogFindManyArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereInputSchema.optional(),
        orderBy: z
            .union([IdempotencyLogOrderByWithRelationInputSchema.array(), IdempotencyLogOrderByWithRelationInputSchema])
            .optional(),
        cursor: IdempotencyLogWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([IdempotencyLogScalarFieldEnumSchema, IdempotencyLogScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const IdempotencyLogAggregateArgsSchema: z.ZodType<Prisma.IdempotencyLogAggregateArgs> = z
    .object({
        where: IdempotencyLogWhereInputSchema.optional(),
        orderBy: z
            .union([IdempotencyLogOrderByWithRelationInputSchema.array(), IdempotencyLogOrderByWithRelationInputSchema])
            .optional(),
        cursor: IdempotencyLogWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const IdempotencyLogGroupByArgsSchema: z.ZodType<Prisma.IdempotencyLogGroupByArgs> = z
    .object({
        where: IdempotencyLogWhereInputSchema.optional(),
        orderBy: z
            .union([
                IdempotencyLogOrderByWithAggregationInputSchema.array(),
                IdempotencyLogOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: IdempotencyLogScalarFieldEnumSchema.array(),
        having: IdempotencyLogScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const IdempotencyLogFindUniqueArgsSchema: z.ZodType<Prisma.IdempotencyLogFindUniqueArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereUniqueInputSchema,
    })
    .strict();

export const IdempotencyLogFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.IdempotencyLogFindUniqueOrThrowArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereUniqueInputSchema,
    })
    .strict();

export const RefreshTokenFindFirstArgsSchema: z.ZodType<Prisma.RefreshTokenFindFirstArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereInputSchema.optional(),
        orderBy: z
            .union([RefreshTokenOrderByWithRelationInputSchema.array(), RefreshTokenOrderByWithRelationInputSchema])
            .optional(),
        cursor: RefreshTokenWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([RefreshTokenScalarFieldEnumSchema, RefreshTokenScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const RefreshTokenFindFirstOrThrowArgsSchema: z.ZodType<Prisma.RefreshTokenFindFirstOrThrowArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereInputSchema.optional(),
        orderBy: z
            .union([RefreshTokenOrderByWithRelationInputSchema.array(), RefreshTokenOrderByWithRelationInputSchema])
            .optional(),
        cursor: RefreshTokenWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([RefreshTokenScalarFieldEnumSchema, RefreshTokenScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const RefreshTokenFindManyArgsSchema: z.ZodType<Prisma.RefreshTokenFindManyArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereInputSchema.optional(),
        orderBy: z
            .union([RefreshTokenOrderByWithRelationInputSchema.array(), RefreshTokenOrderByWithRelationInputSchema])
            .optional(),
        cursor: RefreshTokenWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([RefreshTokenScalarFieldEnumSchema, RefreshTokenScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const RefreshTokenAggregateArgsSchema: z.ZodType<Prisma.RefreshTokenAggregateArgs> = z
    .object({
        where: RefreshTokenWhereInputSchema.optional(),
        orderBy: z
            .union([RefreshTokenOrderByWithRelationInputSchema.array(), RefreshTokenOrderByWithRelationInputSchema])
            .optional(),
        cursor: RefreshTokenWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const RefreshTokenGroupByArgsSchema: z.ZodType<Prisma.RefreshTokenGroupByArgs> = z
    .object({
        where: RefreshTokenWhereInputSchema.optional(),
        orderBy: z
            .union([
                RefreshTokenOrderByWithAggregationInputSchema.array(),
                RefreshTokenOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: RefreshTokenScalarFieldEnumSchema.array(),
        having: RefreshTokenScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const RefreshTokenFindUniqueArgsSchema: z.ZodType<Prisma.RefreshTokenFindUniqueArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereUniqueInputSchema,
    })
    .strict();

export const RefreshTokenFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.RefreshTokenFindUniqueOrThrowArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereUniqueInputSchema,
    })
    .strict();

export const EmailOtpFindFirstArgsSchema: z.ZodType<Prisma.EmailOtpFindFirstArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereInputSchema.optional(),
        orderBy: z
            .union([EmailOtpOrderByWithRelationInputSchema.array(), EmailOtpOrderByWithRelationInputSchema])
            .optional(),
        cursor: EmailOtpWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([EmailOtpScalarFieldEnumSchema, EmailOtpScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const EmailOtpFindFirstOrThrowArgsSchema: z.ZodType<Prisma.EmailOtpFindFirstOrThrowArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereInputSchema.optional(),
        orderBy: z
            .union([EmailOtpOrderByWithRelationInputSchema.array(), EmailOtpOrderByWithRelationInputSchema])
            .optional(),
        cursor: EmailOtpWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([EmailOtpScalarFieldEnumSchema, EmailOtpScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const EmailOtpFindManyArgsSchema: z.ZodType<Prisma.EmailOtpFindManyArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereInputSchema.optional(),
        orderBy: z
            .union([EmailOtpOrderByWithRelationInputSchema.array(), EmailOtpOrderByWithRelationInputSchema])
            .optional(),
        cursor: EmailOtpWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([EmailOtpScalarFieldEnumSchema, EmailOtpScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const EmailOtpAggregateArgsSchema: z.ZodType<Prisma.EmailOtpAggregateArgs> = z
    .object({
        where: EmailOtpWhereInputSchema.optional(),
        orderBy: z
            .union([EmailOtpOrderByWithRelationInputSchema.array(), EmailOtpOrderByWithRelationInputSchema])
            .optional(),
        cursor: EmailOtpWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const EmailOtpGroupByArgsSchema: z.ZodType<Prisma.EmailOtpGroupByArgs> = z
    .object({
        where: EmailOtpWhereInputSchema.optional(),
        orderBy: z
            .union([EmailOtpOrderByWithAggregationInputSchema.array(), EmailOtpOrderByWithAggregationInputSchema])
            .optional(),
        by: EmailOtpScalarFieldEnumSchema.array(),
        having: EmailOtpScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const EmailOtpFindUniqueArgsSchema: z.ZodType<Prisma.EmailOtpFindUniqueArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereUniqueInputSchema,
    })
    .strict();

export const EmailOtpFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.EmailOtpFindUniqueOrThrowArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereUniqueInputSchema,
    })
    .strict();

export const LoginRateLimitFindFirstArgsSchema: z.ZodType<Prisma.LoginRateLimitFindFirstArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereInputSchema.optional(),
        orderBy: z
            .union([LoginRateLimitOrderByWithRelationInputSchema.array(), LoginRateLimitOrderByWithRelationInputSchema])
            .optional(),
        cursor: LoginRateLimitWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([LoginRateLimitScalarFieldEnumSchema, LoginRateLimitScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const LoginRateLimitFindFirstOrThrowArgsSchema: z.ZodType<Prisma.LoginRateLimitFindFirstOrThrowArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereInputSchema.optional(),
        orderBy: z
            .union([LoginRateLimitOrderByWithRelationInputSchema.array(), LoginRateLimitOrderByWithRelationInputSchema])
            .optional(),
        cursor: LoginRateLimitWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([LoginRateLimitScalarFieldEnumSchema, LoginRateLimitScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const LoginRateLimitFindManyArgsSchema: z.ZodType<Prisma.LoginRateLimitFindManyArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereInputSchema.optional(),
        orderBy: z
            .union([LoginRateLimitOrderByWithRelationInputSchema.array(), LoginRateLimitOrderByWithRelationInputSchema])
            .optional(),
        cursor: LoginRateLimitWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z
            .union([LoginRateLimitScalarFieldEnumSchema, LoginRateLimitScalarFieldEnumSchema.array()])
            .optional(),
    })
    .strict();

export const LoginRateLimitAggregateArgsSchema: z.ZodType<Prisma.LoginRateLimitAggregateArgs> = z
    .object({
        where: LoginRateLimitWhereInputSchema.optional(),
        orderBy: z
            .union([LoginRateLimitOrderByWithRelationInputSchema.array(), LoginRateLimitOrderByWithRelationInputSchema])
            .optional(),
        cursor: LoginRateLimitWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const LoginRateLimitGroupByArgsSchema: z.ZodType<Prisma.LoginRateLimitGroupByArgs> = z
    .object({
        where: LoginRateLimitWhereInputSchema.optional(),
        orderBy: z
            .union([
                LoginRateLimitOrderByWithAggregationInputSchema.array(),
                LoginRateLimitOrderByWithAggregationInputSchema,
            ])
            .optional(),
        by: LoginRateLimitScalarFieldEnumSchema.array(),
        having: LoginRateLimitScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const LoginRateLimitFindUniqueArgsSchema: z.ZodType<Prisma.LoginRateLimitFindUniqueArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereUniqueInputSchema,
    })
    .strict();

export const LoginRateLimitFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.LoginRateLimitFindUniqueOrThrowArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereUniqueInputSchema,
    })
    .strict();

export const UserFindFirstArgsSchema: z.ZodType<Prisma.UserFindFirstArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereInputSchema.optional(),
        orderBy: z.union([UserOrderByWithRelationInputSchema.array(), UserOrderByWithRelationInputSchema]).optional(),
        cursor: UserWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([UserScalarFieldEnumSchema, UserScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const UserFindFirstOrThrowArgsSchema: z.ZodType<Prisma.UserFindFirstOrThrowArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereInputSchema.optional(),
        orderBy: z.union([UserOrderByWithRelationInputSchema.array(), UserOrderByWithRelationInputSchema]).optional(),
        cursor: UserWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([UserScalarFieldEnumSchema, UserScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const UserFindManyArgsSchema: z.ZodType<Prisma.UserFindManyArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereInputSchema.optional(),
        orderBy: z.union([UserOrderByWithRelationInputSchema.array(), UserOrderByWithRelationInputSchema]).optional(),
        cursor: UserWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
        distinct: z.union([UserScalarFieldEnumSchema, UserScalarFieldEnumSchema.array()]).optional(),
    })
    .strict();

export const UserAggregateArgsSchema: z.ZodType<Prisma.UserAggregateArgs> = z
    .object({
        where: UserWhereInputSchema.optional(),
        orderBy: z.union([UserOrderByWithRelationInputSchema.array(), UserOrderByWithRelationInputSchema]).optional(),
        cursor: UserWhereUniqueInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const UserGroupByArgsSchema: z.ZodType<Prisma.UserGroupByArgs> = z
    .object({
        where: UserWhereInputSchema.optional(),
        orderBy: z
            .union([UserOrderByWithAggregationInputSchema.array(), UserOrderByWithAggregationInputSchema])
            .optional(),
        by: UserScalarFieldEnumSchema.array(),
        having: UserScalarWhereWithAggregatesInputSchema.optional(),
        take: z.number().optional(),
        skip: z.number().optional(),
    })
    .strict();

export const UserFindUniqueArgsSchema: z.ZodType<Prisma.UserFindUniqueArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereUniqueInputSchema,
    })
    .strict();

export const UserFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.UserFindUniqueOrThrowArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereUniqueInputSchema,
    })
    .strict();

export const CounterCreateArgsSchema: z.ZodType<Prisma.CounterCreateArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        data: z.union([CounterCreateInputSchema, CounterUncheckedCreateInputSchema]),
    })
    .strict();

export const CounterUpsertArgsSchema: z.ZodType<Prisma.CounterUpsertArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereUniqueInputSchema,
        create: z.union([CounterCreateInputSchema, CounterUncheckedCreateInputSchema]),
        update: z.union([CounterUpdateInputSchema, CounterUncheckedUpdateInputSchema]),
    })
    .strict();

export const CounterCreateManyArgsSchema: z.ZodType<Prisma.CounterCreateManyArgs> = z
    .object({
        data: z.union([CounterCreateManyInputSchema, CounterCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterCreateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterCreateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterCreateManyInputSchema, CounterCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterDeleteArgsSchema: z.ZodType<Prisma.CounterDeleteArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        where: CounterWhereUniqueInputSchema,
    })
    .strict();

export const CounterUpdateArgsSchema: z.ZodType<Prisma.CounterUpdateArgs> = z
    .object({
        select: CounterSelectSchema.optional(),
        include: CounterIncludeSchema.optional(),
        data: z.union([CounterUpdateInputSchema, CounterUncheckedUpdateInputSchema]),
        where: CounterWhereUniqueInputSchema,
    })
    .strict();

export const CounterUpdateManyArgsSchema: z.ZodType<Prisma.CounterUpdateManyArgs> = z
    .object({
        data: z.union([CounterUpdateManyMutationInputSchema, CounterUncheckedUpdateManyInputSchema]),
        where: CounterWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterUpdateManyMutationInputSchema, CounterUncheckedUpdateManyInputSchema]),
        where: CounterWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterDeleteManyArgsSchema: z.ZodType<Prisma.CounterDeleteManyArgs> = z
    .object({
        where: CounterWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterChangeCreateArgsSchema: z.ZodType<Prisma.CounterChangeCreateArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        data: z.union([CounterChangeCreateInputSchema, CounterChangeUncheckedCreateInputSchema]),
    })
    .strict();

export const CounterChangeUpsertArgsSchema: z.ZodType<Prisma.CounterChangeUpsertArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereUniqueInputSchema,
        create: z.union([CounterChangeCreateInputSchema, CounterChangeUncheckedCreateInputSchema]),
        update: z.union([CounterChangeUpdateInputSchema, CounterChangeUncheckedUpdateInputSchema]),
    })
    .strict();

export const CounterChangeCreateManyArgsSchema: z.ZodType<Prisma.CounterChangeCreateManyArgs> = z
    .object({
        data: z.union([CounterChangeCreateManyInputSchema, CounterChangeCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterChangeCreateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterChangeCreateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterChangeCreateManyInputSchema, CounterChangeCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterChangeDeleteArgsSchema: z.ZodType<Prisma.CounterChangeDeleteArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        where: CounterChangeWhereUniqueInputSchema,
    })
    .strict();

export const CounterChangeUpdateArgsSchema: z.ZodType<Prisma.CounterChangeUpdateArgs> = z
    .object({
        select: CounterChangeSelectSchema.optional(),
        include: CounterChangeIncludeSchema.optional(),
        data: z.union([CounterChangeUpdateInputSchema, CounterChangeUncheckedUpdateInputSchema]),
        where: CounterChangeWhereUniqueInputSchema,
    })
    .strict();

export const CounterChangeUpdateManyArgsSchema: z.ZodType<Prisma.CounterChangeUpdateManyArgs> = z
    .object({
        data: z.union([CounterChangeUpdateManyMutationInputSchema, CounterChangeUncheckedUpdateManyInputSchema]),
        where: CounterChangeWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterChangeUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterChangeUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterChangeUpdateManyMutationInputSchema, CounterChangeUncheckedUpdateManyInputSchema]),
        where: CounterChangeWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterChangeDeleteManyArgsSchema: z.ZodType<Prisma.CounterChangeDeleteManyArgs> = z
    .object({
        where: CounterChangeWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterActivityCreateArgsSchema: z.ZodType<Prisma.CounterActivityCreateArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        data: z.union([CounterActivityCreateInputSchema, CounterActivityUncheckedCreateInputSchema]),
    })
    .strict();

export const CounterActivityUpsertArgsSchema: z.ZodType<Prisma.CounterActivityUpsertArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereUniqueInputSchema,
        create: z.union([CounterActivityCreateInputSchema, CounterActivityUncheckedCreateInputSchema]),
        update: z.union([CounterActivityUpdateInputSchema, CounterActivityUncheckedUpdateInputSchema]),
    })
    .strict();

export const CounterActivityCreateManyArgsSchema: z.ZodType<Prisma.CounterActivityCreateManyArgs> = z
    .object({
        data: z.union([CounterActivityCreateManyInputSchema, CounterActivityCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterActivityCreateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterActivityCreateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterActivityCreateManyInputSchema, CounterActivityCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterActivityDeleteArgsSchema: z.ZodType<Prisma.CounterActivityDeleteArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        where: CounterActivityWhereUniqueInputSchema,
    })
    .strict();

export const CounterActivityUpdateArgsSchema: z.ZodType<Prisma.CounterActivityUpdateArgs> = z
    .object({
        select: CounterActivitySelectSchema.optional(),
        include: CounterActivityIncludeSchema.optional(),
        data: z.union([CounterActivityUpdateInputSchema, CounterActivityUncheckedUpdateInputSchema]),
        where: CounterActivityWhereUniqueInputSchema,
    })
    .strict();

export const CounterActivityUpdateManyArgsSchema: z.ZodType<Prisma.CounterActivityUpdateManyArgs> = z
    .object({
        data: z.union([CounterActivityUpdateManyMutationInputSchema, CounterActivityUncheckedUpdateManyInputSchema]),
        where: CounterActivityWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterActivityUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterActivityUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterActivityUpdateManyMutationInputSchema, CounterActivityUncheckedUpdateManyInputSchema]),
        where: CounterActivityWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterActivityDeleteManyArgsSchema: z.ZodType<Prisma.CounterActivityDeleteManyArgs> = z
    .object({
        where: CounterActivityWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterShareCreateArgsSchema: z.ZodType<Prisma.CounterShareCreateArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        data: z.union([CounterShareCreateInputSchema, CounterShareUncheckedCreateInputSchema]),
    })
    .strict();

export const CounterShareUpsertArgsSchema: z.ZodType<Prisma.CounterShareUpsertArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereUniqueInputSchema,
        create: z.union([CounterShareCreateInputSchema, CounterShareUncheckedCreateInputSchema]),
        update: z.union([CounterShareUpdateInputSchema, CounterShareUncheckedUpdateInputSchema]),
    })
    .strict();

export const CounterShareCreateManyArgsSchema: z.ZodType<Prisma.CounterShareCreateManyArgs> = z
    .object({
        data: z.union([CounterShareCreateManyInputSchema, CounterShareCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterShareCreateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterShareCreateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterShareCreateManyInputSchema, CounterShareCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const CounterShareDeleteArgsSchema: z.ZodType<Prisma.CounterShareDeleteArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        where: CounterShareWhereUniqueInputSchema,
    })
    .strict();

export const CounterShareUpdateArgsSchema: z.ZodType<Prisma.CounterShareUpdateArgs> = z
    .object({
        select: CounterShareSelectSchema.optional(),
        include: CounterShareIncludeSchema.optional(),
        data: z.union([CounterShareUpdateInputSchema, CounterShareUncheckedUpdateInputSchema]),
        where: CounterShareWhereUniqueInputSchema,
    })
    .strict();

export const CounterShareUpdateManyArgsSchema: z.ZodType<Prisma.CounterShareUpdateManyArgs> = z
    .object({
        data: z.union([CounterShareUpdateManyMutationInputSchema, CounterShareUncheckedUpdateManyInputSchema]),
        where: CounterShareWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterShareUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.CounterShareUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([CounterShareUpdateManyMutationInputSchema, CounterShareUncheckedUpdateManyInputSchema]),
        where: CounterShareWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const CounterShareDeleteManyArgsSchema: z.ZodType<Prisma.CounterShareDeleteManyArgs> = z
    .object({
        where: CounterShareWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const IdempotencyLogCreateArgsSchema: z.ZodType<Prisma.IdempotencyLogCreateArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        data: z.union([IdempotencyLogCreateInputSchema, IdempotencyLogUncheckedCreateInputSchema]),
    })
    .strict();

export const IdempotencyLogUpsertArgsSchema: z.ZodType<Prisma.IdempotencyLogUpsertArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereUniqueInputSchema,
        create: z.union([IdempotencyLogCreateInputSchema, IdempotencyLogUncheckedCreateInputSchema]),
        update: z.union([IdempotencyLogUpdateInputSchema, IdempotencyLogUncheckedUpdateInputSchema]),
    })
    .strict();

export const IdempotencyLogCreateManyArgsSchema: z.ZodType<Prisma.IdempotencyLogCreateManyArgs> = z
    .object({
        data: z.union([IdempotencyLogCreateManyInputSchema, IdempotencyLogCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const IdempotencyLogCreateManyAndReturnArgsSchema: z.ZodType<Prisma.IdempotencyLogCreateManyAndReturnArgs> = z
    .object({
        data: z.union([IdempotencyLogCreateManyInputSchema, IdempotencyLogCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const IdempotencyLogDeleteArgsSchema: z.ZodType<Prisma.IdempotencyLogDeleteArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        where: IdempotencyLogWhereUniqueInputSchema,
    })
    .strict();

export const IdempotencyLogUpdateArgsSchema: z.ZodType<Prisma.IdempotencyLogUpdateArgs> = z
    .object({
        select: IdempotencyLogSelectSchema.optional(),
        data: z.union([IdempotencyLogUpdateInputSchema, IdempotencyLogUncheckedUpdateInputSchema]),
        where: IdempotencyLogWhereUniqueInputSchema,
    })
    .strict();

export const IdempotencyLogUpdateManyArgsSchema: z.ZodType<Prisma.IdempotencyLogUpdateManyArgs> = z
    .object({
        data: z.union([IdempotencyLogUpdateManyMutationInputSchema, IdempotencyLogUncheckedUpdateManyInputSchema]),
        where: IdempotencyLogWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const IdempotencyLogUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.IdempotencyLogUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([IdempotencyLogUpdateManyMutationInputSchema, IdempotencyLogUncheckedUpdateManyInputSchema]),
        where: IdempotencyLogWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const IdempotencyLogDeleteManyArgsSchema: z.ZodType<Prisma.IdempotencyLogDeleteManyArgs> = z
    .object({
        where: IdempotencyLogWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const RefreshTokenCreateArgsSchema: z.ZodType<Prisma.RefreshTokenCreateArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        data: z.union([RefreshTokenCreateInputSchema, RefreshTokenUncheckedCreateInputSchema]),
    })
    .strict();

export const RefreshTokenUpsertArgsSchema: z.ZodType<Prisma.RefreshTokenUpsertArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereUniqueInputSchema,
        create: z.union([RefreshTokenCreateInputSchema, RefreshTokenUncheckedCreateInputSchema]),
        update: z.union([RefreshTokenUpdateInputSchema, RefreshTokenUncheckedUpdateInputSchema]),
    })
    .strict();

export const RefreshTokenCreateManyArgsSchema: z.ZodType<Prisma.RefreshTokenCreateManyArgs> = z
    .object({
        data: z.union([RefreshTokenCreateManyInputSchema, RefreshTokenCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const RefreshTokenCreateManyAndReturnArgsSchema: z.ZodType<Prisma.RefreshTokenCreateManyAndReturnArgs> = z
    .object({
        data: z.union([RefreshTokenCreateManyInputSchema, RefreshTokenCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const RefreshTokenDeleteArgsSchema: z.ZodType<Prisma.RefreshTokenDeleteArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        where: RefreshTokenWhereUniqueInputSchema,
    })
    .strict();

export const RefreshTokenUpdateArgsSchema: z.ZodType<Prisma.RefreshTokenUpdateArgs> = z
    .object({
        select: RefreshTokenSelectSchema.optional(),
        include: RefreshTokenIncludeSchema.optional(),
        data: z.union([RefreshTokenUpdateInputSchema, RefreshTokenUncheckedUpdateInputSchema]),
        where: RefreshTokenWhereUniqueInputSchema,
    })
    .strict();

export const RefreshTokenUpdateManyArgsSchema: z.ZodType<Prisma.RefreshTokenUpdateManyArgs> = z
    .object({
        data: z.union([RefreshTokenUpdateManyMutationInputSchema, RefreshTokenUncheckedUpdateManyInputSchema]),
        where: RefreshTokenWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const RefreshTokenUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.RefreshTokenUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([RefreshTokenUpdateManyMutationInputSchema, RefreshTokenUncheckedUpdateManyInputSchema]),
        where: RefreshTokenWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const RefreshTokenDeleteManyArgsSchema: z.ZodType<Prisma.RefreshTokenDeleteManyArgs> = z
    .object({
        where: RefreshTokenWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const EmailOtpCreateArgsSchema: z.ZodType<Prisma.EmailOtpCreateArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        data: z.union([EmailOtpCreateInputSchema, EmailOtpUncheckedCreateInputSchema]),
    })
    .strict();

export const EmailOtpUpsertArgsSchema: z.ZodType<Prisma.EmailOtpUpsertArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereUniqueInputSchema,
        create: z.union([EmailOtpCreateInputSchema, EmailOtpUncheckedCreateInputSchema]),
        update: z.union([EmailOtpUpdateInputSchema, EmailOtpUncheckedUpdateInputSchema]),
    })
    .strict();

export const EmailOtpCreateManyArgsSchema: z.ZodType<Prisma.EmailOtpCreateManyArgs> = z
    .object({
        data: z.union([EmailOtpCreateManyInputSchema, EmailOtpCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const EmailOtpCreateManyAndReturnArgsSchema: z.ZodType<Prisma.EmailOtpCreateManyAndReturnArgs> = z
    .object({
        data: z.union([EmailOtpCreateManyInputSchema, EmailOtpCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const EmailOtpDeleteArgsSchema: z.ZodType<Prisma.EmailOtpDeleteArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        where: EmailOtpWhereUniqueInputSchema,
    })
    .strict();

export const EmailOtpUpdateArgsSchema: z.ZodType<Prisma.EmailOtpUpdateArgs> = z
    .object({
        select: EmailOtpSelectSchema.optional(),
        include: EmailOtpIncludeSchema.optional(),
        data: z.union([EmailOtpUpdateInputSchema, EmailOtpUncheckedUpdateInputSchema]),
        where: EmailOtpWhereUniqueInputSchema,
    })
    .strict();

export const EmailOtpUpdateManyArgsSchema: z.ZodType<Prisma.EmailOtpUpdateManyArgs> = z
    .object({
        data: z.union([EmailOtpUpdateManyMutationInputSchema, EmailOtpUncheckedUpdateManyInputSchema]),
        where: EmailOtpWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const EmailOtpUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.EmailOtpUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([EmailOtpUpdateManyMutationInputSchema, EmailOtpUncheckedUpdateManyInputSchema]),
        where: EmailOtpWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const EmailOtpDeleteManyArgsSchema: z.ZodType<Prisma.EmailOtpDeleteManyArgs> = z
    .object({
        where: EmailOtpWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const LoginRateLimitCreateArgsSchema: z.ZodType<Prisma.LoginRateLimitCreateArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        data: z.union([LoginRateLimitCreateInputSchema, LoginRateLimitUncheckedCreateInputSchema]),
    })
    .strict();

export const LoginRateLimitUpsertArgsSchema: z.ZodType<Prisma.LoginRateLimitUpsertArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereUniqueInputSchema,
        create: z.union([LoginRateLimitCreateInputSchema, LoginRateLimitUncheckedCreateInputSchema]),
        update: z.union([LoginRateLimitUpdateInputSchema, LoginRateLimitUncheckedUpdateInputSchema]),
    })
    .strict();

export const LoginRateLimitCreateManyArgsSchema: z.ZodType<Prisma.LoginRateLimitCreateManyArgs> = z
    .object({
        data: z.union([LoginRateLimitCreateManyInputSchema, LoginRateLimitCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const LoginRateLimitCreateManyAndReturnArgsSchema: z.ZodType<Prisma.LoginRateLimitCreateManyAndReturnArgs> = z
    .object({
        data: z.union([LoginRateLimitCreateManyInputSchema, LoginRateLimitCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const LoginRateLimitDeleteArgsSchema: z.ZodType<Prisma.LoginRateLimitDeleteArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        where: LoginRateLimitWhereUniqueInputSchema,
    })
    .strict();

export const LoginRateLimitUpdateArgsSchema: z.ZodType<Prisma.LoginRateLimitUpdateArgs> = z
    .object({
        select: LoginRateLimitSelectSchema.optional(),
        data: z.union([LoginRateLimitUpdateInputSchema, LoginRateLimitUncheckedUpdateInputSchema]),
        where: LoginRateLimitWhereUniqueInputSchema,
    })
    .strict();

export const LoginRateLimitUpdateManyArgsSchema: z.ZodType<Prisma.LoginRateLimitUpdateManyArgs> = z
    .object({
        data: z.union([LoginRateLimitUpdateManyMutationInputSchema, LoginRateLimitUncheckedUpdateManyInputSchema]),
        where: LoginRateLimitWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const LoginRateLimitUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.LoginRateLimitUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([LoginRateLimitUpdateManyMutationInputSchema, LoginRateLimitUncheckedUpdateManyInputSchema]),
        where: LoginRateLimitWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const LoginRateLimitDeleteManyArgsSchema: z.ZodType<Prisma.LoginRateLimitDeleteManyArgs> = z
    .object({
        where: LoginRateLimitWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const UserCreateArgsSchema: z.ZodType<Prisma.UserCreateArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        data: z.union([UserCreateInputSchema, UserUncheckedCreateInputSchema]),
    })
    .strict();

export const UserUpsertArgsSchema: z.ZodType<Prisma.UserUpsertArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereUniqueInputSchema,
        create: z.union([UserCreateInputSchema, UserUncheckedCreateInputSchema]),
        update: z.union([UserUpdateInputSchema, UserUncheckedUpdateInputSchema]),
    })
    .strict();

export const UserCreateManyArgsSchema: z.ZodType<Prisma.UserCreateManyArgs> = z
    .object({
        data: z.union([UserCreateManyInputSchema, UserCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const UserCreateManyAndReturnArgsSchema: z.ZodType<Prisma.UserCreateManyAndReturnArgs> = z
    .object({
        data: z.union([UserCreateManyInputSchema, UserCreateManyInputSchema.array()]),
        skipDuplicates: z.boolean().optional(),
    })
    .strict();

export const UserDeleteArgsSchema: z.ZodType<Prisma.UserDeleteArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        where: UserWhereUniqueInputSchema,
    })
    .strict();

export const UserUpdateArgsSchema: z.ZodType<Prisma.UserUpdateArgs> = z
    .object({
        select: UserSelectSchema.optional(),
        include: UserIncludeSchema.optional(),
        data: z.union([UserUpdateInputSchema, UserUncheckedUpdateInputSchema]),
        where: UserWhereUniqueInputSchema,
    })
    .strict();

export const UserUpdateManyArgsSchema: z.ZodType<Prisma.UserUpdateManyArgs> = z
    .object({
        data: z.union([UserUpdateManyMutationInputSchema, UserUncheckedUpdateManyInputSchema]),
        where: UserWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const UserUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.UserUpdateManyAndReturnArgs> = z
    .object({
        data: z.union([UserUpdateManyMutationInputSchema, UserUncheckedUpdateManyInputSchema]),
        where: UserWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();

export const UserDeleteManyArgsSchema: z.ZodType<Prisma.UserDeleteManyArgs> = z
    .object({
        where: UserWhereInputSchema.optional(),
        limit: z.number().optional(),
    })
    .strict();
