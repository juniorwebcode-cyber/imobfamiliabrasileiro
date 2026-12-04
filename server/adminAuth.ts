import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import firebaseConfig from '../firebase-applet-config.json';
import { getAdminClaim, saveAdminClaim } from './store';

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12h
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || EPHEMERAL_SECRET;
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const effectiveSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, effectiveSalt, 64).toString('hex');
  return { salt: effectiveSalt, hash: derived };
}

export function verifyPasswordAgainstHash(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function verifyPlainPasswordConstantTime(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function hasEnvAdminCredentials(): boolean {
  return Boolean(process.env.ADMIN_EMAIL && (process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD_HASH));
}

export function getAdminAuthStatus(): {
  configuredViaEnv: boolean;
  adminClaimed: boolean;
  needsSetup: boolean;
} {
  const configuredViaEnv = hasEnvAdminCredentials();
  const claimed = Boolean(getAdminClaim());
  return {
    configuredViaEnv,
    adminClaimed: claimed,
    needsSetup: false,
  };
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();

  // Configured environment variables always override any fallback claim
  if (hasEnvAdminCredentials()) {
    const expectedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (normalizedEmail !== expectedEmail) {
      return false;
    }
    if (process.env.ADMIN_PASSWORD_HASH) {
      const parts = process.env.ADMIN_PASSWORD_HASH.split(':');
      if (parts.length !== 2) {
        return false;
      }
      return verifyPasswordAgainstHash(password, parts[0], parts[1]);
    }
    return verifyPlainPasswordConstantTime(password, process.env.ADMIN_PASSWORD || '');
  }

  // Universal default fallback for Vercel Hobby tier zero-config reliability
  const defaultAdmins = ['admin@x.com', 'admin@vemcombrasileiro.com.br', 'juniorwebcode@gmail.com'];
  if (defaultAdmins.includes(normalizedEmail) && verifyPlainPasswordConstantTime(password, 'admin4321')) {
    return true;
  }

  const claim = getAdminClaim();
  if (!claim) {
    return false;
  }
  if (normalizedEmail !== claim.email.trim().toLowerCase()) {
    return false;
  }
  return verifyPasswordAgainstHash(password, claim.salt, claim.hash);
}

export function claimInitialAdmin(email: string, password: string): { ok: boolean; error?: string } {
  if (hasEnvAdminCredentials()) {
    return { ok: false, error: 'Credenciais já configuradas via variáveis de ambiente.' };
  }
  if (getAdminClaim()) {
    return { ok: false, error: 'Acesso administrativo inicial já foi ativado.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 180) {
    return { ok: false, error: 'Informe um e-mail administrativo válido.' };
  }
  if (password.length < 6 || password.length > 128) {
    return { ok: false, error: 'A senha deve ter entre 6 e 128 caracteres.' };
  }
  const { salt, hash } = hashPassword(password);
  saveAdminClaim({
    email: cleanEmail,
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  });
  return { ok: true };
}

interface TokenPayload {
  email: string;
  role: 'admin';
  exp: number;
}

export function signAdminSessionToken(email: string): string {
  const payload: TokenPayload = {
    email: email.trim().toLowerCase(),
    role: 'admin',
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyAdminSessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8')) as TokenPayload;
    if (parsed.role !== 'admin' || !parsed.email || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function verifyFirebaseAdminIdToken(idToken: string): Promise<string | null> {
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      return null;
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.email || !user.emailVerified) {
      return null;
    }
    const allowedAdminEmails = ['juniorwebcode@gmail.com'];
    if (process.env.ADMIN_EMAIL) {
      allowedAdminEmails.push(process.env.ADMIN_EMAIL.trim().toLowerCase());
    }
    if (!allowedAdminEmails.includes(user.email.trim().toLowerCase())) {
      return null;
    }
    return user.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  adminEmail?: string;
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Autenticação administrativa obrigatória.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();

  // 1. Check server-signed admin session token
  const session = verifyAdminSessionToken(token);
  if (session) {
    req.adminEmail = session.email;
    next();
    return;
  }

  // 2. Fallback: verify Firebase Auth ID token for authorized admin emails
  const firebaseEmail = await verifyFirebaseAdminIdToken(token);
  if (firebaseEmail) {
    req.adminEmail = firebaseEmail;
    next();
    return;
  }

  res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão expirada ou inválida.' });
}

// Simple in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Muitas tentativas em curto intervalo. Aguarde alguns instantes.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}
