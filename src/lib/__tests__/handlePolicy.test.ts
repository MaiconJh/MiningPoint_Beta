import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = vi.hoisted(() => {
  const users = new Map<string, Record<string, unknown>>();
  const userHandles = new Map<string, Record<string, unknown>>();
  const SERVER_TS = { __serverTimestamp: true };

  let beforeTxGetHook: (() => void) | null = null;

  const getMap = (col: string) => {
    if (col === 'users') return users;
    if (col === 'userHandles') return userHandles;
    return new Map<string, Record<string, unknown>>();
  };

  const reset = () => {
    users.clear();
    userHandles.clear();
    beforeTxGetHook = null;
  };

  return {
    users,
    userHandles,
    SERVER_TS,
    getMap,
    reset,
    setBeforeTxGetHook: (fn: (() => void) | null) => {
      beforeTxGetHook = fn;
    },
    runBeforeTxGetHook: () => {
      if (beforeTxGetHook) {
        const fn = beforeTxGetHook;
        beforeTxGetHook = null;
        fn();
      }
    },
  };
});

vi.mock('../firebase', () => ({
  db: { _mockDb: true },
}));

vi.mock('../groups', () => ({
  listGroups: vi.fn(async () => []),
}));

vi.mock('../collectibleLinks', () => ({
  deleteCollectiblesForUser: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('firebase/firestore');

  const makeSnap = (col: string, id: string) => {
    const data = store.getMap(col).get(id);
    return {
      id,
      exists: () => data !== undefined,
      data: () => (data ? { ...data } : undefined),
    };
  };

  return {
    ...actual,
    collection: vi.fn((_db: unknown, name: string) => ({ __collection: name })),
    doc: vi.fn((_db: unknown, col: string, id: string) => ({ __collection: col, id })),
    where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
    query: vi.fn((colRef: { __collection: string }, ...constraints: Array<{ field?: string; op?: string; value?: unknown }>) => ({
      __collection: colRef.__collection,
      constraints,
    })),
    serverTimestamp: vi.fn(() => store.SERVER_TS),
    getDoc: vi.fn(async (ref: { __collection: string; id: string }) => makeSnap(ref.__collection, ref.id)),
    getDocs: vi.fn(async (q: { __collection: string; constraints?: Array<{ field?: string; op?: string; value?: unknown }> }) => {
      const map = store.getMap(q.__collection);
      const docs: Array<{ id: string; data: () => Record<string, unknown> }> = [];
      for (const [id, data] of map.entries()) {
        const matches = (q.constraints || []).every((c) => {
          if (c.op === '==' && c.field) {
            return data[c.field] === c.value;
          }
          return true;
        });
        if (matches) {
          docs.push({ id, data: () => ({ ...data }) });
        }
      }
      return { docs, empty: docs.length === 0 };
    }),
    updateDoc: vi.fn(async (ref: { __collection: string; id: string }, payload: Record<string, unknown>) => {
      const map = store.getMap(ref.__collection);
      map.set(ref.id, { ...(map.get(ref.id) || {}), ...payload });
    }),
    runTransaction: vi.fn(async (_db: unknown, fn: (tx: unknown) => Promise<void>) => {
      store.runBeforeTxGetHook();
      const pendingOps: Array<() => void> = [];
      const tx = {
        get: async (ref: { __collection: string; id: string }) => makeSnap(ref.__collection, ref.id),
        set: (ref: { __collection: string; id: string }, data: Record<string, unknown>) => {
          pendingOps.push(() => {
            store.getMap(ref.__collection).set(ref.id, { ...data });
          });
        },
        update: (ref: { __collection: string; id: string }, data: Record<string, unknown>) => {
          pendingOps.push(() => {
            const map = store.getMap(ref.__collection);
            map.set(ref.id, { ...(map.get(ref.id) || {}), ...data });
          });
        },
        delete: (ref: { __collection: string; id: string }) => {
          pendingOps.push(() => {
            store.getMap(ref.__collection).delete(ref.id);
          });
        },
      };
      await fn(tx);
      pendingOps.forEach((op) => op());
    }),
  };
});

import {
  validateHandle,
  getPublicIdentityLabel,
  getPublicAvatarInitial,
  getPublicAvatarAlt,
} from '../handle';
import {
  setInitialHandle,
  changePersonalHandle,
  adminSetHandle,
  adminSetHandleChangeCount,
} from '../users';

describe('Política de @handle e reserva transacional (SPEC-0007 R-05, R-06, R-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.reset();
  });

  describe('validateHandle e helpers de identidade pública', () => {
    it('valida formato, normalização, tamanho, prefixo e identificadores reservados', () => {
      expect(validateHandle('  Miner_01  ')).toEqual({ valid: true, handle: 'miner_01' });
      expect(validateHandle('ab').valid).toBe(false);
      expect(validateHandle('a'.repeat(21)).valid).toBe(false);
      expect(validateHandle('1miner').valid).toBe(false);
      expect(validateHandle('_miner').valid).toBe(false);
      expect(validateHandle('miner-pro').valid).toBe(false);
      expect(validateHandle('admin').valid).toBe(false);
      expect(validateHandle('conta').valid).toBe(false);
      expect(validateHandle('perfil').valid).toBe(false);
    });

    it('formata identidade pública, inicial e alt exclusivamente pelo @handle ou fallback neutro', () => {
      expect(getPublicIdentityLabel('miner_01', 'abcdef999')).toBe('@miner_01');
      expect(getPublicIdentityLabel(null, 'abcdef999')).toBe('membro-abcdef');
      expect(getPublicIdentityLabel(null, null)).toBe('Membro');

      expect(getPublicAvatarInitial('miner_01')).toBe('M');
      expect(getPublicAvatarInitial('ana_mp')).toBe('A');
      expect(getPublicAvatarInitial(null)).toBe('M');

      expect(getPublicAvatarAlt('ana_mp')).toBe('Avatar de @ana_mp');
      expect(getPublicAvatarAlt(null)).toBe('Avatar de Membro');
    });
  });

  describe('Definição inicial e política de até 2 alterações pessoais', () => {
    it('define @handle inicial com reserva em userHandles sem incrementar handleChangeCount', async () => {
      store.users.set('u1', { uid: 'u1', handle: null, handleChangeCount: 0, shortId: 'sid001' });

      await setInitialHandle('u1', 'Primeiro_Nick');

      expect(store.users.get('u1')?.handle).toBe('primeiro_nick');
      expect(store.users.get('u1')?.handleChangeCount).toBe(0);
      expect(store.userHandles.get('primeiro_nick')?.uid).toBe('u1');
    });

    it('permite exatamente 2 alterações pessoais, bloqueia a 3ª e preserva handle/cota em falhas', async () => {
      store.users.set('u1', {
        uid: 'u1',
        handle: 'nick_inicial',
        handleChangeCount: 0,
        shortId: 'sid001',
      });
      store.userHandles.set('nick_inicial', { uid: 'u1' });

      // 1ª alteração pessoal (0 -> 1)
      await changePersonalHandle('u1', 'nick_dois');
      expect(store.users.get('u1')?.handle).toBe('nick_dois');
      expect(store.users.get('u1')?.handleChangeCount).toBe(1);
      expect(store.userHandles.has('nick_inicial')).toBe(false);
      expect(store.userHandles.get('nick_dois')?.uid).toBe('u1');

      // Falha de validação não consome cota
      await expect(changePersonalHandle('u1', 'admin')).rejects.toThrow(/reservado/i);
      expect(store.users.get('u1')?.handle).toBe('nick_dois');
      expect(store.users.get('u1')?.handleChangeCount).toBe(1);

      // 2ª alteração pessoal (1 -> 2)
      await changePersonalHandle('u1', 'nick_tres');
      expect(store.users.get('u1')?.handle).toBe('nick_tres');
      expect(store.users.get('u1')?.handleChangeCount).toBe(2);
      expect(store.userHandles.has('nick_dois')).toBe(false);
      expect(store.userHandles.get('nick_tres')?.uid).toBe('u1');

      // 3ª alteração pessoal bloqueada
      await expect(changePersonalHandle('u1', 'nick_quatro')).rejects.toThrow(
        /limite de 2 alterações pessoais/i
      );
      expect(store.users.get('u1')?.handle).toBe('nick_tres');
      expect(store.users.get('u1')?.handleChangeCount).toBe(2);
      expect(store.userHandles.has('nick_quatro')).toBe(false);
    });

    it('impede concorrência TOCTOU dentro da transação sem consumir cota nem perder handle atual', async () => {
      store.users.set('u1', {
        uid: 'u1',
        handle: 'nick_atual',
        handleChangeCount: 0,
        shortId: 'sid001',
      });
      store.userHandles.set('nick_atual', { uid: 'u1' });

      // Simula outro usuário reservando o handle exatamente entre o check prévio e o início da transação
      store.setBeforeTxGetHook(() => {
        store.userHandles.set('nick_disputado', { uid: 'u-concorrente' });
      });

      await expect(changePersonalHandle('u1', 'nick_disputado')).rejects.toThrow(
        /já está em uso por outro usuário/i
      );

      expect(store.users.get('u1')?.handle).toBe('nick_atual');
      expect(store.users.get('u1')?.handleChangeCount).toBe(0);
      expect(store.userHandles.get('nick_atual')?.uid).toBe('u1');
      expect(store.userHandles.get('nick_disputado')?.uid).toBe('u-concorrente');
    });
  });

  describe('Gestão administrativa de @handle e handleChangeCount', () => {
    it('adminSetHandle altera handle mesmo com cota esgotada sem modificar handleChangeCount', async () => {
      store.users.set('u1', {
        uid: 'u1',
        handle: 'nick_bloqueado',
        handleChangeCount: 2,
        shortId: 'sid001',
      });
      store.userHandles.set('nick_bloqueado', { uid: 'u1' });

      await adminSetHandle('u1', 'nick_admin_novo');

      expect(store.users.get('u1')?.handle).toBe('nick_admin_novo');
      expect(store.users.get('u1')?.handleChangeCount).toBe(2);
      expect(store.userHandles.has('nick_bloqueado')).toBe(false);
      expect(store.userHandles.get('nick_admin_novo')?.uid).toBe('u1');
    });

    it('adminSetHandle(uid, null) libera reserva em userHandles e limpa handle sem alterar handleChangeCount', async () => {
      store.users.set('u1', {
        uid: 'u1',
        handle: 'nick_ativo',
        handleChangeCount: 1,
        shortId: 'sid001',
      });
      store.userHandles.set('nick_ativo', { uid: 'u1' });

      await adminSetHandle('u1', null);

      expect(store.users.get('u1')?.handle).toBeNull();
      expect(store.users.get('u1')?.handleChangeCount).toBe(1);
      expect(store.userHandles.has('nick_ativo')).toBe(false);
    });

    it('adminSetHandleChangeCount aplica clamp entre 0 e 2', async () => {
      store.users.set('u1', { uid: 'u1', handle: 'nick_ativo', handleChangeCount: 2 });

      await adminSetHandleChangeCount('u1', 0);
      expect(store.users.get('u1')?.handleChangeCount).toBe(0);

      await adminSetHandleChangeCount('u1', 5);
      expect(store.users.get('u1')?.handleChangeCount).toBe(2);
    });
  });
});
