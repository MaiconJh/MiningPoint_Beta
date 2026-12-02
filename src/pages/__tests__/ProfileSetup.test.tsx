import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  setInitialHandle: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: mocks.useAuth,
  isVerifiedOwnerUser: vi.fn(() => false),
}));

vi.mock('../../lib/users', () => ({
  setInitialHandle: mocks.setInitialHandle,
}));

vi.mock('../../components/Layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div data-testid="layout">{children}</div>,
}));

vi.mock('../../components/PageTransition', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../../pages/OwnProfile', () => ({
  OwnProfile: () => <div data-testid="own-profile-page">Meu Perfil</div>,
}));

vi.mock('../../pages/AccountPanel', () => ({
  AccountPanel: () => <div data-testid="account-panel-page">Conta</div>,
}));

vi.mock('../../pages/Login', () => ({
  Login: () => <div data-testid="login-page">Entrar</div>,
}));

vi.mock('../../pages/Home', () => ({
  Home: () => <div data-testid="home-page">Início</div>,
}));

import { ProfileSetup } from '../ProfileSetup';
import { AppRoutes } from '../../App';

describe('ProfileSetup e matriz de bloqueio de rotas em AppRoutes (SPEC-0007 R-04, R-05)', () => {
  const mockRefreshProfile = vi.fn().mockResolvedValue(undefined);
  const mockSignOutUser = vi.fn().mockResolvedValue(undefined);
  const mockRetryInitialization = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('valida @handle em tempo real, salva via setInitialHandle e oferece botão de sair da conta', async () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-setup' },
      profile: { uid: 'u-setup', handle: null, isBanned: false },
      privateProfile: { uid: 'u-setup', displayName: 'Teste', email: 't@example.com' },
      loading: false,
      initStatus: 'needsHandle',
      initError: null,
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });
    mocks.setInitialHandle.mockResolvedValue(undefined);

    render(
      <MemoryRouter initialEntries={['/configurar-perfil']}>
        <ProfileSetup />
      </MemoryRouter>
    );

    const input = screen.getByLabelText(/Seu identificador público/i);
    const submitBtn = screen.getByRole('button', { name: /Confirmar @nick e continuar/i });

    expect(submitBtn).toBeDisabled();

    // Identificador reservado deve ser rejeitado
    fireEvent.change(input, { target: { value: 'admin' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/reservado/i);
    expect(submitBtn).toBeDisabled();

    // Identificador válido habilita envio
    fireEvent.change(input, { target: { value: 'explorador_mp' } });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mocks.setInitialHandle).toHaveBeenCalledWith('u-setup', 'explorador_mp');
      expect(mockRefreshProfile).toHaveBeenCalledTimes(1);
    });

    // Botão de logout disponível
    const logoutBtn = screen.getByRole('button', { name: /Sair da conta/i });
    fireEvent.click(logoutBtn);
    await waitFor(() => {
      expect(mockSignOutUser).toHaveBeenCalledTimes(1);
    });
  });

  it('exibe erro quando setInitialHandle falhar (ex.: @nick já em uso)', async () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-setup' },
      profile: { uid: 'u-setup', handle: null, isBanned: false },
      privateProfile: null,
      loading: false,
      initStatus: 'needsHandle',
      initError: null,
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });
    mocks.setInitialHandle.mockRejectedValue(new Error('Este @nick já está em uso por outro usuário.'));

    render(
      <MemoryRouter initialEntries={['/configurar-perfil']}>
        <ProfileSetup />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Seu identificador público/i), {
      target: { value: 'nick_ocupado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar @nick e continuar/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Este @nick já está em uso por outro usuário.');
    });
  });

  it('redireciona /perfil, /conta/perfil e /entrar para /configurar-perfil quando initStatus === needsHandle', () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-need' },
      profile: { uid: 'u-need', handle: null, isBanned: false },
      privateProfile: null,
      loading: false,
      initStatus: 'needsHandle',
      initError: null,
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });

    for (const path of ['/perfil', '/conta/perfil', '/entrar', '/login']) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      );

      expect(screen.getByRole('heading', { name: /Escolha seu @nick público/i })).toBeInTheDocument();
      unmount();
    }
  });

  it('exibe tela de erro explícita com retry e logout em rotas autenticadas quando initStatus === error', () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-err' },
      profile: null,
      privateProfile: null,
      loading: false,
      initStatus: 'error',
      initError: 'Falha de conexão com o banco.',
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });

    render(
      <MemoryRouter initialEntries={['/perfil']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText('Inicialização não concluída')).toBeInTheDocument();
    expect(screen.getByText('Falha de conexão com o banco.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/i }));
    expect(mockRetryInitialization).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Sair da conta/i }));
    expect(mockSignOutUser).toHaveBeenCalledTimes(1);
  });

  it('não retém usuário banido (initStatus === ready) nem usuário com @handle em /configurar-perfil', () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-banned' },
      profile: { uid: 'u-banned', handle: null, isBanned: true },
      privateProfile: null,
      loading: false,
      initStatus: 'ready',
      initError: null,
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });

    render(
      <MemoryRouter initialEntries={['/configurar-perfil']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByTestId('own-profile-page')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Escolha seu @nick público/i })).not.toBeInTheDocument();
  });

  it('exibe indicador de carregamento neutro em rotas autenticadas quando initStatus === loading', () => {
    mocks.useAuth.mockReturnValue({
      user: { uid: 'u-load' },
      profile: null,
      privateProfile: null,
      loading: true,
      initStatus: 'loading',
      initError: null,
      refreshProfile: mockRefreshProfile,
      signOutUser: mockSignOutUser,
      retryInitialization: mockRetryInitialization,
    });

    render(
      <MemoryRouter initialEntries={['/perfil']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByRole('status', { name: 'Carregando conta' })).toBeInTheDocument();
  });
});
