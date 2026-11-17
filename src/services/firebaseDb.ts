import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { encryptData, decryptData } from '../utils/cryptoArmor';
import firebaseConfig from '../../firebase-applet-config.json';

const resolvedConfig = {
  projectId: (import.meta as any).env?.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  appId: (import.meta as any).env?.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
  apiKey: (import.meta as any).env?.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: (import.meta as any).env?.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  firestoreDatabaseId: (import.meta as any).env?.VITE_FIREBASE_DATABASE_ID || firebaseConfig.firestoreDatabaseId,
  storageBucket: (import.meta as any).env?.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId: (import.meta as any).env?.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
};

const app = getApps().length > 0 ? getApp() : initializeApp(resolvedConfig);
export const db = getFirestore(app, resolvedConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Ensure Firebase Auth session is active
onAuthStateChanged(auth, (user) => {
  if (!user) {
    signInAnonymously(auth).catch(() => {});
  }
});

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
    },
    operationType,
    path,
  };
  console.warn('Firestore Warning: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Quick connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    // Graceful offline detection
  }
}
testConnection();

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'item_' + Date.now();
}

function resolveUserId(customUserId?: string): string {
  return sanitizeId(customUserId || auth.currentUser?.uid || 'guest');
}

/**
 * Sync Library Projects to Google Cloud Firestore
 */
export async function syncProjectsToFirestore(projects: any[], userKey?: string): Promise<void> {
  const userId = resolveUserId(userKey);
  for (const proj of projects) {
    if (!proj?.id || !proj?.name) continue;
    const projectId = sanitizeId(String(proj.id));
    const path = `users/${userId}/projects/${projectId}`;
    try {
      await setDoc(doc(db, 'users', userId, 'projects', projectId), {
        id: projectId,
        ownerId: userId,
        name: String(proj.name).slice(0, 200),
        folderName: String(
          proj.folderName || String(proj.name).toLowerCase().replace(/[^a-z0-9-_]/g, '-') || projectId
        ).slice(0, 200),
        description: String(proj.description || '').slice(0, 2000),
        filesCount: Math.max(0, Math.min(100000, Number(proj.filesCount) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      // Non-blocking sync error
    }
  }
}

/**
 * Delete Project from Google Cloud Firestore
 */
export async function deleteProjectFromFirestore(rawProjectId: string, userKey?: string): Promise<void> {
  const userId = resolveUserId(userKey);
  const projectId = sanitizeId(rawProjectId);
  const path = `users/${userId}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'projects', projectId));
  } catch (error) {}
}

/**
 * Fetch Projects from Google Cloud Firestore
 */
export async function fetchProjectsFromFirestore(userKey?: string): Promise<any[] | null> {
  const userId = resolveUserId(userKey);
  const path = `users/${userId}/projects`;
  try {
    const q = query(
      collection(db, 'users', userId, 'projects'),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    return null;
  }
}

/**
 * Sync Conversation to Google Cloud Firestore
 */
export async function syncConversationToFirestore(conv: any, userKey?: string): Promise<void> {
  if (!conv?.id) return;

  const userId = resolveUserId(userKey);
  const conversationId = sanitizeId(String(conv.id));
  const rawTitle = String(conv.title || 'New chat').slice(0, 300);
  const securedTitle = await encryptData(rawTitle, userId);

  try {
    await setDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      id: conversationId,
      ownerId: userId,
      title: securedTitle,
      isPinned: Boolean(conv.isPinned),
      isArchived: Boolean(conv.isArchived),
      projectId: String(conv.activeProject?.id || '').slice(0, 128),
      projectName: String(conv.activeProject?.name || '').slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {}
}

/**
 * Fetch Conversations from Google Cloud Firestore
 */
export async function fetchConversationsFromFirestore(userKey?: string): Promise<any[] | null> {
  const userId = resolveUserId(userKey);
  try {
    const q = query(
      collection(db, 'users', userId, 'conversations'),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    const results: any[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      if (data.title && typeof data.title === 'string' && data.title.startsWith('enc:v1:')) {
        data.title = await decryptData(data.title, userId);
      }
      results.push(data);
    }
    return results;
  } catch (error) {
    return null;
  }
}

/**
 * Sync Chat Messages to Google Cloud Firestore Subcollection
 */
export async function syncMessagesToFirestore(convId: string, messages: any[], userKey?: string): Promise<void> {
  if (!convId || !Array.isArray(messages)) return;

  const userId = resolveUserId(userKey);
  const conversationId = sanitizeId(String(convId));

  for (const msg of messages.slice(-20)) {
    if (!msg?.id) continue;
    const rawText = String(msg.text || '').slice(0, 50000);
    if (!rawText.trim()) continue; // Never sync empty placeholder or unfinished messages to Firestore!
    const msgId = sanitizeId(String(msg.id));
    const securedText = await encryptData(rawText, userId);

    try {
      await setDoc(doc(db, 'users', userId, 'conversations', conversationId, 'messages', msgId), {
        id: msgId,
        conversationId,
        ownerId: userId,
        sender: String(msg.sender || (msg.assistant ? 'assistant' : 'user')).slice(0, 32),
        text: securedText,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (e) {}
  }
}

/**
 * Delete Conversation and its messages from Google Cloud Firestore
 */
export async function deleteConversationFromFirestore(convId: string, userKey?: string): Promise<void> {
  if (!convId) return;
  const userId = resolveUserId(userKey);
  const conversationId = sanitizeId(String(convId));

  try {
    // Delete messages in subcollection first
    const msgCollection = collection(db, 'users', userId, 'conversations', conversationId, 'messages');
    const msgSnap = await getDocs(msgCollection);
    const batchDeletes = msgSnap.docs.map((docSnap) => deleteDoc(docSnap.ref));
    await Promise.all(batchDeletes);

    // Delete conversation parent document
    await deleteDoc(doc(db, 'users', userId, 'conversations', conversationId));
  } catch (error) {
    console.warn('[Firestore] Delete conversation error:', error);
  }
}

/**
 * Sync User Profile to Google Cloud Firestore Client Vault
 */
export async function syncUserProfileToFirestore(profile: any, userKey?: string): Promise<void> {
  if (!profile) return;
  const userId = resolveUserId(userKey || profile.id || profile.email);
  try {
    const rawData = JSON.stringify({
      id: profile.id || userId,
      email: profile.email,
      name: profile.name,
      avatar: profile.avatar || '',
      updatedAt: new Date().toISOString()
    });
    const securedData = await encryptData(rawData, userId);
    await setDoc(doc(db, 'users', userId, 'profile', 'info'), {
      id: userId,
      ownerId: userId,
      payload: securedData,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (error) {
    // Non-blocking sync error
  }
}
