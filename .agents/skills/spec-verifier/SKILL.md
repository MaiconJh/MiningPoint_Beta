---
name: spec-verifier
description: >
  Audita de forma independente e somente leitura se uma spec com `status:
  implementado` no repositório MiningPoint foi entregue conforme especificado.
  Cruza a spec (`R-xx` e `files:`), as alterações reais no código/commits, o
  relato `T-NN` em `## Testes` e execuções independentes disponíveis no ambiente.
  Separa estritamente `RELATADO` de `PASSOU` e emite relatório de conformidade
  (com persistência opcional em `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md`).
  Ative quando o usuário pedir para "auditar a spec", "verificar implementação
  da SPEC-NNNN", "validar a spec no repositório" ou "conferir se a spec foi
  entregue". NÃO use para criar specs (`spec-definition`), revisar antes de
  implementar (`spec-reviewer`), corrigir spec (`spec-fixer`) ou alterar código
  (`spec-implementation`).
license: Proprietary
metadata:
  author: MiningPoint
  version: "2.0.0"
  phase: verification
  tags: [spec, verification, audit, compliance, traceability, non-author]
---

# Skill: spec-verifier

## 0. Propósito e Limites

Esta skill conduz a **Fase 03 (Comprovação)** aplicando o **Princípio do Não-Autor**: examina a entrega depois da execução, rastreia cada requisito `R-xx` até evidências observáveis no código e nos testes, identifica desvios ou regressões e emite parecer calibrado de conformidade.

Ela é **100% agnóstica de ferramenta**: adapta-se às capacidades realmente disponíveis na sessão atual (leitura local, histórico Git, diffs fornecidos ou executor de testes) sem presumir IDE, extensão ou plataforma específica.

**Contratos e referências obrigatórios:**
- `../_shared/project-intelligence.md` (fontes da verdade e integridade factual)
- `../_shared/evidence-contract.md` (esquema `T-NN`, estados padronizados e regra `RELATADO` vs `PASSOU`)
- `../_shared/spec-lifecycle-rules.md` (estados, permissões e fluxo de retorno pós-auditoria)
- `references/audit-report-template.md` (template completo do relatório, casos ambíguos e regras de cobertura — carregar ao montar o relatório)

**Esta skill NUNCA:**
- Implementa, corrige ou formata arquivos de código (`src/`, `firestore.rules`, etc.).
- Edita o corpo da spec ou a seção `## Testes` (append-only do fluxo de execução).
- Executa operações destrutivas no Git (`reset`, `clean`, `push --force`) ou altera commits.
- Promove resultado relatado em `## Testes` (`passou`) para `PASSOU` sem reexecução real nesta sessão.
- Aceita relatório de testes colado apenas no chat em substituição à seção `## Testes` da spec.
- Fabrica leitura de arquivo, SHA, saída de comando ou cobertura não observada.

---

## 1. Hard Gates e Estados Aceitos

<HARD-GATE>
1. **Somente specs implementadas:** verifique o `status` no frontmatter antes de auditar:
   - `rascunho` / `em-leitura` / `aprovado` → **Pare.** Ainda não foi implementada; redirecione para `spec-reviewer` ou `spec-implementation`.
   - `implementado` → Prossiga.
   - `negado` / `obsoleto` → **Pare.** Fora de escopo.
2. **Evidência antes de conclusão:** nenhum `R-xx` recebe `ATENDIDO` sem evidência verificada no código inspecionado.
3. **Sem correção inline:** ao encontrar desvio, registre no relatório e indique o encaminhamento correto (`spec-implementation` ou nova revisão/spec) — nunca corrija por conta própria.
</HARD-GATE>

---

## 2. Fluxo Operacional

### Passo 1 — Declarar Capacidades Reais da Sessão

Antes de auditar, identifique o que está efetivamente disponível no ambiente atual:
- Leitura direta de arquivos do workspace local.
- Consulta a histórico/diff do Git (local ou remoto) e validação de SHA do commit-alvo.
- Execução segura de comandos de verificação (`npm run check`, `npm test`).
- Permissão para persistir o relatório em `docs/specs/audits/`.

Qualquer capacidade indisponível vira **limitação explícita** — nunca suposição.

### Passo 2 — Ler Spec, Fontes da Verdade e Relato `## Testes`

1. Ler integralmente `PROJECT_STANDARDS.md`, `AGENTS.md` e `docs/specs/_meta/README.md` (conforme `../_shared/project-intelligence.md`).
2. Ler integralmente `docs/specs/entries/SPEC-NNNN-*.md` e extrair:
   - Frontmatter: `id`, `title`, `status`, `files`, `commit`, `implemented_at`.
   - Lista completa de `R-01..R-NN` com critérios de aceitação e restrições.
   - Conteúdo entre `<!-- BEGIN AI STUDIO REPORT -->` e `<!-- END AI STUDIO REPORT -->` (blocos `T-01..T-NN`).
3. Validar aderência do bloco `## Testes` a `../_shared/evidence-contract.md`:
   - Se `## Testes` estiver vazia em spec `implementado`: registrar como **ambíguo** e perguntar ao usuário se o relatório foi omitido antes de concluir.
   - Mapear cada `T-NN` ao seu `R-xx`. Requisitos sem `T-NN` recebem sinalização `NÃO ESPECIFICADO` (achado de cobertura).

### Passo 3 — Identificar o Alvo de Código (Commit / Workspace)

1. Se `commit:` no frontmatter estiver preenchido e houver acesso ao Git, validar SHA, mensagem e lista real de arquivos alterados.
2. Se `commit: null` ou múltiplos commits recentes forem plausíveis, listar os candidatos observados e pedir confirmação quando houver ambiguidade — nunca escolher silenciosamente.
3. Cruzar os arquivos realmente alterados com o contrato `files:` da spec (qualquer arquivo alterado fora de `files:` entra como risco/desvio de escopo).

### Passo 4 — Rastrear Cada `R-xx` no Código Real

Para cada requisito `R-xx`, examinar integralmente os arquivos relevantes (diffs truncados não bastam) verificando:
1. **Implementação:** existe código que cumpre o critério observável?
2. **Integração:** o código está conectado no fluxo real de execução/UI?
3. **Limites e segurança:** validações, permissões, tratamento de erros, estados vazios e normas de `PROJECT_STANDARDS.md`.
4. **Efeitos colaterais:** regressões potenciais ou alterações fora de escopo.

Atribuir um dos 5 estados controlados de `../_shared/evidence-contract.md`: `ATENDIDO`, `PARCIAL`, `NÃO ATENDIDO`, `DIVERGENTE` ou `INCONCLUSIVO`.

### Passo 5 — Cotejar Testes (`RELATADO` vs Execução Independente)

1. Registrar todos os blocos `T-NN` da spec como **`RELATADO`** (nunca `PASSOU`).
2. Se o ambiente possuir executor seguro disponível, reexecutar os comandos relevantes (`npm run check`, `npm test` ou comando indicado no `T-NN`, sem instalar dependências nem alterar o repositório):
   - Registrar comando exato, saída observada e resultado (`PASSOU`, `FALHOU` ou `INCONCLUSIVO`).
   - Qualquer divergência entre o `RELATADO` na spec e a execução desta sessão vira **risco confirmado**.
3. Se não houver executor disponível, registrar `INDISPONÍVEL` ou `NÃO EXECUTADO` — mantendo o que constava na spec estritamente como `RELATADO`.

### Passo 6 — Emitir e (Quando Aplicável) Persistir o Relatório

1. Carregar `references/audit-report-template.md` e montar o relatório completo separando fatos observados, inferências, riscos confirmados vs. potenciais, cobertura com denominadores explícitos e encaminhamento pós-auditoria (conforme `../_shared/spec-lifecycle-rules.md` §6).
2. Se o ambiente permitir escrita e o usuário autorizar/esperar persistência:
   - Gravar o relatório em `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md`.
   - Atualizar apenas o campo `last_audit` no frontmatter da spec apontando para esse caminho (sem tocar no corpo nem em `## Testes`).
   - Confirmar a gravação por leitura.
3. Se o ambiente for somente leitura, entregar o relatório completo na resposta declarando explicitamente que não foi persistido em disco.

---

## 3. Checklist Antes de Emitir

- [ ] `status: implementado` confirmado no frontmatter da spec.
- [ ] Capacidades disponíveis e limitações da sessão declaradas honestamente.
- [ ] Todos os `R-xx` mapeados com evidência concreta (arquivo/símbolo) ou limitação explícita.
- [ ] Bloco `## Testes` lido entre marcadores sem ser editado; requisitos sem `T-NN` sinalizados como `NÃO ESPECIFICADO`.
- [ ] Nenhum `RELATADO` promovido a `PASSOU` sem reexecução real nesta sessão.
- [ ] Divergências entre relato e execução independente registradas como risco confirmado.
- [ ] Alterações fora de `files:` verificadas e relatadas.
- [ ] Cobertura informada com denominadores explícitos, sem misturar `RELATADO` e `PASSOU`.
- [ ] Próximos passos indicam encaminhamento claro (`spec-implementation` ou revisão/nova spec) sem alterar código.
