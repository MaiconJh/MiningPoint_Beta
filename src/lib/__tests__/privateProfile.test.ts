import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = vi.hoisted(() => {
  const DELETE_SENTINEL = { __deleteField: true };
  const SERVER_TS = { __serverTimestamp: true };

  const collections: Record<string, Map<string, Record<string, unknown>>> = {
    users: new Map(),
    privateUsers: new Map(),
    userHandles: new Map(),
  };

  let failVerifyPrivateUid: string | null = null;

  const reset = () => {
    collections.users.clear();
    collections.privateUsers.clear();
    collections.userHandles.clear();
    failVerifyPrivateUid = null;
  };

  const setFailVerify = (uid: string | null) => {
    failVerifyPrivateUid = uid;
  };

  return {
    DELETE_SENTINEL,
    SERVER_TS,
    collections,
    reset,
    setFailVerify,
    getFailVerify: () => failVerifyPrivateUid,
  };
});

vi.mock('../firebase', () => ({
  db: { _mockDb: true },
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('firebase/firestore');
  return {
    ...actual,
    collection: vi.fn((_db: unknown, name: string) => ({ __collection: name })),
    doc: vi.fn((_db: unknown, colName: string, id: string) => ({
      __collection: colName,
      id,
      path: `${colName}/${id}`,
    })),
    serverTimestamp: vi.fn(() => store.SERVER_TS),
    deleteField: vi.fn(() => store.DELETE_SENTINEL),
    getDocs: vi.fn(async (colRef: { __collection: string }) => {
      const map = store.collections[colRef.__collection] || new Map();
      const docs = Array.from(map.entries()).map(([id, data]) => ({
        id,
        ref: { __collection: colRef.__collection, id },
        data: () => ({ ...data }),
      }));
      return { docs };
    }),
    getDoc: vi.fn(async (docRef: { __collection: string; id: string }) => {
      if (
        docRef.__collection === 'privateUsers' &&
        store.getFailVerify() === docRef.id
      ) {
        return {
          exists: () => false,
          id: docRef.id,
          data: () => undefined,
        };
      }
      const map = store.collections[docRef.__collection];
      const existing = map?.get(docRef.id);
      return {
        exists: () => existing !== undefined,
        id: docRef.id,
        data: () => (existing ? { ...existing } : undefined),
      };
    }),
    setDoc: vi.fn(async (docRef: { __collection: string; id: string }, data: Record<string, unknown>) => {
      const map = store.collections[docRef.__collection];
      map.set(docRef.id, { ...data });
    }),
    updateDoc: vi.fn(async (docRef: { __collection: string; id: string }, updates: Record<string, unknown>) => {
      const map = store.collections[docRef.__collection];
      const current = { ...(map.get(docRef.id) || {}) };
      for (const [k, v] of Object.entries(updates)) {
        if (v === store.DELETE_SENTINEL) {
          delete current[k];
        } else {
          current[k] = v;
        }
      }
      map.set(docRef.id, current);
    }),
    deleteDoc: vi.fn(async (docRef: { __collection: string; id: string }) => {
      store.collections[docRef.__collection]?.delete(docRef.id);
    }),
  };
});

import { migrateUsersPrivacyData } from '../privateProfile';

describe('migrateUsersPrivacyData (SPEC-0007 R-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.reset();
  });

  it('migra dados legados para privateUsers, valida integridade antes de limpar users, converte hasRedefinedHandle e faz backfill de userHandles', async () => {
    store.collections.users.set('u1', {
      uid: 'u1',
      displayName: 'Maria Mineradora',
      email: 'maria@example.com',
      handle: 'maria_mp',
      hasRedefinedHandle: true,
      primaryGroupId: 'membro',
    });

    const onProgress = vi.fn();
    const report = await migrateUsersPrivacyData(onProgress);

    expect(report.totalPublicUsers).toBe(1);
    expect(report.migratedCount).toBe(1);
    expect(report.handleBackfilledCount).toBe(1);
    expect(report.handleChangeCountConverted).toBe(1);
    expect(report.errorsCount).toBe(0);
    expect(report.conflictsCount).toBe(0);

    // privateUsers/{uid} recebeu os dados pessoais
    const priv = store.collections.privateUsers.get('u1');
    expect(priv).toBeDefined();
    expect(priv?.uid).toBe('u1');
    expect(priv?.displayName).toBe('Maria Mineradora');
    expect(priv?.email).toBe('maria@example.com');

    // users/{uid} perdeu displayName, email e hasRedefinedHandle e ganhou handleChangeCount: 1
    const pub = store.collections.users.get('u1');
    expect(pub).toBeDefined();
    expect('displayName' in pub!).toBe(false);
    expect('email' in pub!).toBe(false);
    expect('hasRedefinedHandle' in pub!).toBe(false);
    expect(pub?.handleChangeCount).toBe(1);
    expect(pub?.handle).toBe('maria_mp');

    // userHandles/{handle} reservado para u1
    expect(store.collections.userHandles.get('maria_mp')?.uid).toBe('u1');
    expect(onProgress).toHaveBeenCalledWith(1, 1);
  });

  it('converte hasRedefinedHandle: false ou ausente para handleChangeCount: 0 e mantém idempotência na 2ª execução', async () => {
    store.collections.users.set('u2', {
      uid: 'u2',
      displayName: 'Carlos Rocha',
      email: 'carlos@example.com',
      handle: 'carlos_rocha',
      hasRedefinedHandle: false,
    });

    const first = await migrateUsersPrivacyData();
    expect(first.migratedCount).toBe(1);
    expect(store.collections.users.get('u2')?.handleChangeCount).toBe(0);
    expect('hasRedefinedHandle' in store.collections.users.get('u2')!).toBe(false);

    // 2ª execução deve ser idempotente (nenhuma nova migração ou erro)
    const second = await migrateUsersPrivacyData();
    expect(second.migratedCount).toBe(0);
    expect(second.alreadyCleanCount).toBe(1);
    expect(second.handleBackfilledCount).toBe(0);
    expect(second.errorsCount).toBe(0);
  });

  it('preserva campos legados em users se a verificação pós-gravação em privateUsers falhar', async () => {
    store.collections.users.set('u-fail', {
      uid: 'u-fail',
      displayName: 'Falha Integridade',
      email: 'falha@example.com',
      handle: null,
    });
    store.setFailVerify('u-fail');

    const report = await migrateUsersPrivacyData();

    expect(report.errorsCount).toBe(1);
    expect(report.issues.some((i) => i.uid === 'u-fail' && i.category === 'integrity_failed')).toBe(
      true
    );
    // Campos legados NÃO podem ser apagados sem confirmação de integridade
    const pub = store.collections.users.get('u-fail');
    expect(pub?.displayName).toBe('Falha Integridade');
    expect(pub?.email).toBe('falha@example.com');
  });

  it('trata explicitamente as 6 situações de inconsistência e colisão de handle sem sobrescrita automática', async () => {
    // Caso 2: ambos existem e coincidem -> valida e limpa legado
    store.collections.users.set('u-match', {
      uid: 'u-match',
      displayName: 'Ana Igual',
      email: 'ana@example.com',
      handle: 'ana_igual',
    });
    store.collections.privateUsers.set('u-match', {
      uid: 'u-match',
      displayName: 'Ana Igual',
      email: 'ana@example.com',
    });

    // Caso 3: ambos existem com divergência -> registra conflito sem sobrescrever privateUsers
    store.collections.users.set('u-conflict', {
      uid: 'u-conflict',
      displayName: 'Nome Antigo',
      email: 'antigo@example.com',
      handle: 'conflito_mp',
    });
    store.collections.privateUsers.set('u-conflict', {
      uid: 'u-conflict',
      displayName: 'Nome Editado Pelo Admin',
      email: 'antigo@example.com',
    });

    // Caso 4: público sem dados pessoais e privado ausente -> pendência missing_personal_data
    store.collections.users.set('u-missing', {
      uid: 'u-missing',
      handle: null,
      handleChangeCount: 0,
    });

    // Caso 5: privado incompleto (sem email) -> preserva e registra incomplete_private
    store.collections.users.set('u-incomplete', {
      uid: 'u-incomplete',
      handle: 'incompleto_mp',
      handleChangeCount: 0,
    });
    store.collections.privateUsers.set('u-incomplete', {
      uid: 'u-incomplete',
      displayName: 'Sem Email',
      email: '',
    });

    // Caso 6: órfão em privateUsers (sem users/{uid}) -> não cria users/{uid}, registra orphan_private
    store.collections.privateUsers.set('u-orphan', {
      uid: 'u-orphan',
      displayName: 'Orfao',
      email: 'orfao@example.com',
    });

    // Colisão de handle no backfill de userHandles
    store.collections.userHandles.set('handle_ocupado', { uid: 'outro-dono' });
    store.collections.users.set('u-collision', {
      uid: 'u-collision',
      handle: 'handle_ocupado',
      handleChangeCount: 0,
    });
    store.collections.privateUsers.set('u-collision', {
      uid: 'u-collision',
      displayName: 'Colisao',
      email: 'colisao@example.com',
    });

    const report = await migrateUsersPrivacyData();

    // Caso 2 limpo
    expect('displayName' in store.collections.users.get('u-match')!).toBe(false);
    expect('email' in store.collections.users.get('u-match')!).toBe(false);

    // Caso 3 preservado sem sobrescrita
    expect(report.conflictsCount).toBe(1);
    expect(store.collections.privateUsers.get('u-conflict')?.displayName).toBe(
      'Nome Editado Pelo Admin'
    );
    expect(store.collections.users.get('u-conflict')?.displayName).toBe('Nome Antigo');

    // Caso 4 registrado
    expect(report.missingPersonalDataCount).toBe(1);
    expect(
      report.issues.some((i) => i.uid === 'u-missing' && i.category === 'missing_personal_data')
    ).toBe(true);

    // Caso 5 registrado e preservado
    expect(report.incompletePrivateCount).toBe(1);
    expect(store.collections.privateUsers.get('u-incomplete')?.displayName).toBe('Sem Email');

    // Caso 6 registrado sem criar users/u-orphan
    expect(report.orphanPrivateCount).toBe(1);
    expect(store.collections.users.has('u-orphan')).toBe(false);
    expect(
      report.issues.some((i) => i.uid === 'u-orphan' && i.category === 'orphan_private')
    ).toBe(true);

    // Colisão de handle registrada sem sobrescrever titularidade
    expect(report.handleCollisionsCount).toBe(1);
    expect(store.collections.userHandles.get('handle_ocupado')?.uid).toBe('outro-dono');
  });
});
