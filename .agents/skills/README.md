# Camada de Skills — Desenvolvimento Orientado por SPEC (MiningPoint)

Esta pasta organiza a arquitetura de skills do repositório MiningPoint sob um modelo **orientado por SPEC**, **agnóstico de ferramenta** e **sem duplicação de regras**.

## 1. Arquitetura em 3 Camadas

```text
CAMADA A — GOVERNANÇA (Regras e Gates — não são Skills)
├── PROJECT_STANDARDS.md          (camada de domínio — prevalece sobre AGENTS.md)
├── AGENTS.md                     (camada de processo)
├── docs/specs/_meta/README.md    (manual oficial do fluxo de specs)
└── [GATE HUMANO] SPEC Approval   (única autoridade para em-leitura → aprovado)

CAMADA B — 5 SKILLS INDEPENDENTES (Ciclo de Vida com Gatilhos Exclusivos)
01 · DEFINIÇÃO
├── spec-definition               (Subfase A: Análise de Intenção → Gate → Subfase B: SPEC inicial)
├── spec-reviewer                 (Auditoria pré-execução → parecer em docs/specs/reviews/)
└── spec-fixer                    (Consome parecer → corrige SPEC → reenvia para revisão)
        │
        ▼ [GATE HUMANO: aprovação e congelamento do corpo da SPEC]
02 · EXECUÇÃO
└── spec-implementation           (Subfase A: Planejamento → Subfase B: Código → Subfase C: Relato T-NN)
        │
        ▼
03 · COMPROVAÇÃO
└── spec-verifier                 (Auditoria pós-execução independente → relatório em docs/specs/audits/)

CAMADA C — 3 CAPACIDADES COMPARTILHADAS (_shared/)
├── _shared/project-intelligence.md   (contexto técnico e protocolo transversal de investigação)
├── _shared/evidence-contract.md      (formato T-NN, vocabulário controlado, RELATADO vs PASSOU)
└── _shared/spec-lifecycle-rules.md   (estados, imutabilidade, permissões de escrita, retorno pós-auditoria)
```

## 2. Matriz Rastreável de Responsabilidades

| Skill / Gate | Fase | Tarefa principal | Entrega | Não deve assumir |
|---|---|---|---|---|
| `spec-definition` | 01 · Definição | Esclarecer intenção e redigir SPEC | Intenção confirmada → `SPEC-NNNN` em `rascunho` | Criar requisitos presumidos; revisar ou aprovar a própria SPEC; editar código |
| `spec-reviewer` | 01 · Definição | Auditar SPEC pré-execução | Parecer em `docs/specs/reviews/SPEC-NNNN-review.md` | Editar a SPEC; aprovar; auditar código já implementado |
| `spec-fixer` | 01 · Definição | Aplicar correções do parecer na SPEC | SPEC corrigida + relatório de correções/fallbacks | Inventar achados; ampliar escopo sem autorização; transitar para `aprovado` |
| **SPEC Approval** *(Gate)* | Governança | Formalizar autorização humana | Transição `em-leitura → aprovado` (corpo congelado) | Nunca executada automaticamente por nenhuma skill |
| `spec-implementation` | 02 · Execução | Planejar, implementar e relatar evidências | Alterações em `files:` + checks + bloco `T-NN` (`RELATADO`) | Executar sem `aprovado`; criar SPEC; sair de `files:`; promover `RELATADO` a `PASSOU` |
| `spec-verifier` | 03 · Comprovação | Auditar implementação contra SPEC | Auditoria em `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md` | Implementar ou corrigir código/SPEC; editar `## Testes`; aceitar relatório só no chat |

## 3. Como as Capacidades Compartilhadas Evitam Duplicação

- **`_shared/project-intelligence.md`** é consultada por todas as 5 skills para ler as fontes da verdade na ordem correta e investigar o codebase real antes de propor, revisar, planejar, implementar ou auditar.
- **`_shared/evidence-contract.md`** unifica a produção de evidências (`spec-implementation`) e o consumo/auditoria (`spec-verifier`) sob um único esquema `T-NN` e vocabulário controlado.
- **`_shared/spec-lifecycle-rules.md`** centraliza a máquina de estados, o congelamento do corpo da SPEC, as permissões de escrita por skill e o fluxo de retorno quando uma auditoria encontra desvios.

## 4. Princípios de Design desta Camada

1. **Princípio do Não-Autor:** quem escreve a SPEC não a revisa formalmente; quem implementa o código não o certifica como `PASSOU` na auditoria.
2. **Agnosticismo de Ferramenta:** nenhuma skill depende de IDE, extensão ou plataforma específica. Cada skill declara o que precisa ler, executar ou gravar, e registra limitações quando o ambiente atual não oferece determinada capacidade.
3. **Progressive Disclosure:** cada `SKILL.md` mantém apenas fluxo operacional, gates e limites (alvo ≤ 300 linhas). Tabelas longas, checklists detalhados e templates ficam em `_shared/` ou `references/` (máximo 1 nível de profundidade).
4. **Roteamento Sem Colisão:** cada skill possui gatilhos positivos e negativos explícitos no frontmatter YAML, garantindo que apenas uma skill responda a cada fase do trabalho.
