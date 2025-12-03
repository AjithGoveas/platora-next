import z from "zod";

export const signupSchema = z.object({
    email: z.email(),
    password: z.string().min(6),
    name: z.string().min(1),
    phone: z.string().optional(),
    role: z.enum(["admin", "customer", "restaurant", "delivery"]),
});

export const loginSchema = z.object({
    email: z.email(),
    password: z.string().min(1),
});
