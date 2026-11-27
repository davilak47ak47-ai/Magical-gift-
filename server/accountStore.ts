import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ensureDataDirectories,
  resolveSafeChildPath,
  sha256Hex,
  timingSafeHashEquals,
} from './surpriseStore.ts';

export type UserRole = 'client' | 'owner';
export type UserAccountStatus = 'active' | 'pending' | 'suspended' | 'revoked';

export interface ConsentPreferences {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  ccpaOptOut: boolean;
  updatedAt: string;
  policyVersion: string;
}

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  role: UserRole;
  status: UserAccountStatus;
  quotaMb: number;
  passwordHash: string; // scrypt "saltHex:hashHex"
  emailVerified: boolean;
  verificationCodeHash?: string;
  verificationExpiresAt?: string;
  totpEnabled: boolean;
  totpSecretEnc?: string;
  consent: ConsentPreferences;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface PublicUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  role: UserRole;
  status: UserAccountStatus;
  quotaMb: number;
  emailVerified: boolean;
  totpEnabled: boolean;
  consent: ConsentPreferences;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface AuthSessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  userAgent?: string;
}

export interface PasswordResetRecord {
  email: string;
  codeHash: string;
  expiresAt: string;
}

export interface MediaOwnershipRecord {
  mediaId: string;
  filename: string;
  mediaUrl: string;
  mimeType: string;
  size: number;
  ownerUserId: string;
  originalName?: string;
  createdAt: string;
}

export interface GlobalAppConfig {
  ownerClaimed: boolean;
  ownerUserId?: string;
  announcementBanner: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt: string;
}

export const USER_ID_REGEX = /^usr_[a-zA-Z0-9_-]{8,48}$/;
export const MEDIA_ID_REGEX = /^med_[a-zA-Z0-9_-]{8,48}$/;
export const DEFAULT_USER_QUOTA_MB = 150;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 15 * 60 * 1000;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

async function getAccountDirs(baseDir?: string) {
  const dirs = await ensureDataDirectories(baseDir);
  const accountsRoot = path.join(dirs.rootDir, 'accounts');
  const usersDir = path.join(accountsRoot, 'users');
  const sessionsDir = path.join(accountsRoot, 'sessions');
  const resetsDir = path.join(accountsRoot, 'resets');
  const mediaMetaDir = path.join(accountsRoot, 'media-meta');
  await Promise.all([
    fs.mkdir(usersDir, { recursive: true }),
    fs.mkdir(sessionsDir, { recursive: true }),
    fs.mkdir(resetsDir, { recursive: true }),
    fs.mkdir(mediaMetaDir, { recursive: true }),
  ]);
  return {
    ...dirs,
    accountsRoot,
    usersDir,
    sessionsDir,
    resetsDir,
    mediaMetaDir,
    adminConfigPath: path.join(accountsRoot, 'admin-config.json'),
  };
}

async function writeJsonAtomic(filePath: string, payload: unknown): Promise<void> {
  const tempPath = `${filePath}.tmp_${crypto.randomBytes(6).toString('hex')}`;
  await fs.writeFile(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const clean = normalizeEmail(raw);
  return clean.length >= 5 && clean.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function toPublicUserDTO(user: StoredUserRecord): PublicUserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role,
    status: user.status,
    quotaMb: user.quotaMb,
    emailVerified: user.emailVerified,
    totpEnabled: user.totpEnabled,
    consent: user.consent,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt,
  };
}

// --- Native RFC 6238 TOTP (HMAC-SHA1 Base32) ---
function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function computeTotpCode(secretBase32: string, stepOffset = 0): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;
  return String(code).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, candidateCode: string): boolean {
  const clean = candidateCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = computeTotpCode(secretBase32, offset);
    if (
      crypto.timingSafeEqual(Buffer.from(clean, 'utf8'), Buffer.from(expected, 'utf8'))
    ) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(email: string, secretBase32: string): string {
  const label = encodeURIComponent(`Moja Gift:${email}`);
  const issuer = encodeURIComponent('Moja Gift');
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secretBase32)}&issuer=${issuer}&digits=6&period=30`;
}

// --- Admin / Global App Config ---
export async function readGlobalAppConfig(baseDir?: string): Promise<GlobalAppConfig> {
  const dirs = await getAccountDirs(baseDir);
  try {
    const raw = await fs.readFile(dirs.adminConfigPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<GlobalAppConfig>;
    return {
      ownerClaimed: Boolean(parsed.ownerClaimed),
      ownerUserId: typeof parsed.ownerUserId === 'string' ? parsed.ownerUserId : undefined,
      announcementBanner:
        typeof parsed.announcementBanner === 'string' ? parsed.announcementBanner.slice(0, 320) : '',
      maintenanceMode: Boolean(parsed.maintenanceMode),
      maintenanceMessage:
        typeof parsed.maintenanceMessage === 'string'
          ? parsed.maintenanceMessage.slice(0, 400)
          : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      ownerClaimed: false,
      announcementBanner: '',
      maintenanceMode: false,
      maintenanceMessage: '',
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function updateGlobalAppConfig(
  patch: Partial<GlobalAppConfig>,
  baseDir?: string,
): Promise<GlobalAppConfig> {
  const dirs = await getAccountDirs(baseDir);
  const current = await readGlobalAppConfig(baseDir);
  const next: GlobalAppConfig = {
    ...current,
    ...patch,
    announcementBanner:
      patch.announcementBanner !== undefined
        ? patch.announcementBanner.trim().slice(0, 320)
        : current.announcementBanner,
    maintenanceMessage:
      patch.maintenanceMessage !== undefined
        ? patch.maintenanceMessage.trim().slice(0, 400)
        : current.maintenanceMessage,
    updatedAt: new Date().toISOString(),
  };
  await writeJsonAtomic(dirs.adminConfigPath, next);
  return next;
}

export async function isOwnerConfigured(baseDir?: string): Promise<boolean> {
  const envEmail = (process.env.OWNER_ADMIN_EMAIL || '').trim();
  const envPass = (process.env.OWNER_ADMIN_PASSCODE || '').trim();
  if (envEmail && envPass) return true;
  const cfg = await readGlobalAppConfig(baseDir);
  if (cfg.ownerClaimed) return true;
  const users = await listAllUsersRaw(baseDir);
  return users.some((u) => u.role === 'owner');
}

// --- User CRUD ---
export async function listAllUsersRaw(baseDir?: string): Promise<StoredUserRecord[]> {
  const dirs = await getAccountDirs(baseDir);
  let files: string[] = [];
  try {
    files = await fs.readdir(dirs.usersDir);
  } catch {
    return [];
  }
  const out: StoredUserRecord[] = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const id = file.slice(0, -5);
    const rec = await readUserById(id, baseDir);
    if (rec) out.push(rec);
  }
  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return out;
}

export async function readUserById(userId: string, baseDir?: string): Promise<StoredUserRecord | null> {
  if (!USER_ID_REGEX.test(userId)) return null;
  const dirs = await getAccountDirs(baseDir);
  const p = resolveSafeChildPath(dirs.usersDir, `${userId}.json`);
  if (!p) return null;
  try {
    const raw = await fs.readFile(p, 'utf8');
    const parsed = JSON.parse(raw) as StoredUserRecord;
    return parsed && parsed.id === userId ? parsed : null;
  } catch {
    return null;
  }
}

export async function findUserByEmail(email: string, baseDir?: string): Promise<StoredUserRecord | null> {
  const target = normalizeEmail(email);
  if (!target) return null;
  const users = await listAllUsersRaw(baseDir);
  return users.find((u) => normalizeEmail(u.email) === target) || null;
}

async function saveUserRecord(user: StoredUserRecord, baseDir?: string): Promise<void> {
  const dirs = await getAccountDirs(baseDir);
  const p = resolveSafeChildPath(dirs.usersDir, `${user.id}.json`);
  if (!p) throw new Error('Invalid user ID path.');
  await writeJsonAtomic(p, user);
}

export async function registerUserAccount(options: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role?: UserRole;
  emailVerified?: boolean;
  consent?: Partial<ConsentPreferences>;
  baseDir?: string;
}): Promise<{ user: StoredUserRecord; verificationCode: string }> {
  const cleanEmail = normalizeEmail(options.email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!options.password || options.password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  const existing = await findUserByEmail(cleanEmail, options.baseDir);
  if (existing) {
    throw new Error('An account with this email already exists. Please sign in instead.');
  }

  const now = new Date().toISOString();
  const verificationCode = String(crypto.randomInt(100000, 999999));
  const id = `usr_${crypto.randomBytes(12).toString('base64url')}`;
  const role: UserRole = options.role === 'owner' ? 'owner' : 'client';

  const user: StoredUserRecord = {
    id,
    name: options.name.trim().slice(0, 80) || cleanEmail.split('@')[0],
    email: cleanEmail,
    phone: (options.phone || '').trim().slice(0, 32),
    role,
    status: 'active',
    quotaMb: DEFAULT_USER_QUOTA_MB,
    passwordHash: hashPasswordScrypt(options.password),
    emailVerified: Boolean(options.emailVerified),
    verificationCodeHash: options.emailVerified ? undefined : sha256Hex(verificationCode),
    verificationExpiresAt: options.emailVerified
      ? undefined
      : new Date(Date.now() + OTP_TTL_MS).toISOString(),
    totpEnabled: false,
    consent: {
      essential: true,
      preferences: options.consent?.preferences ?? true,
      analytics: Boolean(options.consent?.analytics),
      ccpaOptOut: Boolean(options.consent?.ccpaOptOut),
      updatedAt: now,
      policyVersion: '2026-01',
    },
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  await saveUserRecord(user, options.baseDir);
  return { user, verificationCode };
}

export async function claimFirstRunOwner(options: {
  name: string;
  email: string;
  password: string;
  baseDir?: string;
}): Promise<StoredUserRecord> {
  if (await isOwnerConfigured(options.baseDir)) {
    throw new Error('Owner administrator account is already configured.');
  }
  const { user } = await registerUserAccount({
    name: options.name || 'Moja Owner',
    email: options.email,
    password: options.password,
    role: 'owner',
    emailVerified: true,
    baseDir: options.baseDir,
  });
  await updateGlobalAppConfig(
    {
      ownerClaimed: true,
      ownerUserId: user.id,
    },
    options.baseDir,
  );
  return user;
}

export async function authenticateUser(options: {
  email: string;
  password: string;
  totpCode?: string;
  baseDir?: string;
}): Promise<
  | { status: 'ok'; user: StoredUserRecord }
  | { status: 'needs-2fa' }
  | { status: 'invalid'; message: string }
  | { status: 'blocked'; message: string }
> {
  const cleanEmail = normalizeEmail(options.email);
  const envOwnerEmail = normalizeEmail(process.env.OWNER_ADMIN_EMAIL || '');
  const envOwnerPass = (process.env.OWNER_ADMIN_PASSCODE || '').trim();

  // Optional env-based owner login override
  if (envOwnerEmail && envOwnerPass && cleanEmail === envOwnerEmail) {
    const passBuf = Buffer.from(options.password, 'utf8');
    const envBuf = Buffer.from(envOwnerPass, 'utf8');
    const passMatches =
      passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf);
    if (!passMatches) {
      return { status: 'invalid', message: 'Invalid email or password.' };
    }
    let owner = await findUserByEmail(cleanEmail, options.baseDir);
    if (!owner) {
      const created = await registerUserAccount({
        name: 'Moja Owner',
        email: cleanEmail,
        password: options.password,
        role: 'owner',
        emailVerified: true,
        baseDir: options.baseDir,
      });
      owner = created.user;
      await updateGlobalAppConfig({ ownerClaimed: true, ownerUserId: owner.id }, options.baseDir);
    } else if (owner.role !== 'owner') {
      owner.role = 'owner';
      await saveUserRecord(owner, options.baseDir);
    }
    owner.lastLoginAt = new Date().toISOString();
    await saveUserRecord(owner, options.baseDir);
    return { status: 'ok', user: owner };
  }

  const user = await findUserByEmail(cleanEmail, options.baseDir);
  if (!user || !verifyPasswordScrypt(options.password, user.passwordHash)) {
    return { status: 'invalid', message: 'Invalid email or password.' };
  }

  if (user.status === 'suspended' || user.status === 'revoked') {
    return {
      status: 'blocked',
      message: 'This account has been suspended or revoked by the administrator.',
    };
  }

  if (user.totpEnabled && user.totpSecretEnc) {
    if (!options.totpCode) {
      return { status: 'needs-2fa' };
    }
    if (!verifyTotpCode(user.totpSecretEnc, options.totpCode)) {
      return { status: 'invalid', message: 'Invalid 2FA authenticator code.' };
    }
  }

  user.lastLoginAt = new Date().toISOString();
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, options.baseDir);
  return { status: 'ok', user };
}

export async function createAuthSession(
  userId: string,
  userAgent?: string,
  baseDir?: string,
): Promise<{ token: string; session: AuthSessionRecord }> {
  const dirs = await getAccountDirs(baseDir);
  const token = `mgt_${crypto.randomBytes(28).toString('base64url')}`;
  const tokenHash = sha256Hex(token);
  const id = `ses_${crypto.randomBytes(12).toString('base64url')}`;
  const now = new Date();
  const session: AuthSessionRecord = {
    id,
    tokenHash,
    userId,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
    userAgent: userAgent ? userAgent.slice(0, 160) : undefined,
  };
  const p = resolveSafeChildPath(dirs.sessionsDir, `${tokenHash}.json`);
  if (!p) throw new Error('Invalid session path.');
  await writeJsonAtomic(p, session);
  return { token, session };
}

export async function resolveAuthSession(
  token: string | null | undefined,
  baseDir?: string,
): Promise<StoredUserRecord | null> {
  if (!token || !token.startsWith('mgt_') || token.length < 24 || token.length > 128) {
    return null;
  }
  const dirs = await getAccountDirs(baseDir);
  const tokenHash = sha256Hex(token);
  const p = resolveSafeChildPath(dirs.sessionsDir, `${tokenHash}.json`);
  if (!p) return null;
  try {
    const raw = await fs.readFile(p, 'utf8');
    const sess = JSON.parse(raw) as AuthSessionRecord;
    if (!sess || Date.parse(sess.expiresAt) < Date.now()) {
      await fs.unlink(p).catch(() => {});
      return null;
    }
    const user = await readUserById(sess.userId, baseDir);
    if (!user || user.status === 'suspended' || user.status === 'revoked') {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

export async function revokeAuthSession(token: string | null | undefined, baseDir?: string): Promise<void> {
  if (!token) return;
  const dirs = await getAccountDirs(baseDir);
  const p = resolveSafeChildPath(dirs.sessionsDir, `${sha256Hex(token)}.json`);
  if (p) await fs.unlink(p).catch(() => {});
}

export async function revokeAllUserSessions(userId: string, baseDir?: string): Promise<void> {
  const dirs = await getAccountDirs(baseDir);
  let files: string[] = [];
  try {
    files = await fs.readdir(dirs.sessionsDir);
  } catch {
    return;
  }
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const p = resolveSafeChildPath(dirs.sessionsDir, file);
    if (!p) continue;
    try {
      const raw = await fs.readFile(p, 'utf8');
      const sess = JSON.parse(raw) as Partial<AuthSessionRecord>;
      if (sess.userId === userId) {
        await fs.unlink(p).catch(() => {});
      }
    } catch {
      // ignore
    }
  }
}

export async function verifyUserEmailCode(
  userId: string,
  code: string,
  baseDir?: string,
): Promise<StoredUserRecord | null> {
  const user = await readUserById(userId, baseDir);
  if (!user || !user.verificationCodeHash || !user.verificationExpiresAt) return null;
  if (Date.parse(user.verificationExpiresAt) < Date.now()) return null;
  const incoming = sha256Hex(code.trim());
  if (!timingSafeHashEquals(incoming, user.verificationCodeHash)) return null;
  user.emailVerified = true;
  user.verificationCodeHash = undefined;
  user.verificationExpiresAt = undefined;
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return user;
}

export async function regenerateVerificationCode(
  userId: string,
  baseDir?: string,
): Promise<string | null> {
  const user = await readUserById(userId, baseDir);
  if (!user) return null;
  const code = String(crypto.randomInt(100000, 999999));
  user.verificationCodeHash = sha256Hex(code);
  user.verificationExpiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return code;
}

export async function requestPasswordReset(
  email: string,
  baseDir?: string,
): Promise<{ resetCode: string } | null> {
  const user = await findUserByEmail(email, baseDir);
  if (!user) return null;
  const dirs = await getAccountDirs(baseDir);
  const resetCode = String(crypto.randomInt(100000, 999999));
  const record: PasswordResetRecord = {
    email: user.email,
    codeHash: sha256Hex(resetCode),
    expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
  };
  const p = resolveSafeChildPath(dirs.resetsDir, `${sha256Hex(user.email)}.json`);
  if (!p) return null;
  await writeJsonAtomic(p, record);
  return { resetCode };
}

export async function confirmPasswordReset(options: {
  email: string;
  code: string;
  newPassword: string;
  baseDir?: string;
}): Promise<boolean> {
  if (!options.newPassword || options.newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  const cleanEmail = normalizeEmail(options.email);
  const user = await findUserByEmail(cleanEmail, options.baseDir);
  if (!user) return false;
  const dirs = await getAccountDirs(options.baseDir);
  const p = resolveSafeChildPath(dirs.resetsDir, `${sha256Hex(cleanEmail)}.json`);
  if (!p) return false;
  try {
    const raw = await fs.readFile(p, 'utf8');
    const rec = JSON.parse(raw) as PasswordResetRecord;
    if (Date.parse(rec.expiresAt) < Date.now()) {
      await fs.unlink(p).catch(() => {});
      return false;
    }
    if (!timingSafeHashEquals(sha256Hex(options.code.trim()), rec.codeHash)) {
      return false;
    }
    user.passwordHash = hashPasswordScrypt(options.newPassword);
    user.updatedAt = new Date().toISOString();
    await saveUserRecord(user, options.baseDir);
    await fs.unlink(p).catch(() => {});
    await revokeAllUserSessions(user.id, options.baseDir);
    return true;
  } catch {
    return false;
  }
}

export async function updateUserProfile(
  userId: string,
  patch: {
    name?: string;
    phone?: string;
    avatarUrl?: string;
    consent?: Partial<ConsentPreferences>;
  },
  baseDir?: string,
): Promise<StoredUserRecord | null> {
  const user = await readUserById(userId, baseDir);
  if (!user) return null;
  if (typeof patch.name === 'string' && patch.name.trim()) {
    user.name = patch.name.trim().slice(0, 80);
  }
  if (typeof patch.phone === 'string') {
    user.phone = patch.phone.trim().slice(0, 32);
  }
  if (typeof patch.avatarUrl === 'string') {
    const clean = patch.avatarUrl.trim();
    if (!clean || /^\/api\/media\/med_[a-zA-Z0-9_-]{6,64}\.[a-z0-9]{2,5}$/i.test(clean) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(clean)) {
      user.avatarUrl = clean || undefined;
    }
  }
  if (patch.consent) {
    user.consent = {
      essential: true,
      preferences: patch.consent.preferences ?? user.consent.preferences,
      analytics: patch.consent.analytics ?? user.consent.analytics,
      ccpaOptOut: patch.consent.ccpaOptOut ?? user.consent.ccpaOptOut,
      updatedAt: new Date().toISOString(),
      policyVersion: '2026-01',
    };
  }
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return user;
}

export async function setupUserTotp(userId: string, baseDir?: string): Promise<{ secret: string; otpauthUri: string } | null> {
  const user = await readUserById(userId, baseDir);
  if (!user) return null;
  const secret = generateTotpSecret();
  user.totpSecretEnc = secret;
  user.totpEnabled = false;
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return { secret, otpauthUri: buildOtpAuthUri(user.email, secret) };
}

export async function activateOrDisableUserTotp(
  userId: string,
  options: { enable: boolean; code?: string },
  baseDir?: string,
): Promise<{ ok: boolean; user?: StoredUserRecord; error?: string }> {
  const user = await readUserById(userId, baseDir);
  if (!user) return { ok: false, error: 'Account not found.' };
  if (!options.enable) {
    user.totpEnabled = false;
    user.totpSecretEnc = undefined;
    user.updatedAt = new Date().toISOString();
    await saveUserRecord(user, baseDir);
    return { ok: true, user };
  }
  if (!user.totpSecretEnc || !options.code || !verifyTotpCode(user.totpSecretEnc, options.code)) {
    return { ok: false, error: 'Authenticator verification code did not match.' };
  }
  user.totpEnabled = true;
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return { ok: true, user };
}

export async function adminUpdateUserAccess(
  targetUserId: string,
  patch: { status?: UserAccountStatus; quotaMb?: number },
  baseDir?: string,
): Promise<StoredUserRecord | null> {
  const user = await readUserById(targetUserId, baseDir);
  if (!user) return null;
  if (patch.status && ['active', 'pending', 'suspended', 'revoked'].includes(patch.status)) {
    user.status = patch.status;
    if (patch.status === 'suspended' || patch.status === 'revoked') {
      await revokeAllUserSessions(user.id, baseDir);
    }
  }
  if (typeof patch.quotaMb === 'number' && Number.isFinite(patch.quotaMb)) {
    user.quotaMb = Math.max(25, Math.min(5000, Math.round(patch.quotaMb)));
  }
  user.updatedAt = new Date().toISOString();
  await saveUserRecord(user, baseDir);
  return user;
}

// --- Cloud Media Vault Tracking & Quota ---
export async function recordMediaOwnership(
  meta: MediaOwnershipRecord,
  baseDir?: string,
): Promise<void> {
  if (!MEDIA_ID_REGEX.test(meta.mediaId)) return;
  const dirs = await getAccountDirs(baseDir);
  const p = resolveSafeChildPath(dirs.mediaMetaDir, `${meta.mediaId}.json`);
  if (!p) return;
  await writeJsonAtomic(p, meta);
}

export async function listUserMediaFiles(
  ownerUserId: string,
  baseDir?: string,
): Promise<MediaOwnershipRecord[]> {
  if (!USER_ID_REGEX.test(ownerUserId)) return [];
  const dirs = await getAccountDirs(baseDir);
  let files: string[] = [];
  try {
    files = await fs.readdir(dirs.mediaMetaDir);
  } catch {
    return [];
  }
  const items: MediaOwnershipRecord[] = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const p = resolveSafeChildPath(dirs.mediaMetaDir, file);
    if (!p) continue;
    try {
      const raw = await fs.readFile(p, 'utf8');
      const rec = JSON.parse(raw) as MediaOwnershipRecord;
      if (rec && rec.ownerUserId === ownerUserId) {
        items.push(rec);
      }
    } catch {
      // ignore
    }
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return items;
}

export async function getUserStorageUsageBytes(
  ownerUserId: string,
  baseDir?: string,
): Promise<number> {
  const items = await listUserMediaFiles(ownerUserId, baseDir);
  return items.reduce((sum, m) => sum + (Number.isFinite(m.size) ? m.size : 0), 0);
}

export async function deleteUserMediaFile(options: {
  ownerUserId: string;
  mediaId: string;
  baseDir?: string;
}): Promise<'deleted' | 'not-found' | 'forbidden'> {
  if (!MEDIA_ID_REGEX.test(options.mediaId)) return 'not-found';
  const dirs = await getAccountDirs(options.baseDir);
  const metaPath = resolveSafeChildPath(dirs.mediaMetaDir, `${options.mediaId}.json`);
  if (!metaPath) return 'not-found';
  try {
    const raw = await fs.readFile(metaPath, 'utf8');
    const rec = JSON.parse(raw) as MediaOwnershipRecord;
    if (rec.ownerUserId !== options.ownerUserId) {
      return 'forbidden';
    }
    const mediaFilePath = resolveSafeChildPath(dirs.mediaDir, rec.filename);
    if (mediaFilePath) {
      await fs.unlink(mediaFilePath).catch(() => {});
    }
    await fs.unlink(metaPath).catch(() => {});
    return 'deleted';
  } catch {
    return 'not-found';
  }
}

export async function deleteUserAccountCompletely(
  userId: string,
  baseDir?: string,
): Promise<void> {
  if (!USER_ID_REGEX.test(userId)) return;
  const dirs = await getAccountDirs(baseDir);

  await revokeAllUserSessions(userId, baseDir);

  // Delete all media owned by user
  const userMedia = await listUserMediaFiles(userId, baseDir);
  for (const m of userMedia) {
    await deleteUserMediaFile({ ownerUserId: userId, mediaId: m.mediaId, baseDir });
  }

  // Delete all surprises + responses owned by user
  let surpriseFiles: string[] = [];
  try {
    surpriseFiles = await fs.readdir(dirs.surprisesDir);
  } catch {
    surpriseFiles = [];
  }
  for (const name of surpriseFiles) {
    if (!name.endsWith('.json')) continue;
    const sp = resolveSafeChildPath(dirs.surprisesDir, name);
    if (!sp) continue;
    try {
      const raw = await fs.readFile(sp, 'utf8');
      const parsed = JSON.parse(raw) as { id?: string; ownerUserId?: string };
      if (parsed.ownerUserId === userId && parsed.id) {
        await fs.unlink(sp).catch(() => {});
        const rp = resolveSafeChildPath(dirs.responsesDir, `${parsed.id}.json`);
        if (rp) await fs.unlink(rp).catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  // Delete user record & any reset token
  const user = await readUserById(userId, baseDir);
  if (user) {
    const resetPath = resolveSafeChildPath(dirs.resetsDir, `${sha256Hex(user.email)}.json`);
    if (resetPath) await fs.unlink(resetPath).catch(() => {});
  }
  const userPath = resolveSafeChildPath(dirs.usersDir, `${userId}.json`);
  if (userPath) await fs.unlink(userPath).catch(() => {});
}
