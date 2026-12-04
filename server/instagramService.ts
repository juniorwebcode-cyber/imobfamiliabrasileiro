import crypto from 'crypto';
import type { InstagramMediaItem, InstagramMediaType, InstagramSyncLog } from '../src/types/domain';
import { appendAuditLog, getMetaCreds, getStore, saveMetaCreds, saveStore } from './store';

const GRAPH_VERSION = 'v21.0';
const EPHEMERAL_STATE_KEY = crypto.randomBytes(32).toString('hex');

export function resolveRedirectUri(): string {
  if (process.env.META_REDIRECT_URI) {
    return process.env.META_REDIRECT_URI;
  }
  const baseUrl =
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
  return `${baseUrl.replace(/\/$/, '')}/auth/callback`;
}

export function isMetaOAuthConfigured(): boolean {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

function getStateSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || EPHEMERAL_STATE_KEY;
}

export function createSignedOAuthState(adminEmail: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: adminEmail,
      nonce: crypto.randomBytes(12).toString('hex'),
      exp: Date.now() + 10 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getStateSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedOAuthState(state: string): { email: string } | null {
  const parts = state.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getStateSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      email: string;
      exp: number;
    };
    if (parsed.exp < Date.now()) {
      return null;
    }
    return { email: parsed.email };
  } catch {
    return null;
  }
}

export function buildMetaOAuthUrl(adminEmail: string): {
  ok: boolean;
  url?: string;
  redirectUri: string;
  error?: string;
  message?: string;
} {
  const redirectUri = resolveRedirectUri();
  if (!isMetaOAuthConfigured()) {
    return {
      ok: false,
      redirectUri,
      error: 'MISSING_CREDENTIALS',
      message:
        'Configure META_APP_ID e META_APP_SECRET nas variáveis de ambiente do servidor para iniciar a autorização oficial da Meta.',
    };
  }
  const state = createSignedOAuthState(adminEmail);
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: redirectUri,
    state,
    response_type: 'code',
    scope: 'instagram_basic,pages_show_list,pages_read_engagement',
  });
  return {
    ok: true,
    redirectUri,
    url: `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`,
  };
}

interface GraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

function classifyMetaError(errPayload: GraphErrorPayload): {
  connectionState: 'token_expired' | 'permission_error' | 'rate_limited' | 'auth_error';
  message: string;
} {
  const code = errPayload.error?.code;
  const msg = errPayload.error?.message || 'Erro retornado pela API oficial da Meta.';
  if (code === 190) {
    return { connectionState: 'token_expired', message: `Token expirado: ${msg}` };
  }
  if (code === 10 || code === 200) {
    return { connectionState: 'permission_error', message: `Permissão insuficiente: ${msg}` };
  }
  if (code === 4 || code === 17 || code === 32 || code === 613) {
    return { connectionState: 'rate_limited', message: `Limite de requisições da API atingido: ${msg}` };
  }
  return { connectionState: 'auth_error', message: msg };
}

export async function handleMetaCallbackCode(
  code: string,
  state: string
): Promise<{ ok: boolean; username?: string; errorMessage?: string }> {
  const verifiedState = verifySignedOAuthState(state);
  if (!verifiedState) {
    return { ok: false, errorMessage: 'Parâmetro state inválido ou expirado.' };
  }
  if (!isMetaOAuthConfigured()) {
    return { ok: false, errorMessage: 'Credenciais META_APP_ID / META_APP_SECRET ausentes no servidor.' };
  }

  const redirectUri = resolveRedirectUri();
  try {
    // 1. Exchange code for short-lived user access token
    const tokenParams = new URLSearchParams({
      client_id: process.env.META_APP_ID!,
      client_secret: process.env.META_APP_SECRET!,
      redirect_uri: redirectUri,
      code,
    });
    const tokenRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?${tokenParams.toString()}`
    );
    const tokenJson = (await tokenRes.json()) as { access_token?: string } & GraphErrorPayload;
    if (!tokenRes.ok || !tokenJson.access_token) {
      return {
        ok: false,
        errorMessage: tokenJson.error?.message || 'Falha ao obter token de acesso junto à Meta.',
      };
    }

    // 2. Exchange short-lived token for long-lived 60-day token
    const longParams = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: process.env.META_APP_ID!,
      client_secret: process.env.META_APP_SECRET!,
      fb_exchange_token: tokenJson.access_token,
    });
    const longRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?${longParams.toString()}`
    );
    const longJson = (await longRes.json()) as {
      access_token?: string;
      expires_in?: number;
    } & GraphErrorPayload;
    const accessToken = longJson.access_token || tokenJson.access_token;
    const expiresAt = longJson.expires_in
      ? new Date(Date.now() + longJson.expires_in * 1000).toISOString()
      : '';

    // 3. Resolve Facebook Page -> Instagram Business Account
    const pagesRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(accessToken)}`
    );
    const pagesJson = (await pagesRes.json()) as {
      data?: Array<{
        id: string;
        name: string;
        instagram_business_account?: { id: string; username?: string };
      }>;
    } & GraphErrorPayload;

    if (!pagesRes.ok) {
      return {
        ok: false,
        errorMessage: pagesJson.error?.message || 'Falha ao consultar Páginas vinculadas na Meta.',
      };
    }

    const linkedPage = pagesJson.data?.find((p) => p.instagram_business_account?.id);
    if (!linkedPage?.instagram_business_account?.id) {
      const store = getStore();
      store.socialAccount = {
        ...store.socialAccount,
        connectionState: 'permission_error',
        lastError:
          'Nenhuma conta Instagram Business/Creator vinculada a uma Página do Facebook foi encontrada nas permissões concedidas.',
        updatedAt: new Date().toISOString(),
      };
      saveStore(store);
      return {
        ok: false,
        errorMessage: store.socialAccount.lastError,
      };
    }

    const igId = linkedPage.instagram_business_account.id;
    const username = linkedPage.instagram_business_account.username || 'vemcombrasileiro';

    saveMetaCreds({
      accessToken,
      igAccountId: igId,
      username,
      tokenExpiresAt: expiresAt,
      permissions: ['instagram_basic', 'pages_show_list', 'pages_read_engagement'],
    });

    const store = getStore();
    store.socialAccount = {
      id: 'instagram_primary',
      platform: 'instagram',
      username,
      igAccountId: igId,
      connectionState: 'connected',
      permissions: ['instagram_basic', 'pages_show_list', 'pages_read_engagement'],
      tokenExpiresAt: expiresAt,
      lastSyncAt: store.socialAccount.lastSyncAt,
      lastError: '',
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    appendAuditLog({
      action: 'INSTAGRAM_OAUTH_CONNECTED',
      targetCollection: 'socialAccounts',
      targetId: 'instagram_primary',
      actorEmail: verifiedState.email,
      details: `Conta oficial @${username} (${igId}) conectada via Meta OAuth.`,
    });

    // Run immediate initial sync
    await syncInstagramMedia(verifiedState.email);
    return { ok: true, username };
  } catch (err) {
    return {
      ok: false,
      errorMessage: err instanceof Error ? err.message : 'Erro inesperado no callback da Meta.',
    };
  }
}

interface MetaMediaApiNode {
  id: string;
  caption?: string;
  media_type?: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  username?: string;
  children?: {
    data?: Array<{
      id: string;
      media_type?: string;
      media_url?: string;
      thumbnail_url?: string;
    }>;
  };
}

export async function syncInstagramMedia(triggeredBy: string): Promise<{
  ok: boolean;
  log: InstagramSyncLog;
  error?: string;
}> {
  const store = getStore();
  const creds = getMetaCreds();
  const now = new Date().toISOString();

  if (!creds) {
    const log: InstagramSyncLog = {
      id: `sync_${Date.now()}`,
      status: 'disconnected',
      importedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      errorMessage: 'Conta do Instagram ainda não autenticada via OAuth oficial da Meta.',
      triggeredBy,
      createdAt: now,
    };
    store.socialAccount = {
      ...store.socialAccount,
      connectionState: 'disconnected',
      lastError: log.errorMessage,
      updatedAt: now,
    };
    store.instagramSyncLogs = [log, ...store.instagramSyncLogs].slice(0, 50);
    saveStore(store);
    return { ok: false, log, error: log.errorMessage };
  }

  try {
    const fields =
      'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,username,children{id,media_type,media_url,thumbnail_url}';
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
      creds.igAccountId
    )}/media?fields=${encodeURIComponent(fields)}&limit=24&access_token=${encodeURIComponent(creds.accessToken)}`;

    const res = await fetch(url);
    const json = (await res.json()) as { data?: MetaMediaApiNode[] } & GraphErrorPayload;

    if (!res.ok) {
      const classified = classifyMetaError(json);
      const log: InstagramSyncLog = {
        id: `sync_${Date.now()}`,
        status: 'error',
        importedCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errorMessage: classified.message,
        triggeredBy,
        createdAt: now,
      };
      store.socialAccount = {
        ...store.socialAccount,
        connectionState: classified.connectionState,
        lastError: classified.message,
        updatedAt: now,
      };
      store.instagramSyncLogs = [log, ...store.instagramSyncLogs].slice(0, 50);
      saveStore(store);
      return { ok: false, log, error: classified.message };
    }

    const nodes = json.data || [];
    const existingByIgId = new Map(store.instagramMedia.map((m) => [m.igId, m]));
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const node of nodes) {
      if (!node.id || !node.permalink) {
        skippedCount += 1;
        continue;
      }
      const mappedType: InstagramMediaType =
        node.media_type === 'CAROUSEL_ALBUM'
          ? 'CAROUSEL_ALBUM'
          : node.media_type === 'VIDEO'
            ? 'VIDEO'
            : node.media_type === 'IMAGE'
              ? 'IMAGE'
              : 'UNAVAILABLE';

      const childrenUrls =
        node.children?.data
          ?.map((c) => c.media_url || c.thumbnail_url || '')
          .filter(Boolean)
          .slice(0, 10) || [];

      const existing = existingByIgId.get(node.id);
      if (existing) {
        const updated: InstagramMediaItem = {
          ...existing,
          mediaType: mappedType,
          mediaUrl: node.media_url || existing.mediaUrl || '',
          thumbnailUrl: node.thumbnail_url || node.media_url || existing.thumbnailUrl || '',
          permalink: node.permalink,
          caption: (node.caption || '').slice(0, 2500),
          timestamp: node.timestamp || existing.timestamp,
          username: node.username || creds.username,
          childrenUrls,
          updatedAt: now,
        };
        existingByIgId.set(node.id, updated);
        updatedCount += 1;
      } else {
        const created: InstagramMediaItem = {
          id: `ig_${node.id}`,
          igId: node.id,
          mediaType: mappedType,
          mediaUrl: node.media_url || '',
          thumbnailUrl: node.thumbnail_url || node.media_url || '',
          permalink: node.permalink,
          caption: (node.caption || '').slice(0, 2500),
          timestamp: node.timestamp || now,
          username: node.username || creds.username,
          childrenUrls,
          featured: false,
          visible: true,
          origin: 'instagram_imported',
          importedAt: now,
          updatedAt: now,
        };
        existingByIgId.set(node.id, created);
        importedCount += 1;
      }
    }

    store.instagramMedia = Array.from(existingByIgId.values()).sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
    store.socialAccount = {
      ...store.socialAccount,
      username: creds.username,
      igAccountId: creds.igAccountId,
      connectionState: 'connected',
      permissions: creds.permissions,
      tokenExpiresAt: creds.tokenExpiresAt,
      lastSyncAt: now,
      lastError: '',
      updatedAt: now,
    };

    const log: InstagramSyncLog = {
      id: `sync_${Date.now()}`,
      status: 'success',
      importedCount,
      updatedCount,
      skippedCount,
      errorMessage: '',
      triggeredBy,
      createdAt: now,
    };
    store.instagramSyncLogs = [log, ...store.instagramSyncLogs].slice(0, 50);
    saveStore(store);

    appendAuditLog({
      action: 'INSTAGRAM_SYNC',
      targetCollection: 'instagramMedia',
      targetId: creds.igAccountId,
      actorEmail: triggeredBy,
      details: `Importadas: ${importedCount}, Atualizadas: ${updatedCount}, Ignoradas: ${skippedCount}.`,
    });

    return { ok: true, log };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha de rede na sincronização com a Meta.';
    const log: InstagramSyncLog = {
      id: `sync_${Date.now()}`,
      status: 'error',
      importedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      errorMessage: message,
      triggeredBy,
      createdAt: now,
    };
    store.socialAccount = {
      ...store.socialAccount,
      lastError: message,
      updatedAt: now,
    };
    store.instagramSyncLogs = [log, ...store.instagramSyncLogs].slice(0, 50);
    saveStore(store);
    return { ok: false, log, error: message };
  }
}

export function disconnectInstagram(actorEmail: string): void {
  saveMetaCreds(null);
  const store = getStore();
  store.socialAccount = {
    ...store.socialAccount,
    connectionState: 'disconnected',
    igAccountId: '',
    permissions: [],
    tokenExpiresAt: '',
    lastError: '',
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  appendAuditLog({
    action: 'INSTAGRAM_DISCONNECTED',
    targetCollection: 'socialAccounts',
    targetId: 'instagram_primary',
    actorEmail,
    details: 'Integração oficial do Instagram desconectada pelo administrador.',
  });
}
