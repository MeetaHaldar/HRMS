import { z } from "zod";
import { email, password } from "../../utils/validators";

export const loginBody = z.strictObject({ email, password: z.string().min(1).max(128) });
export const refreshBody = z.strictObject({ refreshToken: z.string().min(20).max(2048) });
export const forgotBody = z.strictObject({ email });
export const resetBody = z.strictObject({ token: z.string().regex(/^[a-f\d]{64}$/i, "Invalid token"), password });
export const changePasswordBody = z
  .strictObject({ currentPassword: z.string().min(1).max(128), newPassword: password })
  .refine((v) => v.currentPassword !== v.newPassword, { message: "New password must differ", path: ["newPassword"] });
