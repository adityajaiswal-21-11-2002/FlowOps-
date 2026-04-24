import { z } from "zod";

export const createAccountValidator = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  full_name: z.string().min(2).max(255),
});

export const loginSessionValidator = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
