import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => {
  const DELETE_SENTINEL = { __deleteField: true };
  const SERVER_TS = { __serverTimestamp: true };
  const collections: Record<string, Map<string, Record<string, unknown>>> = {
    users: new Map(),
    privateUsers: new Map(),
  };

  let authCallback: ((user: unknown) => Promise<void> | void) | null = null;
  let forceGetDocError = false;

  const reset = () => {
    collections.users.clear();
    collections.privateUsers.clear();
    authCallback = null;
    forceGetDocError = false;
  };

  return {
    DELETE_SENTINEL,
    SERVER_TS,
    collections,
    reset,
    setAuthCallback: (cb: ((user: unknown) => Promise<void> | void) | null) => {
      authCallback = cb;
    },
    getAuthCallback: () => authCallback,
    setForceGetDocError: (val: boolean) => {
      forceGetDocError = val;
    },
    getForceGetDocError: () => forceGetDocError,
  };
});

vi.mock('../../lib/firebase', () => ({
  auth: { _mockAuth: true },
  db: { _mockDb: true },
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    state.setAuthCallback(cb);
    return vi.fn();
  }),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(async () => undefined),
}));

vi.mock('../../lib/profile', async () => {
  const actual = await vi.importActual<typeof import('../../lib/profile')>('../../lib/profile');
  return {
    ...actual,
    hydrateUserProfileRelations: vi.fn(async (data: Record<string, unknown>, uid: string) =>
      actual.normalizeUserProfile(data, uid)
    ),
  };
});

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('firebase/firestore');

  return {
    ...actual,
    collection: vi.fn((_db: unknown, name: string) => ({ __collection: name })),
    doc: vi.fn((_db: unknown, col: string, id: string) => ({ __collection: col, id })),
    serverTimestamp: vi.fn(() => state.SERVER_TS),
    deleteField: vi.fn(() => state.DELETE_SENTINEL),
    getDocs: vi.fn(async () => ({
      docs: [],
      forEach: () => undefined,
    })),
    getDoc: vi.fn(async (ref: { __collection: string; id: string }) => {
      if (state.getForceGetDocError()) {
        throw new Error('Firestore unavailable');
      }
      const docData = state.collections[ref.__collection]?.get(ref.id);
      return {
        id: ref.id,
        exists: () => docData !== undefined,
        data: () => (docData ? { ...docData } : undefined),
      };
    }),
    setDoc: vi.fn(async (ref: { __collection: string; id: string }, data: Record<string, unknown>) => {
      state.collections[ref.__collection].set(ref.id, { ...data });
    }),
    updateDoc: vi.fn(async (ref: { __collection: string; id: string }, updates: Record<string, unknown>) => {
      const map = state.collections[ref.__collection];
      const current = { ...(map.get(ref.id) || {}) };
      for (const [k, v] of Object.entries(updates)) {
        if (v === state.DELETE_SENTINEL) {
          delete current[k];
        } else {
          current[k] = v;
        }
      }
      map.set(ref.id, current);
    }),
    writeBatch: vi.fn(() => {
      const ops: Array<() => void> = [];
      return {
        set: (ref: { __collection: string; id: string }, data: Record<string, unknown>) => {
          ops.push(() => {
            state.collections[ref.__collection].set(ref.id, { ...data });
          });
        },
        commit: async () => {
          ops.forEach((op) => op());
        },
      };
    }),
  };
});

import { AuthProvider, useAuth } from '../AuthContext';

const AuthInspector: React.FC = () => {
  const { user, profile, privateProfile, initStatus, initError, retryInitialization, refreshProfile } =
    useAuth();
  return (
    <div>
      <div data-testid="status">{initStatus}</div>
      <div data-testid="uid">{user?.uid || 'none'}</div>
      <div data-testid="handle">{profile?.handle ?? 'null'}</div>
      <div data-testid="count">{profile?.handleChangeCount ?? 'none'}</div>
      <div data-testid="priv-name">{privateProfile?.displayName ?? 'none'}</div>
      <div data-testid="priv-email">{privateProfile?.email ?? 'none'}</div>
      <div data-testid="error">{initError ?? 'none'}</div>
      <button type="button" onClick={() => void retryInitialization()}>
        retry
      </button>
      <button type="button" onClick={() => void refreshProfile()}>
        refresh
      </button>
    </div>
  );
};

describe('AuthContext — provisionamento A/B/C/D, idempotência e estados (SPEC-0007 R-03, R-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.reset();
  });

  it('Cenário A: ambos existem — preserva edição administrativa de displayName sem sobrescrever', async () => {
    state.collections.users.set('u-a', {
      uid: 'u-a',
      handle: 'explorador_a',
      handleChangeCount: 1,
      shortId: 'sida',
      primaryGroupId: 'membro',
      secondaryGroupIds: [],
      isStaff: false,
      effectivePermissions: {},
      visibility: 'public',
      isBanned: false,
    });
    state.collections.privateUsers.set('u-a', {
      uid: 'u-a',
      displayName: 'Nome Editado Pelo Admin',
      email: 'a@example.com',
    });

    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'u-a',
      displayName: 'Nome Original Google',
      email: 'a@example.com',
      emailVerified: true,
      photoURL: null,
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('handle')).toHaveTextContent('explorador_a');
    expect(screen.getByTestId('priv-name')).toHaveTextContent('Nome Editado Pelo Admin');
    expect(state.collections.privateUsers.get('u-a')?.displayName).toBe('Nome Editado Pelo Admin');
  });

  it('Cenário B: ambos ausentes — cria users sem PII e privateUsers com mesmo UID e transita para needsHandle', async () => {
    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'u-b',
      displayName: 'Novo Usuario',
      email: 'novo@example.com',
      emailVerified: true,
      photoURL: 'https://example.com/p.png',
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('needsHandle');
    });

    const pub = state.collections.users.get('u-b');
    const priv = state.collections.privateUsers.get('u-b');
    expect(pub).toBeDefined();
    expect('displayName' in pub!).toBe(false);
    expect('email' in pub!).toBe(false);
    expect(pub?.handle).toBeNull();
    expect(pub?.handleChangeCount).toBe(0);
    expect(pub?.photoURL).toBe('https://example.com/p.png');
    expect(priv?.uid).toBe('u-b');
    expect(priv?.displayName).toBe('Novo Usuario');
    expect(priv?.email).toBe('novo@example.com');

    // Idempotência: refresh não sobrescreve nem duplica
    fireEvent.click(screen.getByText('refresh'));
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('needsHandle');
    });
    expect(state.collections.privateUsers.get('u-b')?.displayName).toBe('Novo Usuario');
  });

  it('Cenário C: apenas users existe com PII legado — copia para privateUsers antes de limpar users e converte hasRedefinedHandle', async () => {
    state.collections.users.set('u-c', {
      uid: 'u-c',
      displayName: 'Legado Silva',
      email: 'legado@example.com',
      handle: 'legado_c',
      hasRedefinedHandle: true,
      shortId: 'sidc',
      primaryGroupId: 'membro',
      secondaryGroupIds: [],
      isStaff: false,
      effectivePermissions: {},
      visibility: 'public',
      isBanned: false,
    });

    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'u-c',
      displayName: 'Outro Nome Google',
      email: 'legado@example.com',
      emailVerified: true,
      photoURL: null,
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });

    expect(state.collections.privateUsers.get('u-c')?.displayName).toBe('Legado Silva');
    expect(state.collections.privateUsers.get('u-c')?.email).toBe('legado@example.com');

    const pub = state.collections.users.get('u-c');
    expect('displayName' in pub!).toBe(false);
    expect('email' in pub!).toBe(false);
    expect('hasRedefinedHandle' in pub!).toBe(false);
    expect(pub?.handleChangeCount).toBe(1);
    expect(screen.getByTestId('count')).toHaveTextContent('1');
  });

  it('Cenário D: apenas privateUsers existe — preserva dados privados e reconstrói users sem inventar handle', async () => {
    state.collections.privateUsers.set('u-d', {
      uid: 'u-d',
      displayName: 'Privado Existente',
      email: 'd@example.com',
    });

    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'u-d',
      displayName: 'Nome Google',
      email: 'd@example.com',
      emailVerified: true,
      photoURL: null,
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('needsHandle');
    });

    expect(state.collections.privateUsers.get('u-d')?.displayName).toBe('Privado Existente');
    expect(state.collections.users.get('u-d')?.handle).toBeNull();
    expect('displayName' in state.collections.users.get('u-d')!).toBe(false);
  });

  it('usuário banido sem handle transita para ready sem ficar preso em needsHandle', async () => {
    state.collections.users.set('u-ban', {
      uid: 'u-ban',
      handle: null,
      handleChangeCount: 0,
      shortId: 'sidban',
      primaryGroupId: 'visitante',
      secondaryGroupIds: [],
      isStaff: false,
      effectivePermissions: {},
      visibility: 'public',
      isBanned: true,
    });
    state.collections.privateUsers.set('u-ban', {
      uid: 'u-ban',
      displayName: 'Banido',
      email: 'ban@example.com',
    });

    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'u-ban',
      displayName: 'Banido',
      email: 'ban@example.com',
      emailVerified: true,
      photoURL: null,
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });
  });

  it('em falha do Firestore (inclusive para conta proprietária), não fabrica perfil sintético e permite recuperação via retry', async () => {
    state.setForceGetDocError(true);

    render(
      <AuthProvider>
        <AuthInspector />
      </AuthProvider>
    );

    await state.getAuthCallback()?.({
      uid: 'owner-uid',
      displayName: 'Maicon',
      email: 'maiconhansen3@gmail.com',
      emailVerified: true,
      photoURL: null,
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('error');
    });
    expect(screen.getByTestId('uid')).toHaveTextContent('owner-uid');
    expect(screen.getByTestId('handle')).toHaveTextContent('null');
    expect(screen.getByTestId('error')).not.toHaveTextContent('none');

    // Recuperação via retryInitialization
    state.setForceGetDocError(false);
    state.collections.users.set('owner-uid', {
      uid: 'owner-uid',
      handle: 'maicon_owner',
      handleChangeCount: 0,
      shortId: 'own001',
      primaryGroupId: 'admin',
      secondaryGroupIds: [],
      isStaff: true,
      effectivePermissions: {
        accessPanel: true,
        manageUsers: true,
        manageGroups: true,
        manageBadges: true,
        manageForum: true,
        manageContent: true,
        manageCatalogs: true,
      },
      visibility: 'public',
      isBanned: false,
    });
    state.collections.privateUsers.set('owner-uid', {
      uid: 'owner-uid',
      displayName: 'Maicon',
      email: 'maiconhansen3@gmail.com',
    });

    fireEvent.click(screen.getByText('retry'));

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('handle')).toHaveTextContent('maicon_owner');
  });
});
