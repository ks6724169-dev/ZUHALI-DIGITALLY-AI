import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/gmail.compose',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => {
  provider.addScope(scope);
});
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google access token was not returned. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const getCurrentWorkspaceUser = (): User | null => auth.currentUser;

export const clearWorkspaceAccessToken = () => {
  cachedAccessToken = null;
};

export const signOutGoogleWorkspace = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};

function createWorkspaceError(message: string, code: string) {
  const err = new Error(message) as Error & { code?: string };
  err.code = code;
  return err;
}

function cleanResponseForWorkspace(rawText: string): string {
  return String(rawText || '')
    .replace(/:::artifact\{[^}]*\}[\r\n]+[\s\S]*?(?::::|$)/g, '')
    .trim();
}

export async function createGoogleDocFromResponse({
  title,
  text,
}: {
  title: string;
  text: string;
}): Promise<{ documentId: string; title: string; url: string }> {
  const accessToken = getWorkspaceAccessToken();
  if (!accessToken) {
    throw createWorkspaceError('Google sign-in required.', 'AUTH_REQUIRED');
  }

  const docTitle = (title || 'Zuhali AI Response').trim().slice(0, 120);
  const bodyText = cleanResponseForWorkspace(text) || text.trim();

  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: docTitle }),
  });

  if (createRes.status === 401 || createRes.status === 403) {
    cachedAccessToken = null;
    throw createWorkspaceError('Google Docs permission expired. Please sign in again.', 'AUTH_REQUIRED');
  }

  if (!createRes.ok) {
    const errPayload = await createRes.json().catch(() => ({}));
    throw new Error(errPayload?.error?.message || `Google Docs API error (${createRes.status})`);
  }

  const createdDoc = await createRes.json();
  const documentId = createdDoc.documentId;

  if (bodyText) {
    const updateRes = await fetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: `${bodyText}\n`,
              },
            },
          ],
        }),
      }
    );

    if (!updateRes.ok) {
      const errPayload = await updateRes.json().catch(() => ({}));
      throw new Error(errPayload?.error?.message || `Failed to write content to Google Doc (${updateRes.status})`);
    }
  }

  return {
    documentId,
    title: docTitle,
    url: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64Url(str: string): string {
  return utf8ToBase64(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function createGmailDraftFromResponse({
  title,
  text,
}: {
  title: string;
  text: string;
}): Promise<{ draftId: string; messageId?: string; url: string }> {
  const accessToken = getWorkspaceAccessToken();
  if (!accessToken) {
    throw createWorkspaceError('Google sign-in required.', 'AUTH_REQUIRED');
  }

  const subject = (title || 'Zuhali AI Response').trim().slice(0, 150);
  const bodyText = cleanResponseForWorkspace(text) || text.trim();
  const encodedSubject = `=?UTF-8?B?${utf8ToBase64(subject)}?=`;

  const rawEmail = [
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    bodyText,
  ].join('\r\n');

  const draftRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        raw: toBase64Url(rawEmail),
      },
    }),
  });

  if (draftRes.status === 401 || draftRes.status === 403) {
    cachedAccessToken = null;
    throw createWorkspaceError('Gmail permission expired. Please sign in again.', 'AUTH_REQUIRED');
  }

  if (!draftRes.ok) {
    const errPayload = await draftRes.json().catch(() => ({}));
    throw new Error(errPayload?.error?.message || `Gmail API error (${draftRes.status})`);
  }

  const draft = await draftRes.json();
  return {
    draftId: draft.id,
    messageId: draft.message?.id,
    url: 'https://mail.google.com/mail/u/0/#drafts',
  };
}
