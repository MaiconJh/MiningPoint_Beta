---
name: spec-implementation
description: >
  Planeja, implementa e fecha uma spec aprovada (`status: aprovado`) em
  `docs/specs/entries/SPEC-NNNN-*.md` no repositório MiningPoint, respeitando
  estritamente o contrato de escopo `files:`, executando verificações reais e
  registrando evidências `T-NN` na seção `## Testes`. Ative quando o usuário
  pedir para "implementar a spec", "aplicar a SPEC-NNNN", "executar a spec",
  "começar a implementação da spec" ou "corrigir desvios apontados pela auditoria
  da SPEC-NNNN". NÃO use para criar specs (`spec-definition`), revisar specs
  (`spec-reviewer`), corrigir parecer de review (`spec-fixer`) ou auditar uma
  entrega (`spec-verifier`).
license: Proprietary
metadata:
  author: MiningPoint
  version: "2.0.0"
  phase: execution
  tags: [spec, implementation, planning, execution, evidence]
---

# Skill: spec-implementation

## 0. Propósito e Limites

Esta skill conduz integralmente a **Fase 02 (Execução)** levando uma spec de `aprovado` até `implementado` em três subfases encadeadas:

1. **Subfase A — Pré-voo e Planejamento:** validar pré-condições, ler todo o escopo e decompor tarefas em ordem de dependência.
2. **Subfase B — Implementação e Verificações:** aplicar alterações estritamente dentro de `files:` e rodar validações reais (`npm run check`, `npm test`).
3. **Subfase C — Fechamento e Evidências:** produzir o relatório `T-NN` segundo `../_shared/evidence-contract.md`, atualizar metadados e `docs/specs/INDEX.md`.

**Contratos compartilhados obrigatórios:**
- `../_shared/project-intelligence.md` (fontes da verdade e leitura prévia de arquivos)
- `../_shared/spec-lifecycle-rules.md` (estados, imutabilidade, gate humano e escopo)
- `../_shared/evidence-contract.md` (formato `T-NN` e vocabulário de evidências)

**Esta skill NUNCA:**
- Cria uma spec do zero (redirecione para `spec-definition`).
- Executa sobre spec em `rascunho`, `em-leitura`, `negado` ou `obsoleto`.
- Autoaprova uma spec ou edita o corpo congelado após `aprovado`.
- Modifica arquivos fora de `files:` ou arquivos protegidos não autorizados na spec.
- Promove resultados relatados (`passou`) a certificação de auditoria (`PASSOU`).

---

## 1. Hard Gates

<HARD-GATE>
Não escreva código, não edite arquivos e não crie módulos até confirmar **todas** as condições abaixo:

1. A spec-alvo existe em `docs/specs/entries/SPEC-NNNN-*.md`.
2. O frontmatter está em `status: aprovado` *(única exceção: retrabalho de desvio de código explicitamente autorizado pelo usuário sobre spec `implementado` após auditoria da `spec-verifier`, mantendo os requisitos intactos)*.
3. Todos os arquivos que serão criados ou editados estão listados em `files:` no frontmatter.
4. `PROJECT_STANDARDS.md` e `AGENTS.md` foram lidos diretamente do repositório.

Se qualquer condição falhar, **pare imediatamente** e informe o bloqueio.
</HARD-GATE>

---

## 2. Tabela de Decisão por Estado

| `status` encontrado | Ação obrigatória |
|---|---|
| Ausência de spec | **Pare.** Redirecione para `spec-definition`. |
| `rascunho` / `em-leitura` | **Pare.** Exige revisão e aprovação humana (`SPEC Approval`) antes da execução. |
| `aprovado` | Prossiga para a Subfase A. |
| `implementado` | **Pare** por padrão (redirecione para `spec-verifier` para auditoria). Só reabra execução se o usuário autorizar explicitamente correção de desvios de código apontados em auditoria, sem alterar o corpo congelado da spec. |
| `negado` / `obsoleto` | **Pare.** Encerre sem alterações. |

---

## 3. Fluxo Operacional

### Subfase A — Pré-voo e Planejamento

1. **Localizar e ler a spec integral:** extrair `id`, `title`, `status`, `files`, `updated`, todos os `R-xx` com seus critérios e `Progresso: [n/total]`.
2. **Ler fontes da verdade e o escopo:** conforme `../_shared/project-intelligence.md`, ler `PROJECT_STANDARDS.md`, `AGENTS.md` e **todos os arquivos existentes listados em `files:`** antes de qualquer edição.
3. **Verificar aderência ao estado atual do repositório:** se o código divergir materialmente das premissas da spec, **pare**, documente a divergência e pergunte antes de prosseguir.
4. **Planejar sequência de execução:**
   - Para specs simples (≤ 5 arquivos, mesma camada): ordenar mentalmente as edições por dependência (tipos → dados/lib → UI → testes) e seguir para a Subfase B.
   - Para specs complexas (> 5 arquivos, múltiplas camadas ou migração de dados): estruturar um plano explícito antes de editar (`Ordem → Tarefa → R-xx → Arquivo(s) em files: → Verificação prevista`).

### Subfase B — Execução Escopada e Verificações

1. **Permanecer estritamente em `files:`:** se surgir necessidade de tocar arquivo fora da lista ou arquivo protegido, **pare** e reporte ao usuário antes de editar.
2. **Aplicar alterações com disciplina de domínio:** respeitar `PROJECT_STANDARDS.md` (idioma PT-BR na UI e inglês no código, tokens CSS `var(--token)`, dados reais sem conteúdo fictício, regras de segurança e reuso de componentes).
3. **Atualizar progresso na spec:** marcar `[x]` nos `R-xx` efetivamente entregues e atualizar `Progresso: [n/total]`. Nunca alterar o texto dos requisitos nem outras seções congeladas.
4. **Executar verificações previstas:**
   - Rodar `npm run check` (lint + typecheck) e `npm test` (Vitest), além de testes direcionados quando aplicável.
   - Se o ambiente não permitir executar um comando, registrar a limitação real — nunca simular saída.

### Subfase C — Fechamento e Evidências

Execute o fechamento **somente** quando todos os `R-xx` estiverem entregues. Ordem fixa:

1. **Produzir o bloco de evidências `T-NN`:** seguir integralmente `../_shared/evidence-contract.md` (um `T-NN` por `R-xx`, usando apenas resultados realmente observados nesta sessão).
2. **Gravar o bloco na spec:** inserir o bloco `## Testes da Spec — <SPEC-NNNN> — <título>` dentro de `## Testes`, estritamente entre `<!-- BEGIN AI STUDIO REPORT -->` e `<!-- END AI STUDIO REPORT -->`.
3. **Atualizar frontmatter da spec:** preencher `status: implementado`, `implemented_at`, `updated` e `commit` (quando houver SHA confirmado; caso contrário manter `commit: null` e registrar a pendência).
4. **Atualizar `docs/specs/INDEX.md`:** atualizar a linha da spec e os contadores no topo.
5. **Encerrar seguindo `AGENTS.md`:** abrir com a linha de pre-flight e finalizar com as quatro seções obrigatórias (`Spec solicitada`, `Arquivos alterados`, `Testes usados para validação`, `Sugestões`), recomendando a execução independente da **`spec-verifier`**.

Se algum passo de 1–4 não puder ser concluído, **não** altere o status para `implementado`; mantenha `aprovado` e reporte exatamente o que faltou.

---

## 4. Racionalizações Proibidas

| Desculpa | Realidade |
|---|---|
| "A spec já está em leitura, vou adiantar o código." | `em-leitura` não é `aprovado`. Pare e aguarde o gate humano. |
| "Vou ajustar rapidinho um arquivo vizinho fora de `files:`." | `files:` é o contrato de escopo. Peça autorização antes. |
| "Não há teste automatizado para R-04, vou omitir do relatório." | Emita `T-NN` com `Executado: não` e `Resultado: não-especificado`. |
| "O teste passou antes da última edição, vou reaproveitar." | Evidência válida exige execução **após** a última alteração de código. |
| "Vou corrigir um texto confuso no requisito R-02." | Corpo congelado após `aprovado`. Reporte a divergência ao humano. |

---

## 5. Checklist de Encerramento

- [ ] `PROJECT_STANDARDS.md`, `AGENTS.md` e todos os arquivos de `files:` lidos antes de editar.
- [ ] `status: aprovado` confirmado antes de qualquer alteração de código.
- [ ] Nenhuma edição fora de `files:` e nenhum arquivo protegido violado.
- [ ] Todos os `R-xx` entregues, marcados `[x]` e contador `Progresso` atualizado.
- [ ] `npm run check` e `npm test` executados (ou bloqueio real registrado).
- [ ] Bloco `T-NN` completo (100% dos `R-xx` cobertos) gravado entre os marcadores de `## Testes`.
- [ ] Frontmatter (`status`, `implemented_at`, `updated`, `commit`) e `docs/specs/INDEX.md` atualizados.
- [ ] Resposta final inclui pre-flight e as 4 seções obrigatórias de `AGENTS.md`.