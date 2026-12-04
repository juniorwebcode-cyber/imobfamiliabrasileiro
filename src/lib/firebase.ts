import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;

export async function testConnection(): Promise<boolean> {
  if (connectionChecked) {
    return true;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionChecked = true;
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function trySignInFirebaseEmail(email: string, password: string): Promise<User | null> {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch {
    // Email/Password provider may not be enabled in Firebase Console; server session remains active
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function submitLeadToFirestore(payload: {
  id: string;
  name: string;
  phone: string;
  email: string;
  interest: string;
  message: string;
  propertyId: string;
  origin: 'public_form' | 'whatsapp_intent';
}): Promise<boolean> {
  const path = `leads/${payload.id}`;
  try {
    await setDoc(doc(db, 'leads', payload.id), {
      id: payload.id,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      interest: payload.interest,
      message: payload.message,
      propertyId: payload.propertyId,
      lgpdConsent: true,
      status: 'new',
      origin: payload.origin,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    // If client is offline or rules reject, log cleanly without blocking /api/leads fallback
    console.warn('Firestore lead mirror skipped:', error instanceof Error ? error.message : String(error));
    return false;
  }
}

export async function fetchPublicFirestoreCollection<T>(
  collectionName: 'properties' | 'services' | 'galleries' | 'testimonials' | 'instagramMedia'
): Promise<T[] | null> {
  try {
    const colRef = collection(db, collectionName);
    const q =
      collectionName === 'instagramMedia'
        ? query(colRef, where('visible', '==', true))
        : collectionName === 'properties' || collectionName === 'services'
          ? query(colRef, where('approved', '==', true), where('published', '==', true))
          : collectionName === 'testimonials'
            ? query(colRef, where('authorized', '==', true), where('published', '==', true))
            : query(colRef, where('published', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch {
    return null;
  }
}

export async function saveSettingsToFirestore(settings: Record<string, unknown>): Promise<void> {
  if (!auth.currentUser) {
    return;
  }
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export { firebaseConfig };
