/**
 * Security Rules Verification Suite (Phase 0 TDD)
 * Covers the Dirty Dozen adversarial payloads against firestore.rules.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Lead Create',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'lead_shadow_1',
      name: 'Teste',
      phone: '11999998888',
      interest: 'Casa em Itupeva',
      lgpdConsent: true,
      status: 'new',
      origin: 'public_form',
      isAdmin: true
    }
  },
  {
    id: 2,
    name: 'LGPD Consent Bypass on Lead Create',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'lead_nolgpd_2',
      name: 'Teste',
      phone: '11999998888',
      interest: 'Terreno',
      lgpdConsent: false,
      status: 'new',
      origin: 'public_form'
    }
  },
  {
    id: 3,
    name: 'Lead Status Spoofing on Create',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'lead_status_3',
      name: 'Teste',
      phone: '11999998888',
      interest: 'Casa',
      lgpdConsent: true,
      status: 'qualified',
      origin: 'public_form'
    }
  },
  {
    id: 4,
    name: 'Public Read of Leads PII',
    collection: 'leads',
    operation: 'list',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Unverified Admin Email Spoof',
    collection: 'settings',
    operation: 'update',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'Unpublished Property Read by Visitor',
    collection: 'properties',
    operation: 'get',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Unauthorized Testimonial Read',
    collection: 'testimonials',
    operation: 'get',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Document ID Poisoning (>128 chars)',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Client-Side Backdated Timestamp on Lead Create',
    collection: 'leads',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Non-Admin Overwrite of Site Settings',
    collection: 'settings',
    operation: 'update',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Visitor Forging Instagram Media Post',
    collection: 'instagramMedia',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Visitor Reading Admin Audit or Sync Logs',
    collection: 'auditLogs',
    operation: 'list',
    expected: 'PERMISSION_DENIED'
  }
];
