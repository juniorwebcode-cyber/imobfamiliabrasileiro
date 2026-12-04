# Security Specification — Vem Com Brasileiro (`@vemcombrasileiro`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any unmatched Firestore path must return `PERMISSION_DENIED`.
2. **PII Isolation**: Visitor `leads` (name, phone, email, message), `auditLogs`, `instagramSyncLogs`, `socialAccounts`, `admins`, and `aiDrafts` are strictly unreadable by visitors or unverified accounts.
3. **LGPD Consent Enforcement**: Public `leads` creation is rejected unless `lgpdConsent == true`, `status == 'new'`, `createdAt == request.time`, and all string fields respect exact `maxLength` bounds.
4. **Publication Gate**: Visitors can only read `properties`, `services`, `testimonials`, `galleries`, and `instagramMedia` that are explicitly marked `published == true` (and `approved == true` where applicable, or `visible == true` for Instagram media, and `authorized == true` for testimonials).
5. **Email Spoofing Guard**: Bootstrapped admin check requires BOTH `request.auth.token.email == 'juniorwebcode@gmail.com'` AND `request.auth.token.email_verified == true`.
6. **Temporal Integrity**: `createdAt` is immutable on update (`incoming().createdAt == existing().createdAt`) and must equal `request.time` on creation; `updatedAt` must equal `request.time` on mutations.
7. **ID Poisoning Guard**: Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Lead Create**: Sending `{ name: "Ana", phone: "11999998888", interest: "Casa", lgpdConsent: true, status: "new", createdAt: serverTimestamp(), isAdmin: true }` -> MUST FAIL (`hasOnly` check).
2. **Unconsented Lead Submission (LGPD Bypass)**: Sending a lead with `lgpdConsent: false` -> MUST FAIL.
3. **Lead Status Spoofing on Create**: Sending a lead with `status: "qualified"` instead of `"new"` -> MUST FAIL.
4. **Public Read of Visitor Leads (PII Leak)**: Unauthenticated or non-admin user executing `getDoc` or `getDocs` on `/leads` -> MUST FAIL.
5. **Unverified Admin Email Spoof**: User with `email: "juniorwebcode@gmail.com"` and `email_verified: false` attempting admin write -> MUST FAIL.
6. **Draft / Unpublished Property Scraping**: Visitor querying `/properties` without `where('published', '==', true)` or reading an unpublished doc -> MUST FAIL.
7. **Unauthorized Testimonial Without Consent**: Visitor reading `/testimonials/{id}` where `authorized == false` -> MUST FAIL.
8. **ID Poisoning (1KB junk doc ID)**: Attempting `setDoc(doc(db, 'leads', 'x'.repeat(500)), ...)` -> MUST FAIL (`isValidId`).
9. **Timestamp Backdating on Lead Create**: Sending `createdAt: new Date(2020, 0, 1)` instead of `request.time` -> MUST FAIL.
10. **Non-Admin Mutation of Site Settings**: Non-admin user attempting to overwrite `/settings/site` -> MUST FAIL.
11. **Instagram Media Forgery by Visitor**: Non-admin attempting to insert fake post into `/instagramMedia` -> MUST FAIL.
12. **Reading Admin Audit Logs or Sync Logs**: Non-admin executing `list` or `get` on `/auditLogs` or `/instagramSyncLogs` -> MUST FAIL.
