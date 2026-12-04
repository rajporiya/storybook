import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().min(2, 'Please enter your full name.'),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Please use at least 8 characters for your password.'),
  promoCode: z.string().optional(),
  acceptTerms: z
    .boolean()
    .refine((value) => value, 'You must agree to the Terms of Service and Privacy Policy.'),
});

export type SignupValues = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginValues = z.infer<typeof loginSchema>;
