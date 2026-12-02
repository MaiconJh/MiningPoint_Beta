import React, { useState } from 'react';
import RefreshCwIcon from 'lucide-react/dist/esm/icons/refresh-cw';
import DatabaseIcon from 'lucide-react/dist/esm/icons/database';
import CheckCircleIcon from 'lucide-react/dist/esm/icons/check-circle';
import UsersIcon from 'lucide-react/dist/esm/icons/users';
import ShieldAlertIcon from 'lucide-react/dist/esm/icons/shield-alert';
import LockIcon from 'lucide-react/dist/esm/icons/lock';
import CopyIcon from 'lucide-react/dist/esm/icons/copy';
import { useAuth, isVerifiedOwnerUser } from '../../context/AuthContext';
import {
  backfillShortIds,
  backfillPrimaryGroupId,
  type BackfillPrimaryGroupIdResult,
} from '../../lib/users';
import {
  migrateUsersPrivacyData,
  type PrivacyMigrationReport,
} from '../../lib/privateProfile';

const ISSUE_CATEGORY_LABELS: Record<string, string> = {
  divergence_conflict: 'Conflito entre público e privado',
  missing_personal_data: 'Dados pessoais ausentes',
  incomplete_private: 'Documento privado incompleto',
  orphan_private: 'Documento privado órfão',
  handle_collision: 'Colisão de @nick',
  integrity_failed: 'Falha de integridade pós-escrita',
  error: 'Erro de processamento',
};

export const AdminConfig: React.FC = () => {
  const { user, profile } = useAuth();
  const canManageUsers =
    !profile?.isBanned &&
    (isVerifiedOwnerUser(user) || !!profile?.effectivePermissions?.manageUsers);

  // ShortIds backfill state
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{
    filledCount: number;
    alreadyHadCount: number;
    totalCount: number;
  } | null>(null);

  // primaryGroupId backfill state
  const [runningGroups, setRunningGroups] = useState(false);
  const [progressGroups, setProgressGroups] = useState<{ done: number; total: number } | null>(null);
  const [resultGroups, setResultGroups] = useState<BackfillPrimaryGroupIdResult | null>(null);
  const [errorGroups, setErrorGroups] = useState<string | null>(null);

  // SPEC-0007 privacy migration state
  const [runningPrivacy, setRunningPrivacy] = useState(false);
  const [progressPrivacy, setProgressPrivacy] = useState<{ done: number; total: number } | null>(null);
  const [resultPrivacy, setResultPrivacy] = useState<PrivacyMigrationReport | null>(null);
  const [errorPrivacy, setErrorPrivacy] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const handleRunBackfill = async () => {
    setRunning(true);
    setResult(null);
    setProgress({ done: 0, total: 0 });

    try {
      const res = await backfillShortIds((done, total) => {
        setProgress({ done, total });
      });
      setResult(res);
    } catch (err) {
      console.error('Erro ao executar backfill de shortIds:', err);
    } finally {
      setRunning(false);
    }
  };

  const handleRunPrimaryGroupBackfill = async () => {
    if (!canManageUsers) {
      setErrorGroups('Ação não autorizada. Requer permissão para gerenciar usuários.');
      return;
    }
    setRunningGroups(true);
    setResultGroups(null);
    setErrorGroups(null);
    setProgressGroups({ done: 0, total: 0 });

    try {
      const res = await backfillPrimaryGroupId((done, total) => {
        setProgressGroups({ done, total });
      });
      setResultGroups(res);
    } catch (err) {
      console.error('Erro ao executar backfill de primaryGroupId:', err);
      setErrorGroups('Ocorreu um erro ao executar a migração de grupos.');
    } finally {
      setRunningGroups(false);
    }
  };

  const handleRunPrivacyMigration = async () => {
    if (!canManageUsers) {
      setErrorPrivacy('Ação não autorizada. Requer permissão para gerenciar usuários.');
      return;
    }
    setRunningPrivacy(true);
    setResultPrivacy(null);
    setErrorPrivacy(null);
    setCopiedReport(false);
    setProgressPrivacy({ done: 0, total: 0 });

    try {
      const report = await migrateUsersPrivacyData((done, total) => {
        setProgressPrivacy({ done, total });
      });
      setResultPrivacy(report);
    } catch (err) {
      console.error('Erro ao executar migração de privacidade:', err);
      setErrorPrivacy(
        err instanceof Error
          ? err.message
          : 'Ocorreu um erro ao executar a migração de privacidade.'
      );
    } finally {
      setRunningPrivacy(false);
    }
  };

  const handleCopyPrivacyReport = async () => {
    if (!resultPrivacy) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(resultPrivacy, null, 2));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 3000);
    } catch (err) {
      console.error('Falha ao copiar relatório de migração:', err);
    }
  };

  const percent =
    progress && progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0;

  const percentGroups =
    progressGroups && progressGroups.total > 0
      ? Math.round((progressGroups.done / progressGroups.total) * 100)
      : 0;

  const percentPrivacy =
    progressPrivacy && progressPrivacy.total > 0
      ? Math.round((progressPrivacy.done / progressPrivacy.total) * 100)
      : 0;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] m-0">
          Configurações e Manutenção
        </h1>
        <p className="text-sm text-[var(--text-secondary)] m-0 mt-1">
          Ferramentas administrativas e rotinas de manutenção do banco de dados.
        </p>
      </div>

      {/* Seção Migração de Privacidade e Identidade (SPEC-0007) */}
      <section className="p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] text-[var(--brand-primary)]">
            <LockIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] m-0">
              Migração de Privacidade e Identidade
            </h2>
            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
              Transfere <code>displayName</code> e <code>email</code> para <code>privateUsers</code>, cria reservas faltantes em <code>userHandles</code> e converte <code>hasRedefinedHandle</code> para <code>handleChangeCount</code> de forma idempotente e rastreável.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-lg bg-[var(--bg-default)] border border-[var(--border-default)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                Migrar dados pessoais e reservas de @nick
              </h3>
              <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                Valida a gravação em <code>privateUsers</code> antes de remover campos legados de <code>users</code> e registra divergências sem sobrescrever dados em conflito.
              </p>
              {!canManageUsers && (
                <p className="text-xs text-[var(--feedback-warning)] m-0 mt-1 flex items-center gap-1.5 font-medium">
                  <ShieldAlertIcon className="w-3.5 h-3.5" />
                  Requer permissão de Gerenciar usuários (manageUsers).
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleRunPrivacyMigration}
              disabled={runningPrivacy || !canManageUsers}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-primary)] text-[var(--bg-default)] text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
            >
              <RefreshCwIcon className={`w-4 h-4 ${runningPrivacy ? 'animate-spin' : ''}`} />
              <span>{runningPrivacy ? 'Processando...' : 'Executar migração'}</span>
            </button>
          </div>

          {runningPrivacy && progressPrivacy && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono">
                <span>Processando contas...</span>
                <span>
                  {progressPrivacy.done} / {progressPrivacy.total} ({percentPrivacy}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-primary)] transition-all duration-300"
                  style={{ width: `${percentPrivacy}%` }}
                />
              </div>
            </div>
          )}

          {errorPrivacy && (
            <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-error)_30%,transparent)] text-xs text-[var(--feedback-error)]">
              {errorPrivacy}
            </div>
          )}

          {resultPrivacy && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-success)_30%,transparent)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircleIcon className="w-5 h-5 text-[var(--feedback-success)] shrink-0" />
                    <p className="text-xs font-semibold text-[var(--feedback-success)] m-0">
                      Migração finalizada em {new Date(resultPrivacy.executedAt).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPrivacyReport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-primary)] transition-colors cursor-pointer"
                  >
                    <CopyIcon className="w-3.5 h-3.5" />
                    <span>{copiedReport ? 'Relatório copiado!' : 'Copiar relatório (JSON)'}</span>
                  </button>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[var(--text-secondary)] font-mono list-none p-0 m-0">
                  <li>Contas públicas inventariadas: <strong>{resultPrivacy.totalPublicUsers}</strong></li>
                  <li>Registros privados inventariados: <strong>{resultPrivacy.totalPrivateUsers}</strong></li>
                  <li>Contas migradas / limpas: <strong>{resultPrivacy.migratedCount}</strong></li>
                  <li>Contas já no formato atual: <strong>{resultPrivacy.alreadyCleanCount}</strong></li>
                  <li>Reservas em userHandles criadas: <strong>{resultPrivacy.handleBackfilledCount}</strong></li>
                  <li>Contadores handleChangeCount convertidos: <strong>{resultPrivacy.handleChangeCountConverted}</strong></li>
                  <li>Conflitos de divergência: <strong>{resultPrivacy.conflictsCount}</strong></li>
                  <li>Dados pessoais ausentes: <strong>{resultPrivacy.missingPersonalDataCount}</strong></li>
                  <li>Registros privados incompletos: <strong>{resultPrivacy.incompletePrivateCount}</strong></li>
                  <li>Registros privados órfãos: <strong>{resultPrivacy.orphanPrivateCount}</strong></li>
                  <li>Colisões de @nick: <strong>{resultPrivacy.handleCollisionsCount}</strong></li>
                  <li>Erros de processamento: <strong>{resultPrivacy.errorsCount}</strong></li>
                </ul>
              </div>

              {resultPrivacy.issues.length > 0 && (
                <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-warning)_30%,transparent)] space-y-2">
                  <p className="text-xs font-semibold text-[var(--feedback-warning)] m-0">
                    Ocorrências registradas para revisão ({resultPrivacy.issues.length})
                  </p>
                  <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                    {resultPrivacy.issues.map((issue, idx) => (
                      <div key={`${issue.uid}-${issue.category}-${idx}`} className="py-2 text-xs space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {issue.uid}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)]">
                            {ISSUE_CATEGORY_LABELS[issue.category] || issue.category}
                          </span>
                        </div>
                        <p className="text-[var(--text-secondary)] m-0">{issue.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Seção Manutenção de Identidade */}
      <section className="p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] text-[var(--brand-primary)]">
            <DatabaseIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] m-0">
              Identificação Pública (ShortIds)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
              Gera identificadores curtos retroativos de 8 caracteres para contas antigas que ainda não possuem.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-lg bg-[var(--bg-default)] border border-[var(--border-default)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                Gerar shortId retroativo
              </h3>
              <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                Varre a coleção de usuários e preenche o campo <code>shortId</code> para qualquer usuário que ainda não tenha.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunBackfill}
              disabled={running}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-primary)] text-[var(--bg-default)] text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
            >
              <RefreshCwIcon className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
              <span>{running ? 'Processando...' : 'Gerar shortId retroativo'}</span>
            </button>
          </div>

          {running && progress && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono">
                <span>Processando lotes...</span>
                <span>{progress.done} / {progress.total} ({percent}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-primary)] transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}

          {result && (
            <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-success)_30%,transparent)] flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-[var(--feedback-success)] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--feedback-success)] m-0">
                  Processamento concluído com sucesso!
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[var(--text-secondary)] font-mono">
                  <li>Novos shortIds gerados: <strong>{result.filledCount}</strong></li>
                  <li>Contas que já possuíam shortId: <strong>{result.alreadyHadCount}</strong></li>
                  <li>Total de contas verificadas: <strong>{result.totalCount}</strong></li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Seção Migração de Grupo Primário */}
      <section className="p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] text-[var(--brand-primary)]">
            <UsersIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] m-0">
              Migração de Grupos (primaryGroupId)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
              Migra o campo legado <code>groupId</code> para <code>primaryGroupId</code> e remove o atributo obsoleto dos documentos de usuários.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-lg bg-[var(--bg-default)] border border-[var(--border-default)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                Migrar groupId retroativo
              </h3>
              <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                Varre a coleção de usuários, transfere o grupo antigo para o grupo primário oficial e remove o campo legado <code>groupId</code>.
              </p>
              {!canManageUsers && (
                <p className="text-xs text-[var(--feedback-warning)] m-0 mt-1 flex items-center gap-1.5 font-medium">
                  <ShieldAlertIcon className="w-3.5 h-3.5" />
                  Requer permissão de Gerenciar usuários (manageUsers).
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleRunPrimaryGroupBackfill}
              disabled={runningGroups || !canManageUsers}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-primary)] text-[var(--bg-default)] text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
            >
              <RefreshCwIcon className={`w-4 h-4 ${runningGroups ? 'animate-spin' : ''}`} />
              <span>{runningGroups ? 'Processando...' : 'Migrar groupId retroativo'}</span>
            </button>
          </div>

          {runningGroups && progressGroups && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono">
                <span>Processando lotes...</span>
                <span>{progressGroups.done} / {progressGroups.total} ({percentGroups}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-primary)] transition-all duration-300"
                  style={{ width: `${percentGroups}%` }}
                />
              </div>
            </div>
          )}

          {errorGroups && (
            <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-error)_30%,transparent)] text-xs text-[var(--feedback-error)]">
              {errorGroups}
            </div>
          )}

          {resultGroups && (
            <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-success)_30%,transparent)] flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 text-[var(--feedback-success)] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--feedback-success)] m-0">
                  Migração concluída com sucesso!
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[var(--text-secondary)] font-mono">
                  <li>Documentos migrados / limpos: <strong>{resultGroups.migratedCount}</strong></li>
                  <li>Documentos que já estavam no formato novo: <strong>{resultGroups.alreadyCleanCount}</strong></li>
                  <li>Total de contas verificadas: <strong>{resultGroups.totalCount}</strong></li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
