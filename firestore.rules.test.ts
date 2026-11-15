// Firestore Security Rules Test Suite verifying all Dirty Dozen payloads return PERMISSION_DENIED
export interface DirtyDozenTestCase {
  id: number;
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TEST_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create project',
    auth: null,
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email create project',
    auth: { uid: 'user_1', email_verified: false },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user path write',
    auth: { uid: 'user_2', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'OwnerId payload spoofing',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_2', name: 'Test', folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid document ID characters',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj$invalid!',
    operation: 'create',
    payload: { id: 'proj$invalid!', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized name string (>200 chars)',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'A'.repeat(250), folderName: 'test', description: '', filesCount: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Type confusion on filesCount',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 'zero' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Forged client timestamp on create',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'create',
    payload: { id: 'proj_1', ownerId: 'user_1', name: 'Test', folderName: 'test', description: '', filesCount: 0, createdAt: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt mutation on update',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'update',
    payload: { createdAt: '2099-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable ownerId mutation on update',
    auth: { uid: 'user_1', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'update',
    payload: { ownerId: 'user_2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-user read/list scraping',
    auth: { uid: 'user_2', email_verified: true },
    path: '/users/user_1/projects/proj_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
