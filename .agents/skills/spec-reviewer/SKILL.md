---
name: spec-reviewer
description: >
  Audita uma spec do repositório MiningPoint ANTES da implementação, verificando
  estrutura, fechamento de escopo, aderência às normas duras do projeto,
  coerência com o codebase e riscos. Emite parecer estruturado com evidências e
  persiste em `docs/specs/reviews/SPEC-NNNN-review.md` quando houver achados.
  Ative quando o usuário pedir para "revisar spec", "review da spec", "validar a
  spec antes de implementar", "a spec está pronta?", "posso aprovar a spec?", ou
  para avaliar uma spec em `rascunho` ou `em-leitura`. NÃO use para criar specs
  (`spec-definition`), corrigir a spec (`spec-fixer`), implementar código
  (`spec-implementation`) ou auditar spec já implementada (`spec-verifier`).
license: Proprietary
metadata:
  author: MiningPoint
  version: "2.0.0"
  phase: definition
  tags: [spec, review, governance, pre-implementation, audit]
---

# Skill: spec-reviewer

## 0. Propósito e Limites

Esta skill é o **auditor de spec pré-implementação**. Ela examina uma spec em `docs/specs/entries/`, emite um parecer estruturado baseado em evidências e persiste o parecer em `docs/specs/reviews/SPEC-NNNN-review.md` para consumo da `spec-fixer` (quando o veredito exigir correção ou ressalva).

**Contratos e referências obrigatórios:**
- `../_shared/project-intelligence.md` (fontes da verdade e leitura factual do codebase)
- `../_shared/spec-lifecycle-rules.md` (estados, imutabilidade, permissões e limite de 2 passes)
- `references/checks.md` (15 checks duros — carregar **somente** ao executar o Eixo C)

**Permissão de escrita única:** cria ou sobrescreve **apenas** `docs/specs/reviews/SPEC-NNNN-review.md` (e somente quando o veredito for diferente de `APROVADO`/`CONFORME`).

**Esta skill NUNCA:**
- Edita a spec, altera `status`, ou toca em `INDEX.md`.
- Implementa código, roda testes, lê commits ou audita código implementado.
- Aprova formalmente a spec (o parecer orienta a decisão humana; não substitui o Gate `SPEC Approval`).
- Emite achado `VIOLADO` sem citar linha/seção da spec e a regra exata da fonte.

---

## 1. Comportamento por Estado da Spec

| `status` atual | Comportamento | Vereditos possíveis |
|---|---|---|
| `rascunho` | Revisão orientativa: aponta lacunas, bloqueios e sugestões concretas. | `APROVADO` · `COM RESSALVAS` · `REPROVADO` · `INCONCLUSIVO` |
| `em-leitura` | Revisão formal de qualidade: embasa a decisão humana de aprovação. | `APROVADO` · `COM RESSALVAS` · `REPROVADO` · `INCONCLUSIVO` |
| `aprovado` | Revisão de conformidade somente leitura (corpo congelado). | `CONFORME` · `NÃO CONFORME` · `INCONCLUSIVO` |
| `implementado` | **Pare.** Redirecione para `spec-verifier`. | — |
| `negado` / `obsoleto` | **Pare.** Registre o estado e encerre. | — |

**Regra de teto de loop:** máximo **2 passes** no ciclo `spec-reviewer ↔ spec-fixer`. Se após o segundo passe persistirem achados bloqueantes, escale explicitamente ao humano.

---

## 2. Eixos de Avaliação

Avalie a spec em cinco eixos independentes:

- **Eixo A — Estrutura:** frontmatter completo e coerente com o status, `R-xx` numerados com `**Critério:**` observável, contador `Progresso`, seção `## Testes` vazia (para specs não-`implementado`) com marcadores preservados.
- **Eixo B — Escopo:** todos os arquivos afetados declarados em `files:`, limite ≤ 5 arquivos (ou justificativa explícita), ausência de conflito silencioso com outras specs em `docs/specs/entries/`, seção `## Fora de escopo` clara.
- **Eixo C — Normas duras:** carregar `references/checks.md` e executar os 15 checks (`C-01` a `C-15`) derivados de `PROJECT_STANDARDS.md` e `AGENTS.md`. Cada check recebe `CONFORME`, `VIOLADO`, `NÃO APLICÁVEL` ou `INCONCLUSIVO`.
- **Eixo D — Coerência com o codebase (condicional):** ler os arquivos existentes listados em `files:` (quando disponíveis e com custo razoável) para verificar se a spec não recria algo existente nem contradiz a arquitetura atual. Se os arquivos forem novos ou inacessíveis, marque `INCONCLUSIVO` ou `NÃO EXECUTADO` — sem supor.
- **Eixo E — Riscos e lacunas:** verificar cobertura de regressões adjacentes, permissões, validação de entrada, tratamento de erros, estados vazios em português e migração de dados (quando aplicável).

---

## 3. Fluxo Operacional

1. **Identificar a spec e validar o estado:** localizar `docs/specs/entries/SPEC-NNNN-*.md`, ler o frontmatter e aplicar a tabela da Seção 1.
2. **Ler as fontes da verdade:** seguir `../_shared/project-intelligence.md` (`PROJECT_STANDARDS.md`, `AGENTS.md`, `docs/specs/_meta/README.md`). Registrar qualquer ausência como limitação.
3. **Ler a spec integral:** extrair `R-xx`, critérios, `files:`, restrições, fora de escopo e decisões técnicas.
4. **Executar os eixos A, B, C, E (e D quando aplicável):** carregar `references/checks.md` especificamente para o Eixo C.
5. **Derivar o veredito:**
   - **Bloqueantes:** qualquer `VIOLADO` no Eixo C; escopo aberto (`files:` incompleto ou > 5 sem justificativa); `R-xx` sem critério observável; `## Testes` preenchida em spec não-`implementado`; incongruência de ciclo de vida no frontmatter (ex.: `approved_at` preenchido em `rascunho`).
   - `REPROVADO`: ≥ 1 achado bloqueante.
   - `COM RESSALVAS`: 0 bloqueantes e ≥ 1 achado não-bloqueante relevante.
   - `APROVADO` (ou `CONFORME` em `aprovado`): 0 bloqueantes e sem ressalvas impeditivas.
   - `INCONCLUSIVO`: evidência insuficiente para decidir (spec ambígua ou fonte da verdade inacessível).
6. **Persistir parecer quando exigido:**
   - Se o veredito for `APROVADO` ou `CONFORME`: apresentar o parecer apenas na resposta (não criar arquivo).
   - Se o veredito for `REPROVADO`, `COM RESSALVAS`, `NÃO CONFORME` ou `INCONCLUSIVO`: gravar (ou sobrescrever) `docs/specs/reviews/SPEC-NNNN-review.md`, confirmar a gravação por leitura e exibir o parecer completo na resposta informando o caminho salvo.
   - Se o ambiente atual for somente leitura, declarar a limitação explicitamente e entregar o parecer completo no formato canônico para persistência externa.
7. **Encerrar:** resumo em uma linha com veredito, contagem de achados bloqueantes/não-bloqueantes, caminho do parecer e próximo passo (`spec-fixer` ou decisão humana de aprovação).

---

## 4. Formato Canônico do Parecer

```markdown
---
id: SPEC-NNNN
spec: docs/specs/entries/SPEC-NNNN-slug.md
verdict: APROVADO | COM RESSALVAS | REPROVADO | CONFORME | NÃO CONFORME | INCONCLUSIVO
status_at_review: rascunho | em-leitura | aprovado
reviewed_at: YYYY-MM-DDTHH:MM:SSZ
reviewer_version: 2.0.0
axes_executed: [A, B, C, E]
blocking_findings: 0
non_blocking_findings: 0
---

# Parecer de Review — SPEC-NNNN — <título>

## 1. Resumo
- **Veredito:** [veredito]
- **Spec:** [SPEC-NNNN — título]
- **Status atual:** [rascunho / em-leitura / aprovado]
- **Eixos executados:** [A, B, C, E (+ D)]
- **Achados bloqueantes:** [n]
- **Achados não-bloqueantes:** [n]
- **Limitação principal:** [ou "Nenhuma relevante"]

## 2. Eixo A — Estrutura
- **Estado:** [CONFORME / NÃO CONFORME / INCONCLUSIVO]
- **Achados:**
  - [A-01] [descrição] — Evidência: [linha/seção] — Regra: [fonte]

## 3. Eixo B — Escopo
- **Estado:** [CONFORME / NÃO CONFORME / INCONCLUSIVO]
- **Achados:**
  - [B-01] [descrição] — Evidência: [linha/seção] — Regra: [fonte]

## 4. Eixo C — Normas duras
- **Estado:** [CONFORME / NÃO CONFORME / INCONCLUSIVO]
- **Checks executados:** [n de 15]
- **Achados:**
  | ID | Check | Estado | Evidência | Regra |
  |---|---|---|---|---|
  | C-01 | [nome] | VIOLADO | [linha/seção] | [fonte] |

## 5. Eixo D — Coerência com codebase
- **Estado:** [CONFORME / NÃO CONFORME / INCONCLUSIVO / NÃO EXECUTADO]
- **Arquivos lidos:** [lista ou "nenhum"]
- **Achados:** [...]

## 6. Eixo E — Riscos e lacunas
- **Estado:** [CONFORME / NÃO CONFORME / INCONCLUSIVO]
- **Achados:**
  - [E-01] [lacuna] — Sugestão: [o que adicionar ou decidir]

## 7. Próximos passos
1. [ação concreta para achados bloqueantes]
2. [ação concreta]

**Limite do parecer:** [o que esta revisão permite afirmar e o que não permite.]
```

---

## 5. Checklist Antes de Emitir

- [ ] Frontmatter e `status` da spec validados; estado não-auditável bloqueado.
- [ ] Fontes da verdade (`PROJECT_STANDARDS.md`, `AGENTS.md`, `docs/specs/_meta/README.md`) lidas integralmente.
- [ ] Eixos A, B, C, E executados (e D executado ou justificado como `NÃO EXECUTADO`/`INCONCLUSIVO`).
- [ ] Todo `VIOLADO` possui evidência (linha/seção) e regra-fonte exata.
- [ ] Veredito coerente com a presença de achados bloqueantes.
- [ ] Parecer persistido em `docs/specs/reviews/SPEC-NNNN-review.md` quando veredito ≠ `APROVADO`/`CONFORME` (e confirmado por leitura).
- [ ] Nenhum outro arquivo do repositório foi modificado.
