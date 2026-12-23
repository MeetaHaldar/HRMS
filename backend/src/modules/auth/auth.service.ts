import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { signAccessToken, type AuthUser } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { hashPassword, randomToken, sha256, verifyDummy, verifyPassword } from "../../utils/password";
import type { Role } from "../../utils/roles";
import { Company } from "../companies/company.model";
import { User } from "../users/user.model";
import { PasswordResetToken, RefreshToken } from "./token.model";

interface RefreshPayload {
  sub: string;
  fam: string;
  typ: "refresh";
}

type UserLike = { _id: unknown; role: string; companyId?: unknown; employeeId?: unknown };

const toAuthUser = (u: UserLike): AuthUser => ({
  id: String(u._id),
  role: u.role as Role,
  companyId: u.companyId ? String(u.companyId) : null,
  employeeId: u.employeeId ? String(u.employeeId) : null,
});

async function issueTokens(user: UserLike, family: string = randomUUID()) {
  const authUser = toAuthUser(user);
  const accessToken = signAccessToken(authUser);
  const refreshToken = jwt.sign({ sub: authUser.id, fam: family, typ: "refresh", jti: randomUUID() }, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.JWT_REFRESH_TTL_DAYS}d`,
    algorithm: "HS256",
  });
  await RefreshToken.create({
    userId: authUser.id,
    tokenHash: sha256(refreshToken),
    family,
    expiresAt: new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 86_400_000),
  });
  return { accessToken, refreshToken, tokenType: "Bearer" as const, expiresIn: env.JWT_ACCESS_TTL };
}

export async function profile(userId: string) {
  const user = await User.findById(userId)
    .populate({ path: "companyId", select: "name logoUrl subdomain timezone" })
    .populate({ path: "employeeId", select: "code firstName lastName photoUrl designationId departmentId managerId" });
  if (!user) throw AppError.notFound("User");
  const json = user.toJSON() as Record<string, unknown>;
  const { companyId, employeeId, ...rest } = json;
  return {
    ...rest,
    companyId: user.companyId ? String((user.companyId as { _id?: unknown })._id ?? user.companyId) : null,
    employeeId: user.employeeId ? String((user.employeeId as { _id?: unknown })._id ?? user.employeeId) : null,
    company: companyId ?? null,
    employee: employeeId ?? null,
  };
}

export async function login(email: string, password: string) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user) {
    await verifyDummy(password);
    throw AppError.unauthorized("Invalid email or password");
  }
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid || !user.isActive) throw AppError.unauthorized("Invalid email or password");
  if (user.companyId) {
    const company = await Company.findById(user.companyId, { isActive: 1 }).lean();
    if (!company?.isActive) throw AppError.forbidden("Your company account is inactive");
  }
  user.lastLoginAt = new Date();
  await user.save();
  const tokens = await issueTokens(user);
  return { ...tokens, user: await profile(String(user._id)) };
}

export async function refresh(token: string) {
  let payload: RefreshPayload;
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] }) as RefreshPayload;
  } catch {
    throw AppError.unauthorized("Invalid or expired refresh token");
  }
  if (payload.typ !== "refresh") throw AppError.unauthorized("Invalid refresh token");

  // Atomically revoke the presented token so it can be used only once.
  const stored = await RefreshToken.findOneAndUpdate(
    { tokenHash: sha256(token), revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date() } },
  );
  if (!stored) {
    // Reuse of a revoked token: assume theft and revoke the whole token family.
    await RefreshToken.updateMany({ family: payload.fam, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw AppError.unauthorized("Refresh token is no longer valid");
  }
  const user = await User.findById(stored.userId);
  if (!user || !user.isActive) throw AppError.unauthorized("Account disabled");
  return issueTokens(user, stored.family);
}

export async function logout(token: string) {
  await RefreshToken.updateOne({ tokenHash: sha256(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function forgotPassword(email: string) {
  const user = await User.findOne({ email, isActive: true });
  if (!user) return { token: undefined };
  const token = randomToken();
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60_000),
  });
  // No mail service is configured. Delivery is out of scope; in development the token is logged.
  if (env.NODE_ENV === "development") logger.info({ email, resetToken: token }, "Password reset token (dev only)");
  return { token: env.NODE_ENV === "test" ? token : undefined };
}

export async function resetPassword(token: string, password: string) {
  const record = await PasswordResetToken.findOneAndUpdate(
    { tokenHash: sha256(token), usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
  );
  if (!record) throw AppError.badRequest("Reset token is invalid or has expired");
  await User.updateOne(
    { _id: record.userId },
    { $set: { passwordHash: await hashPassword(password), passwordChangedAt: new Date() } },
  );
  await RefreshToken.updateMany({ userId: record.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function changePassword(user: AuthUser, currentPassword: string, newPassword: string) {
  const u = await User.findById(user.id).select("+passwordHash");
  if (!u || !(await verifyPassword(currentPassword, u.passwordHash))) {
    throw AppError.badRequest("Current password is incorrect");
  }
  u.passwordHash = await hashPassword(newPassword);
  u.passwordChangedAt = new Date();
  await u.save();
  await RefreshToken.updateMany({ userId: u._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
