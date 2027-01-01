import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "mbg_session";

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_ANON_KEY ||
    "mbg-bgn-fallback-session-secret-2026"
  );
}

export interface SessionUser {
  id: string;
  nama_lengkap: string;
  email: string;
  role_name: string;
  sppg_id: string | null;
  permissions: string[];
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(":")) return false;
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, "hex");
  if (hashBuffer.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, keyBuffer);
}

export function signSessionToken(
  user: Omit<SessionUser, "exp">,
  ttlMs: number = 1000 * 60 * 60 * 24 * 7
): string {
  const payload: SessionUser = {
    ...user,
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");

  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionUser;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isAdminRole(roleName?: string | null): boolean {
  const r = (roleName || "").toLowerCase();
  return (
    r.includes("admin") ||
    r.includes("kepala") ||
    r.includes("akuntan") ||
    r.includes("pengawas")
  );
}

export async function requireSession(): Promise<SessionUser | null> {
  return getServerSession();
}

export async function requireAdmin(): Promise<SessionUser | null> {
  const session = await getServerSession();
  if (!session || !isAdminRole(session.role_name)) return null;
  return session;
}

export interface ResetTokenPayload {
  uid: string;
  email: string;
  exp: number;
}

function getResetSecret(passwordHash: string): string {
  return `${getAuthSecret()}:reset:${passwordHash}`;
}

/**
 * Creates a stateless, 30-minute, single-use password reset token.
 * Bound to the user's current password_hash so the token automatically
 * becomes invalid the moment the password is changed.
 */
export function signPasswordResetToken(
  userId: string,
  email: string,
  currentPasswordHash: string,
  ttlMs: number = 1000 * 60 * 30
): string {
  const payload: ResetTokenPayload = {
    uid: userId,
    email: email.toLowerCase(),
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getResetSecret(currentPasswordHash))
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function decodePasswordResetToken(token: string | undefined): ResetTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data] = token.split(".");
  if (!data) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as ResetTokenPayload;
    if (!parsed.uid || !parsed.email || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPasswordResetToken(
  token: string | undefined,
  currentPasswordHash: string
): ResetTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getResetSecret(currentPasswordHash))
    .update(data)
    .digest("base64url");

  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }

  return decodePasswordResetToken(token);
}
