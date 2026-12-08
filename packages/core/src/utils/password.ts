import { z } from 'zod';

export const PASSWORD_RULES = [
    {
        id: 'length',
        label: '8+ characters',
        message: 'Password needs 8 characters',
        test: (value: string) => [...value].length >= 8,
    },
    {
        id: 'uppercase',
        label: '1 uppercase letter',
        message: 'Add an uppercase letter',
        test: (value: string) => /[A-Z]/.test(value),
    },
    {
        id: 'number',
        label: '1 number',
        message: 'Add a number',
        test: (value: string) => /[0-9]/.test(value),
    },
] as const;

export const loginPasswordSchema = z.string().min(1, 'Password is required.');

export const passwordSchema = PASSWORD_RULES.reduce(
    (schema, rule) => schema.refine(rule.test, rule.message),
    loginPasswordSchema,
);
