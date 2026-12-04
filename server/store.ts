import fs from 'fs';
import path from 'path';
import catalogPropertiesData from '../src/data/catalogProperties.json';
import {
  DEFAULT_INSTAGRAM_POSTS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_AUDIT_ITEMS,
  INITIAL_CONFIRMED_SERVICES,
  INITIAL_SOCIAL_ACCOUNT,
} from '../src/data/verifiedAudit';
import type {
  AiDraftItem,
  AuditLogEntry,
  GalleryAsset,
  InstagramAuditItem,
  InstagramMediaItem,
  InstagramSyncLog,
  LeadSubmission,
  PropertyListing,
  ServiceItem,
  SiteSettings,
  SocialAccountStatus,
  TestimonialItem,
} from '../src/types/domain';

export interface MetaServerCredentials {
  accessToken: string;
  igAccountId: string;
  username: string;
  tokenExpiresAt: string;
  permissions: string[];
}

export interface AdminClaimRecord {
  email: string;
  salt: string;
  hash: string;
  claimedAt: string;
}

export interface ServerDataStore {
  catalogVersion?: number;
  settings: SiteSettings;
  auditItems: InstagramAuditItem[];
  socialAccount: SocialAccountStatus;
  instagramMedia: InstagramMediaItem[];
  instagramSyncLogs: InstagramSyncLog[];
  properties: PropertyListing[];
  services: ServiceItem[];
  galleries: GalleryAsset[];
  testimonials: TestimonialItem[];
  leads: LeadSubmission[];
  aiDrafts: AiDraftItem[];
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const ADMIN_CLAIM_FILE = path.join(DATA_DIR, 'admin-claim.json');
const META_CREDS_FILE = path.join(DATA_DIR, 'meta-creds.json');

const CURRENT_CATALOG_VERSION = 4;
const CATALOG_PROPERTIES = catalogPropertiesData as PropertyListing[];

function createDefaultStore(): ServerDataStore {
  return {
    catalogVersion: CURRENT_CATALOG_VERSION,
    settings: { ...DEFAULT_SITE_SETTINGS },
    auditItems: INITIAL_AUDIT_ITEMS.map((item) => ({ ...item })),
    socialAccount: { ...INITIAL_SOCIAL_ACCOUNT },
    instagramMedia: DEFAULT_INSTAGRAM_POSTS.map((item) => ({ ...item })),
    instagramSyncLogs: [],
    properties: CATALOG_PROPERTIES.map((item) => ({ ...item })),
    services: INITIAL_CONFIRMED_SERVICES.map((item) => ({ ...item })),
    galleries: [],
    testimonials: [],
    leads: [],
    aiDrafts: [],
    auditLogs: [],
  };
}

let memoryStore: ServerDataStore | null = null;
let memoryAdminClaim: AdminClaimRecord | null = null;
let memoryMetaCreds: MetaServerCredentials | null = null;

function canWriteLocalFs(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function ensureCatalogCurrent(store: ServerDataStore): ServerDataStore {
  if (
    store.catalogVersion === CURRENT_CATALOG_VERSION &&
    Array.isArray(store.properties) &&
    store.properties.length >= CATALOG_PROPERTIES.length
  ) {
    return store;
  }
  const catalogIds = new Set(CATALOG_PROPERTIES.map((item) => item.id));
  const customManualProperties = (store.properties || []).filter(
    (p) => p.origin !== 'institutional' && !catalogIds.has(p.id)
  );
  const hasLegacyIgPlaceholders =
    !Array.isArray(store.instagramMedia) ||
    store.instagramMedia.length === 0 ||
    store.instagramMedia.some((m) => m.mediaUrl.startsWith('/src/assets/images/'));

  const merged: ServerDataStore = {
    ...store,
    catalogVersion: CURRENT_CATALOG_VERSION,
    instagramMedia: hasLegacyIgPlaceholders
      ? DEFAULT_INSTAGRAM_POSTS.map((item) => ({ ...item }))
      : store.instagramMedia,
    properties: [...customManualProperties, ...CATALOG_PROPERTIES.map((item) => ({ ...item }))],
  };
  saveStore(merged);
  return merged;
}

export function getStore(): ServerDataStore {
  if (memoryStore) {
    return memoryStore;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as Partial<ServerDataStore>;
      const base = createDefaultStore();
      const loaded: ServerDataStore = {
        ...base,
        ...parsed,
        catalogVersion: typeof parsed.catalogVersion === 'number' ? parsed.catalogVersion : 1,
        properties: Array.isArray(parsed.properties) ? parsed.properties : base.properties,
      };
      memoryStore = ensureCatalogCurrent(loaded);
      return memoryStore;
    }
  } catch {
    // Fall back to default store if unreadable
  }
  memoryStore = createDefaultStore();
  return memoryStore;
}

export function saveStore(store: ServerDataStore): void {
  memoryStore = store;
  if (!canWriteLocalFs()) {
    return;
  }
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(store), 'utf-8');
  } catch {
    // Read-only filesystem in serverless runtime; keep in-memory
  }
}

export function getAdminClaim(): AdminClaimRecord | null {
  if (memoryAdminClaim) {
    return memoryAdminClaim;
  }
  try {
    if (fs.existsSync(ADMIN_CLAIM_FILE)) {
      memoryAdminClaim = JSON.parse(fs.readFileSync(ADMIN_CLAIM_FILE, 'utf-8')) as AdminClaimRecord;
      return memoryAdminClaim;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function saveAdminClaim(claim: AdminClaimRecord): void {
  memoryAdminClaim = claim;
  if (!canWriteLocalFs()) {
    return;
  }
  try {
    fs.writeFileSync(ADMIN_CLAIM_FILE, JSON.stringify(claim, null, 2), 'utf-8');
  } catch {
    // Read-only filesystem in serverless runtime
  }
}

export function getMetaCreds(): MetaServerCredentials | null {
  if (process.env.META_LONG_LIVED_TOKEN && process.env.META_IG_USER_ID) {
    return {
      accessToken: process.env.META_LONG_LIVED_TOKEN,
      igAccountId: process.env.META_IG_USER_ID,
      username: process.env.META_IG_USERNAME || 'vemcombrasileiro',
      tokenExpiresAt: '',
      permissions: ['instagram_basic', 'pages_show_list'],
    };
  }
  if (memoryMetaCreds) {
    return memoryMetaCreds;
  }
  try {
    if (fs.existsSync(META_CREDS_FILE)) {
      memoryMetaCreds = JSON.parse(fs.readFileSync(META_CREDS_FILE, 'utf-8')) as MetaServerCredentials;
      return memoryMetaCreds;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function saveMetaCreds(creds: MetaServerCredentials | null): void {
  memoryMetaCreds = creds;
  if (!canWriteLocalFs()) {
    return;
  }
  try {
    if (creds === null) {
      if (fs.existsSync(META_CREDS_FILE)) {
        fs.unlinkSync(META_CREDS_FILE);
      }
      return;
    }
    fs.writeFileSync(META_CREDS_FILE, JSON.stringify(creds, null, 2), 'utf-8');
  } catch {
    // Ignore in read-only runtimes
  }
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): AuditLogEntry {
  const store = getStore();
  const full: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs = [full, ...store.auditLogs].slice(0, 100);
  saveStore(store);
  return full;
}
