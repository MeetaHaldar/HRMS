import type { z } from "zod";
import type { Ctx } from "../../utils/route";
import type * as s from "./auth.schema";
import * as service from "./auth.service";

type C<B> = Ctx<z.output<B extends z.ZodType ? B : never>, object, object>;
const GENERIC_RESET = "If the email is registered, a reset link has been sent";

export const login = async ({ body }: C<typeof s.loginBody>) => ({ data: await service.login(body.email, body.password) });
export const refresh = async ({ body }: C<typeof s.refreshBody>) => ({ data: await service.refresh(body.refreshToken) });
export const logout = async ({ body }: C<typeof s.refreshBody>) => {
  await service.logout(body.refreshToken);
  return { data: { message: "Logged out" } };
};
export const forgotPassword = async ({ body }: C<typeof s.forgotBody>) => {
  const { token } = await service.forgotPassword(body.email);
  return { data: token ? { message: GENERIC_RESET, resetToken: token } : { message: GENERIC_RESET } };
};
export const resetPassword = async ({ body }: C<typeof s.resetBody>) => {
  await service.resetPassword(body.token, body.password);
  return { data: { message: "Password has been reset" } };
};
export const changePassword = async ({ body, user }: C<typeof s.changePasswordBody>) => {
  await service.changePassword(user, body.currentPassword, body.newPassword);
  return { data: { message: "Password changed" } };
};
export const me = async ({ user }: Ctx<object, object, object>) => ({ data: await service.profile(user.id) });
