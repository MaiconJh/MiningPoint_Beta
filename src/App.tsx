import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, RefreshCw, LogOut } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { PageTransition } from './components/PageTransition';
import { RequireAuth } from './components/RequireAuth';
import { RequireAdmin } from './components/admin/RequireAdmin';
import { AdminLayout } from './layouts/AdminLayout';

import { Home } from './pages/Home';
import { About } from './pages/About';
import { Events } from './pages/Events';
import { Members } from './pages/Members';
import { Forum } from './pages/Forum';
import { Shop } from './pages/Shop';
import { OwnProfile } from './pages/OwnProfile';
import { AccountPanel } from './pages/AccountPanel';
import { Login } from './pages/Login';
import { PublicProfile } from './pages/PublicProfile';
import { ProfileSetup } from './pages/ProfileSetup';
import { NotFound } from './pages/NotFound';

// Admin pages
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminUsers } from './pages/admin/AdminUsers';
import { AdminUserDetail } from './pages/admin/AdminUserDetail';
import { AdminGroups } from './pages/admin/AdminGroups';
import { AdminBadges } from './pages/admin/AdminBadges';
import { AdminBadgeDetail } from './pages/admin/AdminBadgeDetail';
import { AdminIcons } from './pages/admin/AdminIcons';
import { AdminTitles } from './pages/admin/AdminTitles';
import { AdminTitleDetail } from './pages/admin/AdminTitleDetail';
import { AdminRarities } from './pages/admin/AdminRarities';
import { AdminCatalogCategories } from './pages/admin/AdminCatalogCategories';
import { AdminOrigins } from './pages/admin/AdminOrigins';
import { AdminCollections } from './pages/admin/AdminCollections';
import { AdminForum } from './pages/admin/AdminForum';
import { AdminContent } from './pages/admin/AdminContent';
import { AdminLogs } from './pages/admin/AdminLogs';
import { AdminConfig } from './pages/admin/AdminConfig';
import { AdminNotFound } from './pages/admin/AdminNotFound';

const AccountLoadingScreen: React.FC = () => (
  <div
    role="status"
    aria-label="Carregando conta"
    className="flex min-h-[50vh] items-center justify-center px-4 py-12"
  >
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-default)] border-t-[var(--brand-primary)]" />
      <p className="text-sm text-[var(--text-secondary)]">Carregando dados da conta...</p>
    </div>
  </div>
);

const AccountInitErrorScreen: React.FC = () => {
  const { initError, retryInitialization, signOutUser } = useAuth();

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md items-center justify-center px-4 py-12">
      <div
        role="alert"
        className="w-full rounded-2xl border border-[var(--feedback-error)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-1)]"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--feedback-error)_14%,transparent)] text-[var(--feedback-error)]">
          <AlertTriangle size={24} />
        </div>
        <h1 className="text-lg font-bold text-[var(--text-primary)]">
          Inicialização não concluída
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {initError ||
            'Não foi possível carregar ou inicializar sua conta no momento. Tente novamente ou saia da conta.'}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => void retryInitialization()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-[var(--text-on-primary)] transition-opacity hover:opacity-90"
          >
            <RefreshCw size={15} />
            Tentar novamente
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2 text-sm font-medium text-[var(--feedback-error)] transition-colors hover:bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)]"
          >
            <LogOut size={15} />
            Sair da conta
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Guards authenticated routes (/perfil, /conta/*) according to SPEC-0007 R-04 matrix:
 * - loading -> neutral loader
 * - error -> explicit error UI with retry + signOut
 * - needsHandle -> redirect to /configurar-perfil
 * - ready -> delegate to RequireAuth + children
 */
const ProtectedAccountGate: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, initStatus } = useAuth();

  if (initStatus === 'loading') {
    return <AccountLoadingScreen />;
  }

  if (user && initStatus === 'error') {
    return <AccountInitErrorScreen />;
  }

  if (user && initStatus === 'needsHandle') {
    return <Navigate to="/configurar-perfil" replace />;
  }

  return <RequireAuth>{children}</RequireAuth>;
};

/**
 * Guards /configurar-perfil according to SPEC-0007 R-04 / R-05:
 * - loading -> neutral loader
 * - !user -> redirect to /entrar
 * - error -> explicit error UI with retry + signOut
 * - ready (valid handle OR banned user) -> redirect to /perfil
 * - needsHandle -> render ProfileSetup
 */
const ProfileSetupGate: React.FC = () => {
  const { user, initStatus } = useAuth();

  if (initStatus === 'loading') {
    return <AccountLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/entrar" replace />;
  }

  if (initStatus === 'error') {
    return <AccountInitErrorScreen />;
  }

  if (initStatus === 'ready') {
    return <Navigate to="/perfil" replace />;
  }

  return <ProfileSetup />;
};

/**
 * Guards /entrar and /login according to SPEC-0007 R-04 without modifying Login.tsx:
 * - loading (when signed in or checking session) -> neutral loader
 * - signed in + error -> explicit error UI with retry + signOut
 * - signed in + needsHandle -> redirect to /configurar-perfil
 * - otherwise -> render Login
 */
const LoginRouteGate: React.FC = () => {
  const { user, initStatus } = useAuth();

  if (initStatus === 'loading') {
    return <AccountLoadingScreen />;
  }

  if (user && initStatus === 'error') {
    return <AccountInitErrorScreen />;
  }

  if (user && initStatus === 'needsHandle') {
    return <Navigate to="/configurar-perfil" replace />;
  }

  return <Login />;
};

export const AppRoutes: React.FC = () => {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (isAdmin) {
    return (
      <RequireAdmin>
        <Routes>
          <Route path="/admin" element={<Navigate to="/admin/visao-geral" replace />} />
          <Route element={<AdminLayout />}>
            <Route path="/admin/visao-geral" element={<AdminOverview />} />
            <Route path="/admin/usuarios" element={<AdminUsers />} />
            <Route path="/admin/usuarios/:uid" element={<AdminUserDetail />} />
            <Route path="/admin/grupos" element={<AdminGroups />} />
            <Route path="/admin/insignias" element={<AdminBadges />} />
            <Route path="/admin/insignias/:badgeId" element={<AdminBadgeDetail />} />
            <Route path="/admin/icones" element={<AdminIcons />} />
            <Route path="/admin/titulos" element={<AdminTitles />} />
            <Route path="/admin/titulos/:titleId" element={<AdminTitleDetail />} />
            <Route path="/admin/raridades" element={<AdminRarities />} />
            <Route path="/admin/categorias" element={<AdminCatalogCategories />} />
            <Route path="/admin/origens" element={<AdminOrigins />} />
            <Route path="/admin/colecoes" element={<AdminCollections />} />
            <Route path="/admin/forum" element={<AdminForum />} />
            <Route path="/admin/conteudo" element={<AdminContent />} />
            <Route path="/admin/logs" element={<AdminLogs />} />
            <Route path="/admin/configuracao" element={<AdminConfig />} />
            <Route path="/admin/*" element={<AdminNotFound />} />
          </Route>
        </Routes>
      </RequireAdmin>
    );
  }

  // Derive route key: /conta and all sub-routes share the same key to avoid remounting
  const routeKey = location.pathname.startsWith('/conta') ? '/conta' : location.pathname;

  return (
    <Layout>
      <AnimatePresence mode="wait">
        <Routes location={location} key={routeKey}>
          <Route path="/" element={<PageTransition><Home /></PageTransition>} />
          <Route path="/sobre" element={<PageTransition><About /></PageTransition>} />
          <Route path="/eventos" element={<PageTransition><Events /></PageTransition>} />
          <Route path="/membros" element={<PageTransition><Members /></PageTransition>} />
          <Route path="/forum/*" element={<PageTransition><Forum /></PageTransition>} />
          <Route path="/loja" element={<PageTransition><Shop /></PageTransition>} />
          <Route
            path="/entrar"
            element={
              <PageTransition>
                <LoginRouteGate />
              </PageTransition>
            }
          />
          <Route
            path="/login"
            element={
              <PageTransition>
                <LoginRouteGate />
              </PageTransition>
            }
          />
          <Route
            path="/configurar-perfil"
            element={
              <PageTransition>
                <ProfileSetupGate />
              </PageTransition>
            }
          />
          <Route
            path="/perfil"
            element={
              <PageTransition>
                <ProtectedAccountGate>
                  <OwnProfile />
                </ProtectedAccountGate>
              </PageTransition>
            }
          />
          <Route
            path="/perfil/:slug"
            element={
              <PageTransition>
                <PublicProfile />
              </PageTransition>
            }
          />
          <Route
            path="/conta/*"
            element={
              <PageTransition>
                <ProtectedAccountGate>
                  <AccountPanel />
                </ProtectedAccountGate>
              </PageTransition>
            }
          />
          <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
        </Routes>
      </AnimatePresence>
    </Layout>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
