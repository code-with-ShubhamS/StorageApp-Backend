import { z } from "zod";
const htmlTagRegex = /<[^>]*>/;

const zEmailSchema = z
  .string()
  .trim()
  .email("Invalid email address.")
  .max(100)
  .toLowerCase()
  .refine((val) => !htmlTagRegex.test(val), {
    message: "Email cannot contain HTML.",
  });
const zOtpSchema = z
  .string()
  .length(4, "OTP must be exactly 4 digits.")
  .regex(/^\d{4}$/, "OTP must be numeric.");
const zPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(50, "Password must not exceed 50 characters.")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
    "Password must contain at least one uppercase, one lowercase, one number, and one special character."
  )
  .refine((val) => !htmlTagRegex.test(val), {
    message: "Password cannot contain HTML.",
  });

export const userRegisterValidator = z.object({
  name: z
    .string()
    .min(3, "Name must be at least 3 characters.")
    .max(50, "Name must not exceed 50 characters.")
    .trim()
    .regex(/^[a-zA-Z\s]+$/, "Name can only contain alphabets and spaces.")
    .refine((val) => !htmlTagRegex.test(val), {
      message: "Name cannot contain HTML or special tags.",
    }),

  email: zEmailSchema,

  password: zPasswordSchema,

  otp: zOtpSchema,
});
export const userLoginValidator = z.object({
  email: zEmailSchema,
  password: zPasswordSchema,
});
export const sendOtpValidator = z.object({
  email: zEmailSchema,
});
export const verifyOtpValidator = z.object({
  email: zEmailSchema,
  otp: zOtpSchema,
});
export const resetPasswordValidator = z.object({
  email: zEmailSchema,
  newPassword:zPasswordSchema,
  otp: zOtpSchema,
});
