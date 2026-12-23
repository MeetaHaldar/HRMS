import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { env } from "../config/env";

export const hashPassword = (plain: string) => bcrypt.hash(plain, env.BCRYPT_ROUNDS);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

// Used when the user does not exist, so login timing does not reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 4);
export const verifyDummy = (plain: string) => bcrypt.compare(plain, DUMMY_HASH);

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("hex");
