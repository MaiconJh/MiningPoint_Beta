---
id: SPEC-0007
spec: docs/specs/entries/SPEC-0007-protecao-identidade-dados-privados.md
verdict: COM RESSALVAS
status_at_review: rascunho
reviewed_at: 2026-12-02T19:04:43Z
reviewer_version: 1.1.0
axes_executed: [A, B, C, D, E]
blocking_findings: 0
non_blocking_findings: 2
---

# Parecer de Review — SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados

## 1. Resumo
- **Veredito:** APROVADO COM RESSALVAS
- **Spec:** SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados
- **Status atual:** rascunho
- **Eixos executados:** A, B, C, D, E
- **Achados bloqueantes:** 0
- **Achados não-bloqueantes:** 2 (`B-01`, `E-01`)
- **Limitação principal:** Esta é a 2ª passagem de revisão estática pré-implementação (após as correções aplicadas pela `miningpoint-spec-fixer` sobre o parecer anterior); não foram executados testes, lint nem emulador do Firestore. A análise baseia-se na leitura integral de `PROJECT_STANDARDS.md`, `AGENTS.md`, `docs/specs/_meta/README.md`, `SPEC-0001`, `SPEC-0005`, `SPEC-0007` (atualizada) e dos arquivos relevantes do codebase.

### Resumo das correções verificadas desde o parecer anterior
Todos os 7 achados bloqueantes (`A-01`, `B-01`, `C-02`, `C-09`, `D-01`, `D-02`, `E-01`) e 9 dos 10 achados não-bloqueantes (`A-02`, `B-02`, `D-03`, `D-04`, `D-05`, `E-02`, `E-03`, `E-04`, `E-05`) do parecer anterior foram resolvidos na spec atualizada:
- Coleção privada renomeada para `privateUsers/{uid}` e coleção de reserva atômica modelada como `userHandles/{handle}` (ambas em `camelCase` plural).
- Unicidade concorrente de `@handle` especificada via `runTransaction` sobre `userHandles/{handle}` + `users/{uid}`, com regras explícitas em `R-02`, liberação em `deleteUser`/`adminSetHandle` (`R-06`/`R-09`) e backfill/detecção de conflitos em `R-10`.
- Conflito `manageUsers` vs `manageBadges` resolvido por menor privilégio: `privateUsers/{uid}` segue restrito a `isOwner` e `has('manageUsers')`, enquanto telas/helpers de insígnias e títulos operam via `@handle`/`shortId`/UID quando o admin não possui `manageUsers`.
- `files:` fechado em 49 arquivos (incluindo `src/pages/admin/AdminConfig.tsx` para disparo/relatório de `R-10` e as 5 novas suítes Vitest para `R-11`), mantendo `package.json`, `RequireAuth.tsx`, `Login.tsx` e `forumPermissions.ts` intocados com cobertura explícita via `App.tsx`, `ForumView.tsx`, `ThreadView.tsx` e `firestore.rules`.
- Deadlock de usuário banido sem `@handle` resolvido em `R-04`/`R-05`; matriz de rotas (`loading`, `error`, `needsHandle`, `ready`), logout em `ProfileSetup.tsx`/`NavBar.tsx`, plano de rollout em 3 etapas, tabela de conversão `hasRedefinedHandle` → `handleChangeCount`, novo `orderBy` em `listUsers`, remoção do fallback sintético de `isOwner`, relação com `SPEC-0001`/`SPEC-0005` e demais casos de borda consolidados.

## 2. Eixo A — Estrutura
- **Estado:** CONFORME
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. Frontmatter completo e coerente com `status: rascunho` (`approved_at: null`, `reviewer: null`, `supersedes: null` justificado em `### Relação com specs anteriores` nas linhas 83–88), `Progresso: [0/11]` com critérios observáveis e executáveis em `R-01`–`R-11`, `## Testes` vazia preservando os marcadores canônicos (linhas 254–256) e `## Histórico de revisões` atualizado (linha 263).

## 3. Eixo B — Escopo
- **Estado:** CONFORME
- **Achados:**
  - **[B-01] [NÃO BLOQUEANTE]** Escopo monolítico de **49 arquivos** distribuídos em 7 camadas distintas (banco/regras, camada de dados, autenticação/onboarding, interfaces públicas, configurações de conta, painel admin/manutenção e 14 arquivos de testes). Embora `### Justificativa de escopo (49 arquivos)` (linhas 90–100) cumpra formalmente a exigência de listagem e justificativa >5 arquivos e `## Fora de escopo` (linhas 237–245) delimite adequadamente as fronteiras, o volume concentrado mantém risco operacional elevado de regressão e complexidade de revisão/rollout; recomenda-se avaliar o fatiamento em duas specs sequenciais antes de avançar para `em-leitura`. — Evidência: `files:` (linhas 16–65) e `### Justificativa de escopo (49 arquivos)` (linhas 90–100) — Regra: `AGENTS.md` §Scope.

## 4. Eixo C — Normas duras
- **Estado:** CONFORME
- **Checks executados:** 15 de 15
- **Achados:**
  | ID | Check | Estado | Evidência | Regra |
  |---|---|---|---|---|
  | C-01 | Escopo >5 arquivos | CONFORME | `### Justificativa de escopo (49 arquivos)` (linhas 90–100) lista e justifica por responsabilidade os 49 arquivos declarados em `files:` (linhas 16–65) | AGENTS.md §Scope |
  | C-02 | Arquivos não nomeados | CONFORME | `src/pages/admin/AdminConfig.tsx` (linha 51) e as 5 novas suítes de teste (linhas 61–65) estão nomeados em `files:`; `R-04` (linha 145) e `## Restrições` (linha 233) explicitam cobertura integral via `App.tsx`, `ForumView.tsx`, `ThreadView.tsx` e `firestore.rules` sem tocar em `RequireAuth.tsx`, `Login.tsx` ou `forumPermissions.ts` | AGENTS.md §Scope |
  | C-03 | Termos proibidos | CONFORME | Nenhuma ocorrência de termos proibidos para texto visível ou dados; linha 235 reforça a vedação | AGENTS.md §Non-negotiable / PROJECT_STANDARDS.md §Content |
  | C-04 | Strings em inglês | CONFORME | Todas as mensagens, rótulos, estados vazios e identificador neutro (`membro-<prefixo>` / `Membro`) estão especificados em português (`R-04` linha 146, `R-06` linha 167, `R-07` linha 175, `R-09` linha 195, Restrições linha 234) | PROJECT_STANDARDS.md §Language |
  | C-05 | Utilitário de cor Tailwind | CONFORME | Nenhum utilitário de cor Tailwind proposto; Restrições (linha 234) proíbe expressamente seu uso | PROJECT_STANDARDS.md §Styling |
  | C-06 | Cor literal sem exceção | CONFORME | Nenhuma cor literal proposta; Restrições (linha 234) impõe uso exclusivo de `var(--token)` | PROJECT_STANDARDS.md §Styling |
  | C-07 | Auth não-Google | CONFORME | Restrições (linha 228) e Fora de escopo (linha 241) preservam autenticação exclusivamente via Google | PROJECT_STANDARDS.md §Firebase |
  | C-08 | Coleção sem regra | CONFORME | `R-02` (linhas 121–130) define regras explícitas de leitura e escrita para `privateUsers/{uid}`, `userHandles/{handle}`, `users/{uid}` e escrita condicionada a `@handle` válido no fórum | PROJECT_STANDARDS.md §Firebase / §Security rules |
  | C-09 | Nomenclatura de schema | CONFORME | Coleções novas em `camelCase` plural em inglês (`privateUsers`, `userHandles`) e campos em `camelCase` (`handleChangeCount`, `displayName`, `email`, `uid`, `createdAt`, `updatedAt`) (linhas 108, 114–119, 226) | PROJECT_STANDARDS.md §Firebase |
  | C-10 | Arquivo protegido | CONFORME | `### Ressalvas explícitas de plataforma e convenções` (linha 104) documenta exceção justificada para `firestore.rules`, `firebase-blueprint.json` e `PROJECT_STANDARDS.md`, e preserva `package.json`, `vite.config.ts`, `eslint.config.js` e `metadata.json` intocados (linha 233) | AGENTS.md §Non-negotiable |
  | C-11 | Segredo no cliente | CONFORME | Nenhuma chave ou segredo exposto no cliente; `R-02` (linha 129) e `R-08` (linha 185) mantêm autorização em `request.auth.token.email` e permissões derivadas | AGENTS.md §Non-negotiable |
  | C-12 | Derivação editada à mão | CONFORME | `R-02` (linha 126) e `R-08` (linha 185) preservam `isStaff` e `effectivePermissions` derivados de grupos com proteção contra escalação | PROJECT_STANDARDS.md §Derivation |
  | C-13 | SVG sem sanitização | NÃO APLICÁVEL | A spec não cria nem altera fluxos de ícones SVG customizados | PROJECT_STANDARDS.md §Badges & Icons |
  | C-14 | Chip por variante | NÃO APLICÁVEL | A spec não altera o componente `<Chip>` nem propõe classes CSS por variante | PROJECT_STANDARDS.md §Chip system |
  | C-15 | Motion fora de superfície | NÃO APLICÁVEL | A spec não introduz efeitos visuais da `Effect Stack` | PROJECT_STANDARDS.md §Effect Stack |

## 5. Eixo D — Coerência com codebase
- **Estado:** CONFORME
- **Arquivos lidos:** `firestore.rules`, `src/App.tsx`, `src/context/AuthContext.tsx`, `src/lib/users.ts`, `src/lib/forumPermissions.ts`, `src/components/RequireAuth.tsx`, `src/components/onboarding/HandleBanner.tsx`, `src/components/account/sections/ProfileSection.tsx`, `src/components/account/ProfilePreviewCard.tsx`, `src/pages/Login.tsx`, `src/pages/admin/AdminConfig.tsx`, `docs/specs/entries/SPEC-0001-reintegrar-nick.md`, `docs/specs/entries/SPEC-0005-camadas-card-topico.md`
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. A modelagem transacional em `userHandles/{handle}` é compatível com `runTransaction` do SDK cliente do Firestore; a separação `manageUsers` vs `manageBadges` respeita `firestore.rules`; o disparo da migração em `AdminConfig.tsx` segue o padrão já estabelecido por `backfillShortIds` e `backfillPrimaryGroupId`; `ProfileSection.tsx` e `ProfilePreviewCard.tsx` não dependem de `displayName`/`email`; e a centralização do bloqueio em `App.tsx` + `ForumView.tsx` + `ThreadView.tsx` + `firestore.rules` evita acoplamento desnecessário em `RequireAuth.tsx`, `Login.tsx` e `forumPermissions.ts`.

## 6. Eixo E — Riscos e lacunas
- **Estado:** CONFORME
- **Achados:**
  - **[E-01] [NÃO BLOQUEANTE]** Confirmação humana pendente das escolhas de fallback e validação de regras em ambiente real: (1) confirmar explicitamente antes de transitar para `em-leitura` se a conversão de `hasRedefinedHandle === true` em `R-10` (linha 201) deve mesmo mapear para `handleChangeCount: 1` (concedendo 1 troca restante sob a nova política de 2) ou para `2` (preservando o bloqueio anterior); (2) como `R-11` (linhas 212–215) valida `firestore.rules` via testes estáticos em Vitest sem emulador (preservando `package.json`), o comportamento em tempo de execução das regras de transição e endurecimento final (`R-02` linha 128) precisará ser verificado manualmente no ambiente Firebase durante o rollout em 3 etapas. — Sugestão: registrar confirmação explícita do autor sobre o mapeamento `true → 1` (ou ajustar para `2`) e seguir o checklist de validação manual entre as Etapas 1, 2 e 3 do rollout.

## 7. Próximos passos
1. **Confirmar as escolhas de fallback (`E-01`):** validar se `hasRedefinedHandle === true` deve migrar para `handleChangeCount: 1` (atual) ou `2`, bem como a manutenção de `RequireAuth.tsx`, `Login.tsx`, `forumPermissions.ts` e `package.json` fora de `files:`.
2. **Avaliar fatiamento opcional (`B-01`):** decidir se a `SPEC-0007` seguirá como entrega unificada (49 arquivos) ou será fatiada em duas specs sequenciais antes de transitar para `em-leitura`.
3. **Transitar o status:** uma vez confirmados os pontos acima pelo autor, alterar `status` de `rascunho` para `em-leitura` (e atualizar `docs/specs/INDEX.md`) para aprovação humana final.

**Limite do parecer:** Esta 2ª revisão valida estaticamente a conformidade estrutural, de escopo, normativa (`PROJECT_STANDARDS.md` + `AGENTS.md`), de coerência arquitetural com o codebase atual e de riscos da `SPEC-0007` após as correções aplicadas; não altera a spec, não audita implementação concluída e não executa testes, lint ou emulador do Firestore.
