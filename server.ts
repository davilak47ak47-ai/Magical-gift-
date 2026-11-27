import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { createAndroidStudioZipBundle } from './server/androidZip.ts';
import {
  buildRuleBasedScenePlan,
  coerceAiScenePlanResponse,
  type RawAiSceneSuggestion,
} from './src/utils/sceneGenerator.ts';
import { readGlobalAppConfig } from './server/accountStore.ts';
import {
  ALLOWED_MEDIA_MIME_EXTENSIONS,
  MEDIA_FILENAME_REGEX,
  RESPONSE_ID_REGEX,
  SURPRISE_ID_REGEX,
  SURPRISE_SLUG_REGEX,
  addCreatorReplyToResponse,
  bindSessionHashToSurprise,
  createStoredResponse,
  createStoredSurprise,
  deleteStoredSurprise,
  ensureDataDirectories,
  listSurprisesByCreatorSession,
  markSurpriseResponsesRead,
  readResponderOwnResponses,
  readStoredResponsesForCreator,
  readStoredSurpriseByIdOrSlug,
  resolveSafeChildPath,
  saveUploadedMediaBuffer,
  sha256Hex,
  toPublicResponseDTO,
  toPublicSurprisePayload,
  updateStoredResponse,
  updateStoredSurprise,
  validateMediaMagicBytes,
  verifySurpriseOwnership,
  verifySurprisePasscode,
} from './server/surpriseStore.ts';

const CREATOR_COOKIE_NAME = 'mg_creator_sid';
const RESPONDER_COOKIE_NAME = 'mg_responder_sid';
const CSRF_HEADER = 'x-requested-with';
const CSRF_VALUE = 'MagicalGift';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(value);
      } catch {
        result[key] = value;
      }
    }
  }
  return result;
}

function isSecureRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = req.get('x-forwarded-proto');
  return typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https';
}

function setNamedSessionCookie(
  req: express.Request,
  res: express.Response,
  cookieName: string,
  sessionId: string,
  maxAgeSec = 31536000,
) {
  const secure = isSecureRequest(req);
  const attrs = [
    `${cookieName}=${encodeURIComponent(sessionId)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', attrs.join('; '));
}

function clearNamedCookie(req: express.Request, res: express.Response, cookieName: string) {
  const secure = isSecureRequest(req);
  const attrs = [
    `${cookieName}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', attrs.join('; '));
}

function setCreatorSessionCookie(req: express.Request, res: express.Response, sessionId: string) {
  setNamedSessionCookie(req, res, CREATOR_COOKIE_NAME, sessionId);
}

function setResponderSessionCookie(req: express.Request, res: express.Response, sessionId: string) {
  setNamedSessionCookie(req, res, RESPONDER_COOKIE_NAME, sessionId);
}

function getOrCreateNamedSessionId(
  req: express.Request,
  cookieName: string,
): {
  sessionId: string;
  isNew: boolean;
} {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[cookieName];
  if (existing && /^[a-zA-Z0-9_-]{16,128}$/.test(existing)) {
    return { sessionId: existing, isNew: false };
  }
  return { sessionId: crypto.randomBytes(24).toString('base64url'), isNew: true };
}

function getOrCreateCreatorSessionId(req: express.Request) {
  return getOrCreateNamedSessionId(req, CREATOR_COOKIE_NAME);
}

function getOrCreateResponderSessionId(req: express.Request) {
  return getOrCreateNamedSessionId(req, RESPONDER_COOKIE_NAME);
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

function extractEditToken(req: express.Request): string | null {
  const explicit = req.get('x-edit-token');
  if (explicit && explicit.trim()) return explicit.trim();
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  return null;
}

function passesCsrfCheck(req: express.Request): boolean {
  const customHeader = req.get(CSRF_HEADER);
  if (customHeader === CSRF_VALUE) return true;
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function createRateLimiter(maxHits: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes and try again.',
      });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    if (buckets.size > 4000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) buckets.delete(k);
      }
    }
    next();
  };
}

function getExtensionContentType(filename: string): string {
  const ext = path.extname(filename).slice(1).toLowerCase();
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    ogg: 'video/ogg',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    m4a: 'audio/mp4',
    flac: 'audio/flac',
    weba: 'audio/webm',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
  };
  return map[ext] || 'application/octet-stream';
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRequestOrigin(req: express.Request): string {
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
  const host = (req.get('x-forwarded-host') || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function isValidIdOrSlug(value: string): boolean {
  const clean = (value || '').trim();
  return SURPRISE_ID_REGEX.test(clean) || SURPRISE_SLUG_REGEX.test(clean.toLowerCase());
}

function buildSurpriseUnlockToken(recordId: string, passcodeHash: string): string {
  return sha256Hex(`unlock:${recordId}:${passcodeHash}`).slice(0, 40);
}

function hasValidUnlockAccess(
  req: express.Request,
  record: NonNullable<Awaited<ReturnType<typeof readStoredSurpriseByIdOrSlug>>>,
): boolean {
  if (!record.passcodeHash) return true;
  const cookies = parseCookies(req.headers.cookie);
  const expected = buildSurpriseUnlockToken(record.id, record.passcodeHash);
  const cookieVal = cookies[`mg_unlock_${record.id}`];
  if (cookieVal && cookieVal.length === expected.length) {
    try {
      if (crypto.timingSafeEqual(Buffer.from(cookieVal, 'utf8'), Buffer.from(expected, 'utf8'))) {
        return true;
      }
    } catch {
      // ignore
    }
  }
  const headerPass = req.get('x-surprise-passcode');
  if (headerPass && verifySurprisePasscode(record, headerPass)) {
    return true;
  }
  return false;
}

function buildSurpriseOpenGraphHtml(
  baseHtml: string,
  req: express.Request,
  record: NonNullable<Awaited<ReturnType<typeof readStoredSurpriseByIdOrSlug>>>,
): string {
  // Never leak private/passcode gift metadata in OG tags
  if (record.surprise.privacy?.mode === 'private' || record.surprise.privacy?.mode === 'passcode') {
    return baseHtml;
  }
  const s = record.surprise;
  const recipient = (s.welcome.recipientName || '').trim();
  const creator = (s.welcome.creatorName || '').trim();
  const purpose = (s.welcome.purpose || '').trim();
  const rawTitle = (s.welcome.title || 'Moja – The Magical Gift').trim();

  const ogTitle = recipient
    ? rawTitle.toLowerCase().includes(recipient.toLowerCase())
      ? rawTitle
      : `${recipient}'s ${purpose || rawTitle}`
    : purpose && rawTitle === 'The Magical Gift'
      ? purpose
      : rawTitle;

  const pageTitle = `${ogTitle} · Moja – The Magical Gift`;
  const descParts: string[] = [];
  descParts.push(recipient ? `Specially created for ${recipient}` : 'A personalized magical surprise');
  if (creator) descParts.push(`Gift From: ${creator}`);
  if (purpose) descParts.push(`Purpose: ${purpose}`);
  if (s.welcome.subtitle?.trim()) descParts.push(s.welcome.subtitle.trim());
  const ogDescription = descParts.join(' · ').slice(0, 260);

  const origin = getRequestOrigin(req);
  const canonicalUrl = `${origin}/g/${record.slug}`;

  const customPhotoCandidate = (s.customSections || [])
    .flatMap((sec) => sec.items)
    .find((it) => (it.itemType === 'photo' && (it.serverUrl || it.url)) || it.thumbnailUrl);
  const rawImage =
    s.welcome.coverImageUrl ||
    s.photos[0]?.imageUrl ||
    customPhotoCandidate?.serverUrl ||
    customPhotoCandidate?.thumbnailUrl ||
    customPhotoCandidate?.url ||
    s.videos.find((v) => v.thumbnailUrl)?.thumbnailUrl ||
    '';

  let ogImage = '';
  if (rawImage.startsWith('/api/media/')) {
    ogImage = `${origin}${rawImage}`;
  } else if (/^https?:\/\//i.test(rawImage)) {
    ogImage = rawImage;
  }

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(pageTitle)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeHtmlAttr(ogDescription)}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtmlAttr(ogTitle)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeHtmlAttr(ogDescription)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${escapeHtmlAttr(ogTitle)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${escapeHtmlAttr(ogDescription)}" />`,
    );

  const extraTags = [
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    ...(ogImage
      ? [
          `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`,
          `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`,
        ]
      : []),
  ].join('\n    ');

  html = html.replace('</head>', `    ${extraTags}\n  </head>`);
  return html;
}

export async function createAppServer(options?: {
  dataDir?: string;
  httpServer?: http.Server;
}) {
  const dirs = await ensureDataDirectories(options?.dataDir);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'ready' });
  });

  // Public app config / announcements / maintenance status
  app.get('/api/app-status', async (_req, res) => {
    try {
      const cfg = await readGlobalAppConfig(dirs.rootDir);
      res.json({
        announcementBanner: cfg.announcementBanner,
        maintenanceMode: cfg.maintenanceMode,
        maintenanceMessage: cfg.maintenanceMessage,
      });
    } catch {
      res.json({
        announcementBanner: '',
        maintenanceMode: false,
        maintenanceMessage: '',
      });
    }
  });

  // Android project readiness check & downloadable Capacitor Studio ZIP
  app.get('/api/android-readiness', async (_req, res) => {
    const execFileAsync = promisify(execFile);
    const exists = async (p: string) =>
      fs
        .access(path.resolve(process.cwd(), p))
        .then(() => true)
        .catch(() => false);

    const [androidProjectPresent, capacitorConfigured, pwaIconsReady] = await Promise.all([
      exists('android/app/build.gradle'),
      exists('capacitor.config.ts'),
      exists('public/pwa-512x512.png'),
    ]);

    let javaSdkInstalled = false;
    try {
      await execFileAsync('javac', ['-version'], { timeout: 2000 });
      javaSdkInstalled = Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT);
    } catch {
      javaSdkInstalled = false;
    }

    res.json({
      androidProjectPresent,
      capacitorConfigured,
      javaSdkInstalled,
      pwaIconsReady,
    });
  });

  app.get('/api/android-project.zip', async (req, res) => {
    try {
      const appName = typeof req.query.appName === 'string' ? req.query.appName : undefined;
      const packageId = typeof req.query.packageId === 'string' ? req.query.packageId : undefined;
      const { buffer, entryCount } = await createAndroidStudioZipBundle({
        rootDir: process.cwd(),
        appName,
        packageId,
      });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="moja-android-project.zip"');
      res.setHeader('X-Zip-Entries', String(entryCount));
      res.send(buffer);
    } catch (err) {
      console.error('Failed to build Android Studio ZIP:', err);
      res.status(500).json({ error: 'Unable to package Android Studio project ZIP.' });
    }
  });

  // Universal Links (iOS) & App Links (Android) well-known descriptors
  app.get('/.well-known/apple-app-site-association', (_req, res) => {
    const appId = (process.env.APPLE_APP_ID || '').trim();
    res.setHeader('Content-Type', 'application/json');
    res.json({
      applinks: {
        apps: [],
        details: appId
          ? [
              {
                appID: appId,
                paths: ['/g/*', '/s/*', '/install', '/'],
              },
            ]
          : [],
      },
    });
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const packageName = (process.env.ANDROID_PACKAGE_NAME || '').trim();
    const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    res.setHeader('Content-Type', 'application/json');
    if (!packageName || fingerprints.length === 0) {
      res.json([]);
      return;
    }
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  // CSRF check for all API mutations
  app.use('/api', (req, res, next) => {
    if (
      req.method === 'POST' ||
      req.method === 'PUT' ||
      req.method === 'PATCH' ||
      req.method === 'DELETE'
    ) {
      if (!passesCsrfCheck(req)) {
        res.status(403).json({ error: 'Forbidden: invalid request origin or missing header.' });
        return;
      }
    }
    next();
  });

  // --- Rate Limiters ---
  const unlockRateLimiter = createRateLimiter(25, 10 * 60 * 1000);
  const aiRateLimiter = createRateLimiter(25, 10 * 60 * 1000);

  app.use('/api/ai', express.json({ limit: '8mb' }));

  // Upload binary media file (video / audio / image)
  app.post(
    '/api/media',
    express.raw({
      type: (req) => {
        const ct = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        return Boolean(ALLOWED_MEDIA_MIME_EXTENSIONS[ct]);
      },
      limit: '75mb',
    }),
    async (req, res) => {
      try {
        const ct = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (!ALLOWED_MEDIA_MIME_EXTENSIONS[ct]) {
          res.status(415).json({
            error: 'Unsupported media file type. Upload MP4, WebM, MOV, OGG, MP3, WAV, M4A, PNG, JPG, GIF, or WebP.',
          });
          return;
        }
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Uploaded media body is empty.' });
          return;
        }
        if (!validateMediaMagicBytes(ct, req.body)) {
          res.status(400).json({
            error: 'Uploaded file signature does not match the declared media type.',
          });
          return;
        }

        const saved = await saveUploadedMediaBuffer({
          baseDir: dirs.rootDir,
          mimeType: ct,
          buffer: req.body,
        });
        if (!saved) {
          res.status(400).json({ error: 'Could not save uploaded media file.' });
          return;
        }

        res.status(201).json(saved);
      } catch (err) {
        console.error('Media upload failed:', err);
        res.status(500).json({ error: 'Failed to store uploaded media file.' });
      }
    },
  );

  // Serve stored media with Range / 206 support via Express sendFile
  app.get('/api/media/:filename', async (req, res) => {
    const filename = req.params.filename;
    if (!MEDIA_FILENAME_REGEX.test(filename)) {
      res.status(400).json({ error: 'Invalid media filename.' });
      return;
    }
    const filePath = resolveSafeChildPath(dirs.mediaDir, filename);
    if (!filePath) {
      res.status(400).json({ error: 'Invalid media path.' });
      return;
    }
    try {
      await fs.access(filePath);
    } catch {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Type', getExtensionContentType(filename));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');
    res.sendFile(filePath);
  });

  // JSON parser for surprise endpoints
  app.use('/api/surprises', express.json({ limit: '10mb' }));

  // List caller's own created surprises (by creator session cookie)
  app.get('/api/my-surprises', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies[CREATOR_COOKIE_NAME] || '';
    if (!sid) {
      res.json({ surprises: [] });
      return;
    }
    const surprises = await listSurprisesByCreatorSession(sid, dirs.rootDir, null);
    res.json({ surprises });
  });

  // Create a new personalized surprise
  app.post('/api/surprises', async (req, res) => {
    try {
      const cfg = await readGlobalAppConfig(dirs.rootDir);
      if (cfg.maintenanceMode) {
        res.status(503).json({
          error: cfg.maintenanceMessage || 'Moja is temporarily in maintenance mode.',
        });
        return;
      }

      const { sessionId } = getOrCreateCreatorSessionId(req);
      const rawSurprise = req.body && typeof req.body === 'object' ? (req.body.surprise ?? req.body) : {};
      const passcode =
        req.body && typeof req.body === 'object' && typeof req.body.passcode === 'string'
          ? req.body.passcode
          : null;

      const { record, editToken } = await createStoredSurprise({
        baseDir: dirs.rootDir,
        rawSurprise,
        creatorSessionId: sessionId,
        ownerUserId: null,
        passcode,
      });

      setCreatorSessionCookie(req, res, sessionId);
      res.status(201).json({
        id: record.id,
        slug: record.slug,
        sharePath: `/g/${record.slug}`,
        editToken,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        surprise: record.surprise,
      });
    } catch (err) {
      console.error('Create surprise failed:', err);
      res.status(500).json({ error: 'Unable to save surprise.' });
    }
  });

  // Unlock passcode-protected surprise
  app.post('/api/surprises/:id/unlock', unlockRateLimiter, async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const record = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!record) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    if (record.surprise.privacy?.mode === 'private') {
      res.status(403).json({ locked: 'private', error: 'This gift is currently set to Private.' });
      return;
    }
    const candidate = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifySurprisePasscode(record, candidate)) {
      res.status(403).json({
        locked: 'passcode',
        passcodeHint: record.surprise.privacy?.passcodeHint,
        error: 'Incorrect gift passcode.',
      });
      return;
    }
    if (record.passcodeHash) {
      setNamedSessionCookie(
        req,
        res,
        `mg_unlock_${record.id}`,
        buildSurpriseUnlockToken(record.id, record.passcodeHash),
        7 * 24 * 60 * 60,
      );
    }
    res.json(toPublicSurprisePayload(record));
  });

  // Public read-only recipient view (enforces privacy gates cleanly)
  app.get('/api/surprises/:id', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const record = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!record) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const privacyMode = record.surprise.privacy?.mode || 'public-link';
    if (privacyMode === 'private' || (privacyMode === 'passcode' && record.passcodeHash)) {
      const cookies = parseCookies(req.headers.cookie);
      const ownerAuth = verifySurpriseOwnership(record, {
        editToken: extractEditToken(req),
        creatorSessionId: cookies[CREATOR_COOKIE_NAME] || null,
        userId: null,
      });

      if (!ownerAuth.authorized) {
        if (privacyMode === 'private') {
          res.status(403).json({
            locked: 'private',
            error: 'This gift is private to its creator.',
          });
          return;
        }
        if (!hasValidUnlockAccess(req, record)) {
          res.status(423).json({
            locked: 'passcode',
            id: record.id,
            slug: record.slug,
            title: record.surprise.welcome.title,
            recipientName: record.surprise.welcome.recipientName,
            creatorName: record.surprise.welcome.creatorName,
            passcodeHint: record.surprise.privacy?.passcodeHint,
            error: 'Enter passcode to unlock this surprise.',
          });
          return;
        }
      }
    }

    res.json(toPublicSurprisePayload(record));
  });

  // Creator ownership check & load for editing
  app.get('/api/surprises/:id/owner', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const record = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!record) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);

    const auth = verifySurpriseOwnership(record, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to edit this surprise.' });
      return;
    }

    if (auth.usedToken) {
      const { sessionId } = getOrCreateCreatorSessionId(req);
      await bindSessionHashToSurprise(record, sessionId, dirs.rootDir);
      setCreatorSessionCookie(req, res, sessionId);
    }

    res.json(toPublicSurprisePayload(record));
  });

  // Update an existing personalized surprise (creator only)
  app.put('/api/surprises/:id', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const existing = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!existing) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);

    const auth = verifySurpriseOwnership(existing, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to update this surprise.' });
      return;
    }

    const { sessionId } = getOrCreateCreatorSessionId(req);
    const rawSurprise = req.body && typeof req.body === 'object' ? (req.body.surprise ?? req.body) : {};
    const passcode =
      req.body && typeof req.body === 'object' && typeof req.body.passcode === 'string'
        ? req.body.passcode
        : null;

    const updated = await updateStoredSurprise({
      id: existing.id,
      baseDir: dirs.rootDir,
      rawSurprise,
      bindCreatorSessionId: sessionId,
      ownerUserId: null,
      passcode,
    });
    if (!updated) {
      res.status(500).json({ error: 'Failed to update surprise.' });
      return;
    }

    if (auth.usedToken || !existingSid) {
      setCreatorSessionCookie(req, res, sessionId);
    }

    res.json(toPublicSurprisePayload(updated));
  });

  // Delete an existing personalized surprise (creator only)
  app.delete('/api/surprises/:id', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const existing = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!existing) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);

    const auth = verifySurpriseOwnership(existing, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to delete this surprise.' });
      return;
    }

    await deleteStoredSurprise(existing.id, dirs.rootDir);
    res.json({ ok: true });
  });

  // --- Two-Way Recipient Response Endpoints ---

  // Recipient submits a personalized response against the original surprise ID or slug
  app.post('/api/surprises/:id/responses', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const surpriseRecord = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!surpriseRecord) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    try {
      const { sessionId } = getOrCreateResponderSessionId(req);
      const rawResponse =
        req.body && typeof req.body === 'object' ? (req.body.response ?? req.body) : {};
      const { record, responseEditToken } = await createStoredResponse({
        baseDir: dirs.rootDir,
        surpriseId: surpriseRecord.id,
        rawResponse,
        responderSessionId: sessionId,
      });

      setResponderSessionCookie(req, res, sessionId);
      res.status(201).json({
        id: record.id,
        responseEditToken,
        response: toPublicResponseDTO(record),
      });
    } catch (err) {
      console.error('Create response failed:', err);
      res.status(500).json({ error: 'Unable to save your response.' });
    }
  });

  // Recipient loads ONLY their own previously sent response(s) for this surprise
  app.get('/api/surprises/:id/my-response', async (req, res) => {
    const idOrSlug = req.params.id;
    const surpriseRecord = isValidIdOrSlug(idOrSlug)
      ? await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir)
      : null;
    if (!surpriseRecord) {
      res.json({ responses: [] });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const responderSid = cookies[RESPONDER_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);

    const own = await readResponderOwnResponses(
      surpriseRecord.id,
      { responseEditToken: editToken, responderSessionId: responderSid },
      dirs.rootDir,
    );
    res.json({ responses: own });
  });

  // Recipient updates ONLY their own response
  app.put('/api/surprises/:id/responses/:responseId', async (req, res) => {
    const { id: idOrSlug, responseId } = req.params;
    if (!isValidIdOrSlug(idOrSlug) || !RESPONSE_ID_REGEX.test(responseId)) {
      res.status(404).json({ error: 'Response not found.' });
      return;
    }
    const surpriseRecord = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!surpriseRecord) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[RESPONDER_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);
    const { sessionId } = getOrCreateResponderSessionId(req);
    const rawResponse =
      req.body && typeof req.body === 'object' ? (req.body.response ?? req.body) : {};

    const result = await updateStoredResponse({
      baseDir: dirs.rootDir,
      surpriseId: surpriseRecord.id,
      responseId,
      rawResponse,
      auth: {
        responseEditToken: editToken,
        responderSessionId: existingSid || sessionId,
      },
    });

    if (result.status === 'not-found') {
      res.status(404).json({ error: 'Response not found.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'You are not authorized to edit this response.' });
      return;
    }

    if (!existingSid) {
      setResponderSessionCookie(req, res, sessionId);
    }
    res.json({ response: toPublicResponseDTO(result.record) });
  });

  // Creator-only: list private responses in creator inbox for this surprise
  app.get('/api/surprises/:id/responses', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const existing = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!existing) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);
    const auth = verifySurpriseOwnership(existing, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to view private responses for this surprise.' });
      return;
    }

    if (auth.usedToken) {
      const { sessionId } = getOrCreateCreatorSessionId(req);
      await bindSessionHashToSurprise(existing, sessionId, dirs.rootDir);
      setCreatorSessionCookie(req, res, sessionId);
    }

    const responses = await readStoredResponsesForCreator(existing.id, dirs.rootDir);
    res.json({ responses });
  });

  // Creator-only: mark responses as read
  app.post('/api/surprises/:id/responses/mark-read', async (req, res) => {
    const idOrSlug = req.params.id;
    if (!isValidIdOrSlug(idOrSlug)) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    const existing = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!existing) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);
    const auth = verifySurpriseOwnership(existing, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to update response status.' });
      return;
    }

    await markSurpriseResponsesRead(existing.id, dirs.rootDir);
    res.json({ ok: true });
  });

  // Creator-only: reply back to recipient on a specific response
  app.post('/api/surprises/:id/responses/:responseId/reply', async (req, res) => {
    const { id: idOrSlug, responseId } = req.params;
    if (!isValidIdOrSlug(idOrSlug) || !RESPONSE_ID_REGEX.test(responseId)) {
      res.status(404).json({ error: 'Response not found.' });
      return;
    }
    const existing = await readStoredSurpriseByIdOrSlug(idOrSlug, dirs.rootDir);
    if (!existing) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const existingSid = cookies[CREATOR_COOKIE_NAME] || null;
    const editToken = extractEditToken(req);
    const auth = verifySurpriseOwnership(existing, {
      editToken,
      creatorSessionId: existingSid,
      userId: null,
    });
    if (!auth.authorized) {
      res.status(403).json({ error: 'Not authorized to reply to responses for this surprise.' });
      return;
    }

    const message = req.body && typeof req.body === 'object' ? req.body.message : '';
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a reply message.' });
      return;
    }

    const updated = await addCreatorReplyToResponse({
      baseDir: dirs.rootDir,
      surpriseId: existing.id,
      responseId,
      message,
    });
    if (!updated) {
      res.status(404).json({ error: 'Response not found.' });
      return;
    }

    res.json({ response: toPublicResponseDTO(updated) });
  });

  // AI-Powered 3D Gift Scene Planner (100% free built-in rule engine + optional free-tier Gemini enhancement)
  app.post('/api/ai/scene-plan', aiRateLimiter, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1200) : '';
    const moodPreference =
      body.moodPreference === 'romantic' ||
      body.moodPreference === 'funny' ||
      body.moodPreference === 'horror' ||
      body.moodPreference === 'magical'
        ? body.moodPreference
        : undefined;
    const recipientName =
      typeof body.recipientName === 'string' ? body.recipientName.trim().slice(0, 80) : undefined;
    const creatorName =
      typeof body.creatorName === 'string' ? body.creatorName.trim().slice(0, 80) : undefined;
    const referenceVideoName =
      typeof body.referenceVideoName === 'string' ? body.referenceVideoName.trim().slice(0, 140) : undefined;
    const referenceUrl =
      typeof body.referenceUrl === 'string' ? body.referenceUrl.trim().slice(0, 400) : undefined;

    let cleanImageDataUrl: string | undefined;
    if (
      typeof body.referenceImageBase64 === 'string' &&
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(body.referenceImageBase64) &&
      body.referenceImageBase64.length <= 5_500_000
    ) {
      cleanImageDataUrl = body.referenceImageBase64;
    }

    if (!prompt && !moodPreference && !cleanImageDataUrl) {
      res.status(400).json({ error: 'Please describe your gift scene idea or select a mood.' });
      return;
    }

    const baseline = buildRuleBasedScenePlan({
      prompt,
      moodPreference,
      recipientName,
      creatorName,
      referenceImageBase64: cleanImageDataUrl,
      referenceVideoName,
      referenceUrl,
    });

    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
      res.json(baseline);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        {
          text: [
            'You are designing an interactive 3D digital gift box reveal for Moja – The Magical Gift.',
            'Return structured JSON matching the schema. Horror themes must remain friendly, playful, theatrical mystery—never violent or gory.',
            `User Prompt: ${prompt || '(User selected quick mood inspiration)'}`,
            moodPreference ? `Preferred Mood: ${moodPreference}` : '',
            recipientName ? `Recipient Name: ${recipientName}` : '',
            referenceVideoName ? `Attached Local Video Reference Name: ${referenceVideoName}` : '',
            referenceUrl ? `Reference Inspiration URL Domain Only: ${referenceUrl}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        },
      ];

      if (cleanImageDataUrl) {
        const commaIdx = cleanImageDataUrl.indexOf(',');
        const mimeMatch = /^data:(image\/[a-z0-9+.-]+);base64/i.exec(cleanImageDataUrl.slice(0, commaIdx));
        if (commaIdx > 0 && mimeMatch?.[1]) {
          parts.push({
            inlineData: {
              mimeType: mimeMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeMatch[1].toLowerCase(),
              data: cleanImageDataUrl.slice(commaIdx + 1),
            },
          });
        }
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: parts,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mood: { type: Type.STRING, enum: ['romantic', 'funny', 'horror', 'magical'] },
              headline: { type: Type.STRING },
              message: { type: Type.STRING },
              boxShape: {
                type: Type.STRING,
                enum: [
                  'classic-square',
                  'tall-hatbox',
                  'treasure-chest',
                  'heart-keepsake',
                  'flower-hatbox',
                  'horror-mystery-chest',
                ],
              },
              boxColor: { type: Type.STRING },
              lidColor: { type: Type.STRING },
              ribbonColor: { type: Type.STRING },
              bowColor: { type: Type.STRING },
              openingStyle: {
                type: Type.STRING,
                enum: ['lid-lift', 'ribbon-untie-pop', 'treasure-hinge', 'floating-spin'],
              },
              soundEffect: {
                type: Type.STRING,
                enum: [
                  'chime',
                  'sparkle',
                  'confetti-pop',
                  'fireworks',
                  'romantic-harp',
                  'playful-boing',
                  'comical-surprise',
                  'horror-creak',
                  'spooky-whoosh',
                  'drone-buzz',
                  'car-rev',
                  'fairy-dust',
                ],
              },
              objectTypes: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: [
                    'rose-bouquet',
                    'butterfly',
                    'hearts',
                    'luxury-car',
                    'flying-drone',
                    'teddy-bear',
                    'balloons',
                    'chocolates',
                    'jewelry-ring',
                    'cartoon-character',
                    'spooky-reveal',
                    'custom-photo',
                  ],
                },
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    mood: { type: Type.STRING, enum: ['romantic', 'funny', 'horror', 'magical'] },
                    durationSec: { type: Type.NUMBER },
                    headline: { type: Type.STRING },
                    message: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const text = (response.text || '').trim();
      const parsed = JSON.parse(text) as RawAiSceneSuggestion;
      const merged = coerceAiScenePlanResponse(parsed, baseline, 'gemini-free-tier');
      res.json(merged);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini scene planner failed.';
      res.status(502).json({
        error: `Gemini API unavailable (${msg}). Use our 100% free built-in 3D scene generator instead.`,
        fallbackAvailable: true,
      });
    }
  });

  // Keep unknown API paths JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or static production build + Dynamic OpenGraph SSR on /g/:slug & /s/:id + /install route
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: hmrDisabled
          ? false
          : options?.httpServer
            ? { server: options.httpServer }
            : undefined,
      },
      appType: 'spa',
    });

    app.get(['/g/:idOrSlug', '/s/:idOrSlug'], async (req, res, next) => {
      try {
        const record = await readStoredSurpriseByIdOrSlug(req.params.idOrSlug, dirs.rootDir);
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = await fs.readFile(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const finalHtml = record ? buildSurpriseOpenGraphHtml(transformed, req, record) : transformed;
        res.status(200).setHeader('Content-Type', 'text/html').end(finalHtml);
      } catch (err) {
        next(err);
      }
    });

    app.get(['/install', '/download'], async (req, res, next) => {
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = await fs.readFile(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).setHeader('Content-Type', 'text/html').end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));

    app.get(['/g/:idOrSlug', '/s/:idOrSlug'], async (req, res, next) => {
      try {
        const indexPath = path.join(distDir, 'index.html');
        const rawHtml = await fs.readFile(indexPath, 'utf8');
        const record = await readStoredSurpriseByIdOrSlug(req.params.idOrSlug, dirs.rootDir);
        const finalHtml = record ? buildSurpriseOpenGraphHtml(rawHtml, req, record) : rawHtml;
        res.status(200).setHeader('Content-Type', 'text/html').end(finalHtml);
      } catch (err) {
        next(err);
      }
    });

    app.get(['/install', '/download'], (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isDirectEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(`${path.sep}server.ts`);

if (isDirectEntry) {
  const port = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer();
  void createAppServer({ httpServer })
    .then((app) => {
      httpServer.on('request', app);
      httpServer.listen(port, '0.0.0.0', () => {
        console.log(`Moja – The Magical Gift server running on http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Moja server:', err);
      process.exit(1);
    });
}
