import { GoogleGenAI } from '@google/genai';
import { del, list, put } from '@vercel/blob';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import express, { type Express, type Request, type Response } from 'express';
import firebaseConfig from '../firebase-applet-config.json';
import { VALIDATION_LIMITS } from '../src/types/domain';
import {
  claimInitialAdmin,
  getAdminAuthStatus,
  hasEnvAdminCredentials,
  rateLimit,
  requireAdmin,
  signAdminSessionToken,
  verifyAdminCredentials,
  verifyAdminSessionToken,
  type AuthenticatedRequest,
} from './adminAuth';
import {
  buildMetaOAuthUrl,
  disconnectInstagram,
  handleMetaCallbackCode,
  isMetaOAuthConfigured,
  resolveRedirectUri,
  syncInstagramMedia,
} from './instagramService';
import { appendAuditLog, getStore, saveStore } from './store';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeUrl(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) {
    return '';
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function cleanString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().slice(0, maxLen);
}

function resolvePublicBaseUrl(req: Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, '')}`;
  }
  const host = req.get('host');
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
  return host ? `${proto}://${host}` : 'http://localhost:3000';
}

function resolveVercelBlobConfig(): {
  token: string;
  storeId: string;
  sourceEnv: string;
} {
  const candidates: Array<[string, string | undefined]> = [
    ['BLOB_READ_WRITE_TOKEN', process.env.BLOB_READ_WRITE_TOKEN],
    ['VERCEL_BLOB_READ_WRITE_TOKEN', process.env.VERCEL_BLOB_READ_WRITE_TOKEN],
  ];

  for (const [key, val] of Object.entries(process.env)) {
    if (
      key.endsWith('_BLOB_READ_WRITE_TOKEN') &&
      key !== 'BLOB_READ_WRITE_TOKEN' &&
      key !== 'VERCEL_BLOB_READ_WRITE_TOKEN'
    ) {
      candidates.push([key, val]);
    }
  }

  for (const [envKey, raw] of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed) {
      const parts = trimmed.split('_');
      const derivedStoreId = parts[3] ? `store_${parts[3]}` : '';
      const storeId = (process.env.BLOB_STORE_ID || derivedStoreId || '').trim();
      return {
        token: trimmed,
        storeId,
        sourceEnv: envKey,
      };
    }
  }

  return {
    token: '',
    storeId: (process.env.BLOB_STORE_ID || '').trim(),
    sourceEnv: '',
  };
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'vem-com-brasileiro', timestamp: new Date().toISOString() });
  });

  // Public bootstrap (strictly non-sensitive public data — zero PII or secrets)
  app.get('/api/public/bootstrap', (_req: Request, res: Response) => {
    const store = getStore();
    res.json({
      settings: store.settings,
      auditItems: store.auditItems.filter((item) => item.publicVisible),
      socialAccount: {
        username: store.socialAccount.username,
        connectionState: store.socialAccount.connectionState,
        lastSyncAt: store.socialAccount.lastSyncAt,
      },
      instagramMedia: store.instagramMedia.filter((m) => m.visible),
      properties: store.properties.filter((p) => p.approved && p.published),
      services: store.services
        .filter((s) => s.approved && s.published)
        .sort((a, b) => a.orderIndex - b.orderIndex),
      galleries: store.galleries.filter((g) => g.published),
      testimonials: store.testimonials.filter((t) => t.authorized && t.published),
    });
  });

  // Public lead submission (rate-limited, LGPD consent enforced)
  app.post('/api/leads', rateLimit(15, 60_000), (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanString(body.name, VALIDATION_LIMITS.leadNameMax);
    const phone = cleanString(body.phone, VALIDATION_LIMITS.leadPhoneMax);
    const email = cleanString(body.email, VALIDATION_LIMITS.emailMax);
    const interest = cleanString(body.interest, VALIDATION_LIMITS.leadInterestMax);
    const message = cleanString(body.message, VALIDATION_LIMITS.leadMessageMax);
    const propertyId = cleanString(body.propertyId, VALIDATION_LIMITS.idMax);
    const lgpdConsent = body.lgpdConsent === true;
    const origin = body.origin === 'whatsapp_intent' ? 'whatsapp_intent' : 'public_form';

    if (name.length < 2) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe seu nome completo.' });
      return;
    }
    if (phone.length < 8) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe um telefone ou WhatsApp válido.' });
      return;
    }
    if (interest.length < 2) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Selecione o tipo de atendimento desejado.' });
      return;
    }
    if (!lgpdConsent) {
      res.status(400).json({
        error: 'LGPD_CONSENT_REQUIRED',
        message: 'É necessário concordar com o aviso de privacidade (LGPD) para enviar sua solicitação.',
      });
      return;
    }

    const store = getStore();
    const lead = {
      id: `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      phone,
      email,
      interest,
      message,
      propertyId: VALIDATION_LIMITS.idPattern.test(propertyId) ? propertyId : '',
      lgpdConsent: true,
      status: 'new' as const,
      origin: origin as 'public_form' | 'whatsapp_intent',
      createdAt: new Date().toISOString(),
    };
    store.leads = [lead, ...store.leads].slice(0, 500);
    saveStore(store);

    res.status(201).json({ ok: true, id: lead.id });
  });

  // Public Virtual Assistant endpoint (grounded strictly on confirmed facts, points to official Instagram & WhatsApp)
  app.post('/api/assistant/chat', rateLimit(20, 60_000), async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const message = cleanString(body.message, 400);
    if (message.length < 2) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Digite sua dúvida para continuar.' });
      return;
    }

    const store = getStore();
    const s = store.settings;
    const servicesSummary = store.services
      .filter((srv) => srv.approved && srv.published)
      .map((srv) => `- ${srv.title}: ${srv.summary}`)
      .join('\n');

    const deterministicReply = () => {
      const lower = message.toLowerCase();
      if (lower.includes('whatsapp') || lower.includes('telefone') || lower.includes('contato') || lower.includes('falar')) {
        return `Você pode falar diretamente com o corretor André Brasileiro pelo WhatsApp ${s.whatsappNumber} ou acompanhar as novidades no Instagram oficial ${s.instagramHandle}.`;
      }
      if (lower.includes('instagram') || lower.includes('rede') || lower.includes('perfil')) {
        return `Nosso Instagram oficial é ${s.instagramHandle} (instagram.com/vemcombrasileiro). Por lá compartilhamos oportunidades em ${s.region}. Para atendimento imediato, use também o WhatsApp ${s.whatsappNumber}.`;
      }
      if (lower.includes('financia') || lower.includes('permuta') || lower.includes('dívida') || lower.includes('divida')) {
        return `Trabalhamos com análise de financiamento bancário, estudo de permuta e transferência de dívida em ${s.region}. Fale pelo WhatsApp ${s.whatsappNumber} ou acompanhe ${s.instagramHandle} para verificar as condições de cada imóvel.`;
      }
      return `Olá! Sou a Camila, do atendimento da ${s.brandName}. Atuamos em ${s.region} com casas em condomínio fechado, casas térreas e terrenos. Acompanhe nossos imóveis no Instagram ${s.instagramHandle} ou fale direto pelo WhatsApp ${s.whatsappNumber}.`;
    };

    if (!process.env.GEMINI_API_KEY) {
      res.json({ ok: true, reply: deterministicReply() });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Dados confirmados:\n- Empresa: ${s.brandName}\n- Corretor: André Brasileiro\n- Região: ${s.region}\n- WhatsApp: ${s.whatsappNumber}\n- Instagram: ${s.instagramHandle}\n- Serviços:\n${servicesSummary}\n\nPergunta do visitante: ${message}`,
        config: {
          systemInstruction:
            'Você é Camila, assistente virtual simpática da Família Brasileiro Imóveis (@vemcombrasileiro). Responda em português do Brasil em no máximo 3 frases curtas e objetivas. Sempre direcione o visitante para o Instagram oficial (@vemcombrasileiro) ou WhatsApp comercial informado. NUNCA invente preços, endereços exatos não informados, métricas ou imóveis fictícios.',
        },
      });
      const reply = (response.text || '').trim() || deterministicReply();
      res.json({ ok: true, reply });
    } catch {
      res.json({ ok: true, reply: deterministicReply() });
    }
  });

  // Admin auth status
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    res.json(getAdminAuthStatus());
  });

  // One-time first-run admin credential claim (only active when env vars unset & not claimed)
  app.post('/api/admin/bootstrap', rateLimit(5, 60_000), (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = cleanString(body.email, VALIDATION_LIMITS.emailMax);
    const password = typeof body.password === 'string' ? body.password : '';
    const result = claimInitialAdmin(email, password);
    if (!result.ok) {
      res.status(400).json({ error: 'BOOTSTRAP_ERROR', message: result.error });
      return;
    }
    const token = signAdminSessionToken(email);
    appendAuditLog({
      action: 'ADMIN_CREDENTIALS_CLAIMED',
      targetCollection: 'admins',
      targetId: email.toLowerCase(),
      actorEmail: email.toLowerCase(),
      details: 'Credencial administrativa inicial registrada com hash scrypt.',
    });
    res.status(201).json({ ok: true, token, email: email.toLowerCase() });
  });

  // Admin password login (scrypt + constant-time check)
  app.post('/api/admin/login', rateLimit(10, 60_000), (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = cleanString(body.email, VALIDATION_LIMITS.emailMax);
    const password = typeof body.password === 'string' ? body.password : '';

    const status = getAdminAuthStatus();
    if (status.needsSetup) {
      res.status(409).json({
        error: 'SETUP_REQUIRED',
        message: 'Defina as credenciais iniciais do administrador para ativar o painel.',
      });
      return;
    }

    if (!verifyAdminCredentials(email, password)) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' });
      return;
    }

    const token = signAdminSessionToken(email);
    appendAuditLog({
      action: 'ADMIN_LOGIN',
      targetCollection: 'admins',
      targetId: email.toLowerCase(),
      actorEmail: email.toLowerCase(),
      details: 'Acesso autenticado ao painel administrativo.',
    });
    res.json({ ok: true, token, email: email.toLowerCase() });
  });

  // Protected Admin Dashboard snapshot & diagnostics
  app.get('/api/admin/dashboard', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    const authStatus = getAdminAuthStatus();
    res.json({
      settings: store.settings,
      auditItems: store.auditItems,
      socialAccount: store.socialAccount,
      instagramMedia: store.instagramMedia,
      instagramSyncLogs: store.instagramSyncLogs,
      properties: store.properties,
      services: store.services,
      galleries: store.galleries,
      testimonials: store.testimonials,
      leads: store.leads,
      aiDrafts: store.aiDrafts,
      auditLogs: store.auditLogs,
      diagnostics: {
        firebaseConfigured: Boolean(firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId),
        firebaseProjectId: firebaseConfig.projectId,
        adminEnvConfigured: hasEnvAdminCredentials(),
        adminClaimed: authStatus.adminClaimed,
        metaOAuthConfigured: isMetaOAuthConfigured(),
        metaRedirectUri: resolveRedirectUri(),
        metaConnectionState: store.socialAccount.connectionState,
        vercelBlobConfigured: Boolean(resolveVercelBlobConfig().token),
        blobStoreId: resolveVercelBlobConfig().storeId || undefined,
        blobSourceEnv: resolveVercelBlobConfig().sourceEnv || undefined,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        cronConfigured: Boolean(process.env.CRON_SECRET),
      },
    });
  });

  // Update site settings
  app.put('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const store = getStore();
    const next = {
      ...store.settings,
      brandName: cleanString(body.brandName ?? store.settings.brandName, VALIDATION_LIMITS.brandNameMax) || store.settings.brandName,
      instagramHandle: cleanString(body.instagramHandle ?? store.settings.instagramHandle, VALIDATION_LIMITS.handleMax) || store.settings.instagramHandle,
      tagline: cleanString(body.tagline ?? store.settings.tagline, VALIDATION_LIMITS.taglineMax),
      bioSummary: cleanString(body.bioSummary ?? store.settings.bioSummary, VALIDATION_LIMITS.bioSummaryMax),
      whatsappNumber: cleanString(body.whatsappNumber ?? store.settings.whatsappNumber, VALIDATION_LIMITS.whatsappNumberMax),
      whatsappUrl: sanitizeSafeUrl(body.whatsappUrl ?? store.settings.whatsappUrl, VALIDATION_LIMITS.whatsappUrlMax) || store.settings.whatsappUrl,
      contactEmail: cleanString(body.contactEmail ?? store.settings.contactEmail, VALIDATION_LIMITS.emailMax),
      creci: cleanString(body.creci ?? store.settings.creci, VALIDATION_LIMITS.creciMax),
      region: cleanString(body.region ?? store.settings.region, VALIDATION_LIMITS.regionMax),
      heroTitle: cleanString(body.heroTitle ?? store.settings.heroTitle, VALIDATION_LIMITS.heroTitleMax) || store.settings.heroTitle,
      heroSubtitle: cleanString(body.heroSubtitle ?? store.settings.heroSubtitle, VALIDATION_LIMITS.heroSubtitleMax),
      heroImageUrl: sanitizeSafeUrl(body.heroImageUrl ?? store.settings.heroImageUrl, VALIDATION_LIMITS.urlMax) || store.settings.heroImageUrl,
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(body.primaryColor || ''))
        ? String(body.primaryColor)
        : store.settings.primaryColor,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ''))
        ? String(body.accentColor)
        : store.settings.accentColor,
      seoTitle: cleanString(body.seoTitle ?? store.settings.seoTitle, VALIDATION_LIMITS.seoTitleMax),
      seoDescription: cleanString(body.seoDescription ?? store.settings.seoDescription, VALIDATION_LIMITS.seoDescriptionMax),
      lgpdNotice: cleanString(body.lgpdNotice ?? store.settings.lgpdNotice, VALIDATION_LIMITS.lgpdNoticeMax),
      updatedAt: new Date().toISOString(),
    };
    store.settings = next;
    saveStore(store);
    appendAuditLog({
      action: 'SETTINGS_UPDATED',
      targetCollection: 'settings',
      targetId: 'site',
      actorEmail: req.adminEmail || 'admin',
      details: 'Configurações institucionais, visuais ou SEO atualizadas.',
    });
    res.json({ ok: true, settings: next });
  });

  // Properties CRUD
  app.post('/api/admin/properties', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanString(body.title, VALIDATION_LIMITS.propertyTitleMax);
    const city = cleanString(body.city || 'Itupeva - SP', 80);
    if (title.length < 3) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Título do imóvel deve ter ao menos 3 caracteres.' });
      return;
    }
    const allowedTypes = [
      'casa_condominio',
      'casa_terrea',
      'terreno',
      'sobrado',
      'apartamento',
      'chacara',
      'comercial',
      'outro',
    ] as const;
    const propertyType = allowedTypes.includes(body.propertyType as (typeof allowedTypes)[number])
      ? (body.propertyType as (typeof allowedTypes)[number])
      : 'casa_condominio';
    const allowedOrigins = ['manual', 'instagram_imported', 'institutional', 'team', 'ai_assisted', 'vercel_blob'] as const;
    const origin = allowedOrigins.includes(body.origin as (typeof allowedOrigins)[number])
      ? (body.origin as (typeof allowedOrigins)[number])
      : 'manual';
    const rawGallery = Array.isArray(body.galleryUrls)
      ? body.galleryUrls
          .map((u) => sanitizeSafeUrl(u, VALIDATION_LIMITS.urlMax))
          .filter(Boolean)
          .slice(0, 120)
      : [];
    const primaryImage = sanitizeSafeUrl(body.imageUrl, VALIDATION_LIMITS.urlMax) || rawGallery[0] || '';
    const galleryUrls =
      rawGallery.length > 0 ? rawGallery : primaryImage ? [primaryImage] : [];
    const now = new Date().toISOString();
    const item = {
      id: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      code: cleanString(body.code, 32),
      title,
      neighborhood: cleanString(body.neighborhood, 120),
      city,
      propertyType,
      priceLabel: cleanString(body.priceLabel, 80),
      areaLabel: cleanString(body.areaLabel, 60),
      bedrooms: cleanString(body.bedrooms, 16),
      bathrooms: cleanString(body.bathrooms, 16),
      parking: cleanString(body.parking, 16),
      description: cleanString(body.description, VALIDATION_LIMITS.propertyDescriptionMax),
      highlights: Array.isArray(body.highlights)
        ? body.highlights.map((h) => cleanString(h, 120)).filter(Boolean).slice(0, 8)
        : [],
      imageUrl: primaryImage,
      miniImageUrl: sanitizeSafeUrl(body.miniImageUrl, VALIDATION_LIMITS.urlMax) || galleryUrls[1] || primaryImage,
      galleryUrls,
      videoUrl: sanitizeSafeUrl(body.videoUrl, VALIDATION_LIMITS.urlMax),
      permalink: sanitizeSafeUrl(body.permalink, 500),
      origin,
      approved: body.approved !== false,
      published: body.published !== false,
      featured: body.featured === true,
      createdBy: req.adminEmail || 'admin',
      createdAt: now,
      updatedAt: now,
    };
    const store = getStore();
    store.properties = [item, ...store.properties];
    saveStore(store);
    appendAuditLog({
      action: 'PROPERTY_CREATED',
      targetCollection: 'properties',
      targetId: item.id,
      actorEmail: req.adminEmail || 'admin',
      details: `Imóvel "${item.title}" cadastrado (${item.origin}).`,
    });
    res.status(201).json({ ok: true, property: item });
  });

  app.put('/api/admin/properties/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const store = getStore();
    const idx = store.properties.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Imóvel não encontrado.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const existing = store.properties[idx];
    const allowedTypes = [
      'casa_condominio',
      'casa_terrea',
      'terreno',
      'sobrado',
      'apartamento',
      'chacara',
      'comercial',
      'outro',
    ] as const;
    const nextType = allowedTypes.includes(body.propertyType as (typeof allowedTypes)[number])
      ? (body.propertyType as (typeof allowedTypes)[number])
      : existing.propertyType;
    const nextGallery = Array.isArray(body.galleryUrls)
      ? body.galleryUrls
          .map((u) => sanitizeSafeUrl(u, VALIDATION_LIMITS.urlMax))
          .filter(Boolean)
          .slice(0, 120)
      : existing.galleryUrls;
    const nextHighlights = Array.isArray(body.highlights)
      ? body.highlights.map((h) => cleanString(h, 120)).filter(Boolean).slice(0, 12)
      : existing.highlights;
    const updated = {
      ...existing,
      code: body.code !== undefined ? cleanString(body.code, 32) : existing.code,
      title: cleanString(body.title ?? existing.title, VALIDATION_LIMITS.propertyTitleMax) || existing.title,
      neighborhood: cleanString(body.neighborhood ?? existing.neighborhood, 120),
      city: cleanString(body.city ?? existing.city, 80) || existing.city,
      propertyType: nextType,
      priceLabel: cleanString(body.priceLabel ?? existing.priceLabel, 80),
      areaLabel: cleanString(body.areaLabel ?? existing.areaLabel, 60),
      bedrooms: body.bedrooms !== undefined ? cleanString(body.bedrooms, 16) : existing.bedrooms,
      bathrooms: body.bathrooms !== undefined ? cleanString(body.bathrooms, 16) : existing.bathrooms,
      parking: body.parking !== undefined ? cleanString(body.parking, 16) : existing.parking,
      description: cleanString(body.description ?? existing.description, VALIDATION_LIMITS.propertyDescriptionMax),
      highlights: nextHighlights,
      imageUrl:
        body.imageUrl !== undefined
          ? sanitizeSafeUrl(body.imageUrl, VALIDATION_LIMITS.urlMax)
          : existing.imageUrl,
      miniImageUrl:
        body.miniImageUrl !== undefined
          ? sanitizeSafeUrl(body.miniImageUrl, VALIDATION_LIMITS.urlMax)
          : existing.miniImageUrl,
      galleryUrls: nextGallery,
      videoUrl:
        body.videoUrl !== undefined
          ? sanitizeSafeUrl(body.videoUrl, VALIDATION_LIMITS.urlMax)
          : existing.videoUrl,
      permalink:
        body.permalink !== undefined
          ? sanitizeSafeUrl(body.permalink, 500)
          : existing.permalink,
      published: typeof body.published === 'boolean' ? body.published : existing.published,
      approved: typeof body.approved === 'boolean' ? body.approved : existing.approved,
      featured: typeof body.featured === 'boolean' ? body.featured : existing.featured,
      updatedAt: new Date().toISOString(),
    };
    store.properties[idx] = updated;
    saveStore(store);
    appendAuditLog({
      action: 'PROPERTY_UPDATED',
      targetCollection: 'properties',
      targetId: updated.id,
      actorEmail: req.adminEmail || 'admin',
      details: `Imóvel "${updated.title}" atualizado.`,
    });
    res.json({ ok: true, property: updated });
  });

  app.delete('/api/admin/properties/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    store.properties = store.properties.filter((p) => p.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // Services CRUD
  app.post('/api/admin/services', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanString(body.title, 120);
    const summary = cleanString(body.summary, 500);
    if (title.length < 3 || summary.length < 5) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe título e resumo do serviço.' });
      return;
    }
    const store = getStore();
    const item = {
      id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      summary,
      region: cleanString(body.region || store.settings.region, 120),
      orderIndex: store.services.length + 1,
      origin: 'manual' as const,
      approved: true,
      published: body.published !== false,
      updatedAt: new Date().toISOString(),
    };
    store.services = [...store.services, item];
    saveStore(store);
    res.status(201).json({ ok: true, service: item });
  });

  app.delete('/api/admin/services/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    store.services = store.services.filter((s) => s.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // Galleries / Media assets
  app.post('/api/admin/galleries', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanString(body.title, 140);
    const url = sanitizeSafeUrl(body.url, VALIDATION_LIMITS.urlMax);
    if (title.length < 2 || !url) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe título e URL válida da mídia.' });
      return;
    }
    const item = {
      id: `gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      category: cleanString(body.category || 'Institucional', 60),
      mediaType: body.mediaType === 'video' ? ('video' as const) : ('image' as const),
      url,
      originalName: cleanString(body.originalName, 200),
      origin: body.origin === 'vercel_blob' ? ('vercel_blob' as const) : ('manual' as const),
      uploadedBy: req.adminEmail || 'admin',
      published: body.published !== false,
      createdAt: new Date().toISOString(),
    };
    const store = getStore();
    store.galleries = [item, ...store.galleries];
    saveStore(store);
    res.status(201).json({ ok: true, asset: item });
  });

  app.delete('/api/admin/galleries/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    store.galleries = store.galleries.filter((g) => g.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // Authorized Testimonials
  app.post('/api/admin/testimonials', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const authorName = cleanString(body.authorName, 100);
    const quote = cleanString(body.quote, VALIDATION_LIMITS.quoteMax);
    const authorized = body.authorized === true;
    if (authorName.length < 2 || quote.length < 5) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe nome do cliente e depoimento.' });
      return;
    }
    if (!authorized) {
      res.status(400).json({
        error: 'AUTHORIZATION_REQUIRED',
        message: 'Depoimentos só podem ser cadastrados com autorização explícita do cliente.',
      });
      return;
    }
    const item = {
      id: `test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorName,
      contextLabel: cleanString(body.contextLabel, 120),
      quote,
      authorized: true,
      published: body.published !== false,
      origin: 'manual' as const,
      createdAt: new Date().toISOString(),
    };
    const store = getStore();
    store.testimonials = [item, ...store.testimonials];
    saveStore(store);
    res.status(201).json({ ok: true, testimonial: item });
  });

  app.delete('/api/admin/testimonials/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    store.testimonials = store.testimonials.filter((t) => t.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // Leads status management
  app.patch('/api/admin/leads/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const allowed = ['new', 'contacted', 'qualified', 'archived'] as const;
    if (!allowed.includes(body.status as (typeof allowed)[number])) {
      res.status(400).json({ error: 'INVALID_STATUS', message: 'Status inválido.' });
      return;
    }
    const store = getStore();
    const idx = store.leads.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Lead não encontrado.' });
      return;
    }
    store.leads[idx] = { ...store.leads[idx], status: body.status as (typeof allowed)[number] };
    saveStore(store);
    res.json({ ok: true, lead: store.leads[idx] });
  });

  app.delete('/api/admin/leads/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    store.leads = store.leads.filter((l) => l.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // Official Meta / Instagram OAuth & Sync routes
  app.get('/api/instagram/oauth/url', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const result = buildMetaOAuthUrl(req.adminEmail || 'admin');
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const errorDesc = typeof req.query.error_description === 'string' ? req.query.error_description : '';

    if (errorDesc || !code || !state) {
      const msg = escapeHtml(errorDesc || 'Autorização cancelada ou parâmetros ausentes.');
      res.status(400).send(`
        <!doctype html>
        <html lang="pt-BR">
          <body style="font-family:sans-serif;padding:32px;background:#0c0d10;color:#faf9f6;">
            <h2>Autorização Instagram não concluída</h2>
            <p>${msg}</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', message: ${JSON.stringify(msg)} }, '*');
                setTimeout(() => window.close(), 1200);
              }
            </script>
          </body>
        </html>
      `);
      return;
    }

    const result = await handleMetaCallbackCode(code, state);
    if (!result.ok) {
      const msg = escapeHtml(result.errorMessage || 'Falha na conexão com a Meta.');
      res.status(400).send(`
        <!doctype html>
        <html lang="pt-BR">
          <body style="font-family:sans-serif;padding:32px;background:#0c0d10;color:#faf9f6;">
            <h2>Falha na conexão Meta</h2>
            <p>${msg}</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', message: ${JSON.stringify(msg)} }, '*');
                setTimeout(() => window.close(), 1800);
              }
            </script>
          </body>
        </html>
      `);
      return;
    }

    const safeUsername = escapeHtml(result.username || 'vemcombrasileiro');
    res.send(`
      <!doctype html>
      <html lang="pt-BR">
        <body style="font-family:sans-serif;padding:32px;background:#0c0d10;color:#faf9f6;">
          <h2>Instagram conectado com sucesso (@${safeUsername})</h2>
          <p>Sincronização iniciada. Esta janela fechará automaticamente.</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', provider: 'instagram', username: ${JSON.stringify(safeUsername)} }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
  });

  app.post('/api/instagram/sync', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const result = await syncInstagramMedia(req.adminEmail || 'admin');
    const store = getStore();
    if (!result.ok) {
      res.status(400).json({
        ok: false,
        error: result.error,
        log: result.log,
        socialAccount: store.socialAccount,
      });
      return;
    }
    res.json({
      ok: true,
      log: result.log,
      socialAccount: store.socialAccount,
      instagramMedia: store.instagramMedia,
    });
  });

  app.post('/api/instagram/disconnect', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    disconnectInstagram(req.adminEmail || 'admin');
    const store = getStore();
    res.json({ ok: true, socialAccount: store.socialAccount });
  });

  app.patch('/api/instagram/media/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const store = getStore();
    const idx = store.instagramMedia.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Publicação não encontrada.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    store.instagramMedia[idx] = {
      ...store.instagramMedia[idx],
      visible: typeof body.visible === 'boolean' ? body.visible : store.instagramMedia[idx].visible,
      featured: typeof body.featured === 'boolean' ? body.featured : store.instagramMedia[idx].featured,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    res.json({ ok: true, item: store.instagramMedia[idx] });
  });

  // Vercel Cron / Scheduled Sync endpoint
  app.get('/api/cron/instagram-sync', async (req: Request, res: Response) => {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret || req.headers.authorization !== `Bearer ${cronSecret}`) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const result = await syncInstagramMedia('vercel_cron');
    res.status(result.ok ? 200 : 400).json(result);
  });

  // Admin status & connectivity probe for Vercel Blob Storage
  app.get('/api/blob/status', requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    const blobCfg = resolveVercelBlobConfig();
    if (!blobCfg.token) {
      res.json({
        ok: true,
        configured: false,
        reachable: false,
        storeId: blobCfg.storeId || null,
        sourceEnv: null,
        message:
          'Aguardando conexão do Storage Vercel Blob (BLOB_READ_WRITE_TOKEN no ambiente).',
      });
      return;
    }

    try {
      await list({ limit: 1, token: blobCfg.token });
      res.json({
        ok: true,
        configured: true,
        reachable: true,
        storeId: blobCfg.storeId || null,
        sourceEnv: blobCfg.sourceEnv,
        message: 'Storage Vercel Blob conectado e respondendo normalmente.',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        configured: true,
        reachable: false,
        storeId: blobCfg.storeId || null,
        sourceEnv: blobCfg.sourceEnv,
        message:
          err instanceof Error
            ? `Token encontrado (${blobCfg.sourceEnv}), mas a validação falhou: ${err.message}`
            : 'Falha ao validar conexão com o Vercel Blob Storage.',
      });
    }
  });

  // Direct browser-to-Vercel Blob client token exchange (handles high-res photos & videos without serverless 4.5MB limit)
  app.post('/api/blob/handle-upload', async (req: Request, res: Response) => {
    const body = req.body as HandleUploadBody;
    let adminEmail = 'admin';

    // Require admin Bearer token whenever generating a client upload token
    if (body?.type === 'blob.generate-client-token') {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      const verified = token ? verifyAdminSessionToken(token) : null;
      if (!verified) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Sessão administrativa necessária para enviar arquivos.',
        });
        return;
      }
      adminEmail = verified.email;
    }

    const blobCfg = resolveVercelBlobConfig();
    if (!blobCfg.token) {
      res.status(400).json({
        error: 'MISSING_BLOB_TOKEN',
        message:
          'Conecte o Vercel Blob Storage ao projeto (BLOB_READ_WRITE_TOKEN) para enviar arquivos do dispositivo.',
      });
      return;
    }

    const shouldEnableCallback =
      body?.type === 'blob.upload-completed' ||
      process.env.VERCEL === '1' ||
      Boolean(process.env.VERCEL_BLOB_CALLBACK_URL);

    try {
      const jsonResponse = await handleUpload({
        body,
        request: req,
        token: blobCfg.token,
        onBeforeGenerateToken: async (pathname, clientPayload) => {
          const safeName = cleanString(pathname.split('/').pop() || 'arquivo', 140).replace(
            /[^a-zA-Z0-9._-]/g,
            '_'
          );
          if (!safeName) {
            throw new Error('Nome de arquivo inválido.');
          }
          return {
            allowedContentTypes: [
              'image/jpeg',
              'image/png',
              'image/webp',
              'image/avif',
              'image/gif',
              'video/mp4',
              'video/webm',
              'video/quicktime',
            ],
            maximumSizeInBytes: 50 * 1024 * 1024,
            addRandomSuffix: true,
            tokenPayload: JSON.stringify({
              actorEmail: adminEmail,
              clientPayload: cleanString(clientPayload || '', 240),
            }),
          };
        },
        ...(shouldEnableCallback
          ? {
              onUploadCompleted: async ({ blob, tokenPayload }) => {
                let actor = 'admin';
                try {
                  const parsed = tokenPayload
                    ? (JSON.parse(tokenPayload) as { actorEmail?: string })
                    : {};
                  if (parsed.actorEmail) actor = parsed.actorEmail;
                } catch {
                  // ignore parse fallback
                }
                appendAuditLog({
                  action: 'VERCEL_BLOB_CLIENT_UPLOAD',
                  targetCollection: 'properties',
                  targetId: blob.url,
                  actorEmail: actor,
                  details: `Upload direto concluído para Vercel Blob (${blob.pathname}).`,
                });
              },
            }
          : {}),
      });
      res.json(jsonResponse);
    } catch (err) {
      res.status(400).json({
        error: 'BLOB_HANDLE_UPLOAD_FAILED',
        message: err instanceof Error ? err.message : 'Falha ao autorizar envio ao Vercel Blob.',
      });
    }
  });

  // Server-proxied Vercel Blob Upload fallback (for small/medium files & local preview environments)
  app.post('/api/blob/upload', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const blobCfg = resolveVercelBlobConfig();
    if (!blobCfg.token) {
      res.status(400).json({
        error: 'MISSING_BLOB_TOKEN',
        message:
          'Conecte o Vercel Blob Storage ao projeto (BLOB_READ_WRITE_TOKEN) para enviar arquivos do dispositivo.',
      });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const fileName = cleanString(body.fileName, 160).replace(/[^a-zA-Z0-9._-]/g, '_');
    const mimeType = cleanString(body.mimeType, 80);
    const category =
      cleanString(body.category || 'imoveis', 40).replace(/[^a-zA-Z0-9_-]/g, '') || 'imoveis';
    const base64Data = typeof body.base64Data === 'string' ? body.base64Data : '';

    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
      'image/gif',
      'video/mp4',
      'video/webm',
      'video/quicktime',
    ];
    if (!allowedMimes.includes(mimeType)) {
      res.status(400).json({
        error: 'INVALID_FILE_TYPE',
        message: 'Formato permitido: JPG, PNG, WEBP, AVIF, GIF, MP4, WEBM ou MOV.',
      });
      return;
    }
    if (!fileName || !base64Data) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Arquivo inválido.' });
      return;
    }
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.byteLength > 8 * 1024 * 1024) {
      res.status(400).json({
        error: 'FILE_TOO_LARGE',
        message: 'Limite máximo de 8 MB no modo proxy.',
      });
      return;
    }

    try {
      const blob = await put(`vemcombrasileiro/${category}/${Date.now()}-${fileName}`, buffer, {
        access: 'public',
        contentType: mimeType,
        addRandomSuffix: true,
        token: blobCfg.token,
      });
      appendAuditLog({
        action: 'VERCEL_BLOB_UPLOAD',
        targetCollection: 'properties',
        targetId: blob.url,
        actorEmail: req.adminEmail || 'admin',
        details: `Arquivo "${fileName}" enviado para Vercel Blob (${category}).`,
      });
      res.status(201).json({ ok: true, url: blob.url, originalName: fileName });
    } catch (err) {
      res.status(500).json({
        error: 'BLOB_UPLOAD_FAILED',
        message: err instanceof Error ? err.message : 'Falha ao enviar arquivo ao Vercel Blob.',
      });
    }
  });

  // Safe deletion of Vercel Blob asset
  app.post('/api/blob/delete', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const safeUrl = sanitizeSafeUrl(body.url, VALIDATION_LIMITS.urlMax);
    let isValidBlobHost = false;
    if (safeUrl) {
      try {
        const parsed = new URL(safeUrl);
        isValidBlobHost =
          parsed.protocol === 'https:' && parsed.hostname.endsWith('.blob.vercel-storage.com');
      } catch {
        isValidBlobHost = false;
      }
    }
    if (!safeUrl || !isValidBlobHost) {
      res.status(400).json({ error: 'INVALID_BLOB_URL', message: 'URL Vercel Blob inválida.' });
      return;
    }
    const blobCfg = resolveVercelBlobConfig();
    if (!blobCfg.token) {
      res.status(400).json({
        error: 'MISSING_BLOB_TOKEN',
        message: 'BLOB_READ_WRITE_TOKEN ausente no ambiente.',
      });
      return;
    }
    try {
      await del(safeUrl, { token: blobCfg.token });
      appendAuditLog({
        action: 'VERCEL_BLOB_DELETED',
        targetCollection: 'properties',
        targetId: safeUrl,
        actorEmail: req.adminEmail || 'admin',
        details: 'Arquivo removido do Vercel Blob Storage.',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: 'BLOB_DELETE_FAILED',
        message: err instanceof Error ? err.message : 'Não foi possível excluir do Vercel Blob.',
      });
    }
  });

  // Auxiliary Gemini AI Content Assistant (strictly marked ai_assisted, requires approval)
  app.post('/api/ai/assist', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(400).json({
        error: 'MISSING_GEMINI_KEY',
        message: 'Chave GEMINI_API_KEY não configurada no servidor.',
      });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const targetType = (
      ['institutional_text', 'seo_meta', 'service_description', 'campaign_draft'].includes(
        String(body.targetType)
      )
        ? String(body.targetType)
        : 'institutional_text'
    ) as 'institutional_text' | 'seo_meta' | 'service_description' | 'campaign_draft';
    const promptContext = cleanString(body.prompt, 600);
    if (promptContext.length < 4) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Descreva o que deseja rascunhar.' });
      return;
    }

    try {
      const store = getStore();
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Dados confirmados da marca:\n- Marca: ${store.settings.brandName}\n- Instagram: ${store.settings.instagramHandle}\n- Região: ${store.settings.region}\n- WhatsApp: ${store.settings.whatsappNumber}\n- Biografia: ${store.settings.bioSummary}\n\nTipo de material solicitado: ${targetType}\nSolicitação do administrador: ${promptContext}`,
        config: {
          systemInstruction:
            'Você é um assistente editorial da imobiliária Família Brasileiro Imóveis (@vemcombrasileiro), atuante em Itupeva e Região (SP). Gere textos em português do Brasil claro, elegante e objetivo. REGRAS ESTRITAS: nunca invente preços, metragens, depoimentos, números de vendas, seguidores, CRECI ou publicações falsas do Instagram. Use apenas os dados confirmados informados.',
        },
      });
      const generatedText = (response.text || '').trim().slice(0, VALIDATION_LIMITS.aiContentMax);
      if (!generatedText) {
        res.status(502).json({ error: 'EMPTY_AI_RESPONSE', message: 'A IA não retornou conteúdo.' });
        return;
      }

      const draft = {
        id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        targetType,
        title: promptContext.slice(0, 120),
        content: generatedText,
        origin: 'ai_assisted' as const,
        status: 'pending_approval' as const,
        createdBy: req.adminEmail || 'admin',
        createdAt: new Date().toISOString(),
      };
      store.aiDrafts = [draft, ...store.aiDrafts].slice(0, 40);
      saveStore(store);

      appendAuditLog({
        action: 'AI_DRAFT_CREATED',
        targetCollection: 'aiDrafts',
        targetId: draft.id,
        actorEmail: req.adminEmail || 'admin',
        details: `Rascunho assistido por IA (${targetType}) aguardando aprovação.`,
      });

      res.status(201).json({ ok: true, draft });
    } catch (err) {
      res.status(500).json({
        error: 'AI_ERROR',
        message: err instanceof Error ? err.message : 'Erro ao consultar assistente Gemini.',
      });
    }
  });

  app.patch('/api/admin/ai-drafts/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'approved' ? 'approved' : body.status === 'rejected' ? 'rejected' : null;
    if (!status) {
      res.status(400).json({ error: 'INVALID_STATUS', message: 'Informe approved ou rejected.' });
      return;
    }
    const store = getStore();
    const idx = store.aiDrafts.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Rascunho não encontrado.' });
      return;
    }
    store.aiDrafts[idx] = { ...store.aiDrafts[idx], status };
    saveStore(store);
    res.json({ ok: true, draft: store.aiDrafts[idx] });
  });

  // Dynamic SEO endpoints
  app.get('/robots.txt', (req: Request, res: Response) => {
    const base = resolvePublicBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const base = resolvePublicBaseUrl(req);
    const now = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <lastmod>${now}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
  });

  // Global error handler ensuring JSON responses instead of HTML error pages
  app.use((err: unknown, _req: Request, res: Response, _next: unknown) => {
    console.error('API Error:', err);
    res.status(500).json({
      error: 'SERVER_ERROR',
      message: err instanceof Error ? err.message : 'Erro interno no servidor.',
    });
  });

  return app;
}
