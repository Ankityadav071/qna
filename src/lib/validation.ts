import { z } from "zod";
import { PROMPT_ICON_IDS, type PromptIconId } from "@/lib/prompt-icons";

export const RESERVED_USERNAMES = new Set([
  "signup",
  "login",
  "signin",
  "inbox",
  "my-link",
  "mylink",
  "settings",
  "design",
  "privacy",
  "terms",
  "contact",
  "api",
  "auth",
  "reset-password",
  "forgot-password",
  "admin",
  "support",
  "help",
  "about",
  "www",
]);

/**
 * Allows 3–24 lowercase letters, numbers, underscores, and dots.
 * Disallows leading dots, trailing dots, consecutive dots, and image extensions.
 */
export const USERNAME_REGEX = /^(?=.{3,24}$)[a-z0-9_]+(?:\.[a-z0-9_]+)*$/;
const IMAGE_EXT_REGEX = /\.(png|jpg|jpeg|gif|webp|svg|ico)$/i;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, "");
}

export function isValidUsername(raw: string): boolean {
  const clean = normalizeUsername(raw);
  return USERNAME_REGEX.test(clean) && !IMAGE_EXT_REGEX.test(clean);
}

export const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .refine((val) => isValidUsername(val), {
    message:
      "Use 3–24 letters, numbers, underscores, or dots (no leading, trailing, or double dots).",
  })
  .refine((val) => !RESERVED_USERNAMES.has(val), {
    message: "That username is reserved. Try another one.",
  });

export const promptSchema = z
  .string()
  .trim()
  .min(1, "Write a short question.")
  .max(140, "Keep your question under 140 characters.");

export const promptIconSchema = z
  .enum(PROMPT_ICON_IDS as unknown as [PromptIconId, ...PromptIconId[]])
  .default("spark");

export const signupSchema = z.object({
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  prompt: z.string().trim().max(140, "Keep your question under 140 characters.").optional(),
  promptIcon: promptIconSchema.optional(),
  ageConfirmed: z.literal(true, {
    message: "You must confirm you are 18 or older.",
  }),
});

export const signinSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
