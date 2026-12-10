import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInAnonymously,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

/**
 * CRITICAL: Pass `firebaseConfig.firestoreDatabaseId` to target the provisioned named Firestore database.
 * Uses `experimentalAutoDetectLongPolling: true` so 4G/5G carrier NATs and restrictive mobile proxies stay connected.
 */
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);

// Keep signed-in sessions permanently across reloads, phone locks, and 4G/5G drops
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback gracefully in restricted private-mode storage environments
  });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const ANON_AUTH_UNAVAILABLE_KEY = 'couplecam_anon_auth_unavail_v1';
const ANON_AUTH_TIMEOUT_MS = 1800;

let authInitPromise: Promise<void> | null = null;
let anonAuthUnavailable = (() => {
  try {
    return typeof window !== 'undefined' && window.sessionStorage?.getItem(ANON_AUTH_UNAVAILABLE_KEY) === '1';
  } catch {
    return false;
  }
})();

/**
 * Ensures an anonymous Firebase Auth session is initiated non-blockingly when available.
 * Bounded by a 1.8s timeout so room creation, joining, and page-refresh auto-reconnect never stall.
 */
export function ensureAnonymousAuth(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (auth.currentUser || anonAuthUnavailable) return Promise.resolve();
  if (!authInitPromise) {
    const signInAttempt = signInAnonymously(auth)
      .then(() => undefined)
      .catch((err: unknown) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code === 'auth/admin-restricted-operation' ||
          code === 'auth/operation-not-allowed'
        ) {
          anonAuthUnavailable = true;
          try {
            window.sessionStorage?.setItem(ANON_AUTH_UNAVAILABLE_KEY, '1');
          } catch {
            // Ignore restricted storage
          }
        }
      })
      .finally(() => {
        authInitPromise = null;
      });

    const timeoutGuard = new Promise<void>((resolve) => {
      window.setTimeout(resolve, ANON_AUTH_TIMEOUT_MS);
    });

    authInitPromise = Promise.race([signInAttempt, timeoutGuard]);
  }
  return authInitPromise;
}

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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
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
}

/**
 * Structured Firestore error logger & wrapper required for diagnostics.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Converts low-level Firebase/Firestore exceptions into clear, friendly UI messages
 * without crashing the app or blocking Solo AI mode.
 */
export function formatUserFriendlyFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('quota exceeded')) {
    return 'Quota Firestore atteint pour aujourd’hui. Le mode 🤖 Jouer avec IA reste 100 % disponible.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Accès Firestore refusé par les règles de sécurité. Vérifie la connexion ou utilise le mode 🤖 Jouer avec IA.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Connexion réseau instable ou hors ligne. Vérifie ta connexion Internet et réessaie.';
  }
  return 'Impossible de joindre le salon Cloud Firestore pour le moment. Réessaie ou joue avec l’IA.';
}

/**
 * Startup connectivity validation to catch misconfigured / offline Firestore early.
 */
async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  await ensureAnonymousAuth();
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
