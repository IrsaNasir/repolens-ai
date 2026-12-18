import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must have at least 2 characters.").max(80),
  contactNo: z.string().trim().regex(/^\+?[0-9][0-9\s-]{8,18}$/, "Enter a valid contact number, e.g. 0300 1234567."),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Password must have at least 8 characters.").max(72),
});
export const loginSchema = z.object({ email: z.email(), password: z.string().min(8).max(72) });
