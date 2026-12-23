import { defineRoutes } from "../../utils/route";
import { ALL } from "../../utils/roles";
import * as c from "./auth.controller";
import * as s from "./auth.schema";

const r = defineRoutes("/auth", "Auth");

r.post("/login", { summary: "Log in with email and password", roles: "public", body: s.loginBody, status: 200 }, c.login);
r.post("/refresh", { summary: "Rotate refresh token and get a new access token", roles: "public", body: s.refreshBody, status: 200 }, c.refresh);
r.post("/logout", { summary: "Revoke a refresh token", roles: "public", body: s.refreshBody, status: 200 }, c.logout);
r.post("/forgot-password", { summary: "Request a password reset", roles: "public", body: s.forgotBody, status: 200 }, c.forgotPassword);
r.post("/reset-password", { summary: "Reset password with a reset token", roles: "public", body: s.resetBody, status: 200 }, c.resetPassword);
r.post("/change-password", { summary: "Change own password", roles: ALL, tenant: false, body: s.changePasswordBody, status: 200 }, c.changePassword);
r.get("/me", { summary: "Current user profile", roles: ALL, tenant: false }, c.me);

export default r;
