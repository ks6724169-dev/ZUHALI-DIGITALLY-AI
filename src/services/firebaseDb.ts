import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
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
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

// Validate connection to Firestore on boot as required by firebase-integration-rpc
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'item_' + Date.now();
}

export async function syncProjectsToFirestore(projects: any[]): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid || !currentUser.emailVerified) return;

  const userId = sanitizeId(currentUser.uid);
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
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteProjectFromFirestore(rawProjectId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid || !currentUser.emailVerified) return;

  const userId = sanitizeId(currentUser.uid);
  const projectId = sanitizeId(rawProjectId);
  const path = `users/${userId}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchProjectsFromFirestore(): Promise<any[] | null> {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid || !currentUser.emailVerified) return null;

  const userId = sanitizeId(currentUser.uid);
  const path = `users/${userId}/projects`;
  try {
    const q = query(
      collection(db, 'users', userId, 'projects'),
      where('ownerId', '==', userId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncConversationToFirestore(conv: any): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid || !currentUser.emailVerified || !conv?.id) return;

  const userId = sanitizeId(currentUser.uid);
  const conversationId = sanitizeId(String(conv.id));
  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      id: conversationId,
      ownerId: userId,
      title: String(conv.title || 'New chat').slice(0, 300),
      isPinned: Boolean(conv.isPinned),
      isArchived: Boolean(conv.isArchived),
      projectId: String(conv.activeProject?.id || '').slice(0, 128),
      projectName: String(conv.activeProject?.name || '').slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
