# Capacidade Compartilhada: Contrato de Evidências e Rastreabilidade

**Papel:** fonte única de verdade para o registro de evidências técnicas, formato dos blocos `T-NN`, vocabulário controlado e separação entre evidência relatada e evidência verificada.
**Produtor:** `spec-implementation` (na etapa de fechamento).
**Consumidor/Auditor:** `spec-verifier` (na auditoria pós-execução).
**Limite:** consolida apenas resultados observáveis produzidos pelo trabalho real — nunca inventa execução, cobertura ou aprovação.

---

## Sumário

1. [Separação de Camadas (Princípio do Não-Autor)](#1-separação-de-camadas-princípio-do-não-autor)
2. [Localização e Regra Append-Only](#2-localização-e-regra-append-only)
3. [Formato Canônico dos Blocos `T-NN`](#3-formato-canônico-dos-blocos-t-nn)
4. [Vocabulário Controlado](#4-vocabulário-controlado)
5. [Cadeia de Rastreabilidade](#5-cadeia-de-rastreabilidade)
6. [Regras de Honestidade e Sinais de Alerta](#6-regras-de-honestidade-e-sinais-de-alerta)

---

## 1. Separação de Camadas (Princípio do Não-Autor)

O sistema distingue estritamente **três camadas** que nunca podem ser misturadas:

| Camada | Onde vive | O que define | O que NÃO define |
|---|---|---|---|
| **Spec** | `docs/specs/entries/SPEC-NNNN-slug.md` (corpo + frontmatter) | Requisitos (`R-xx`) e critérios de aceitação observáveis | Comandos exatos executados ou resultado final de auditoria |
| **Evidência Relatada (`T-NN`)** | Seção `## Testes` da própria spec (entre marcadores) | O que o executor rodou e observou durante a implementação (`RELATADO`) | Certificação independente (`PASSOU` de auditoria) |
| **Auditoria Independente** | `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md` | Verificação pós-execução contra código real e reexecução independente (`PASSOU` / `FALHOU`) | Alteração de requisitos ou edição de código |

**Regra dura:** o valor `passou` (minúsculo) dentro de um bloco `T-NN` representa apenas o resultado **relatado** pelo executor. Na auditoria (`spec-verifier`), esse dado tem status máximo de `RELATADO` e **só se torna `PASSOU`** (maiúsculo) se for reexecutado e observado na sessão de auditoria.

---

## 2. Localização e Regra Append-Only

- O relatório de evidências de execução vive **exclusivamente** na seção `## Testes` da spec em `docs/specs/entries/SPEC-NNNN-slug.md`, entre os marcadores do template:
  ```markdown
  <!-- BEGIN AI STUDIO REPORT -->
  ...
  <!-- END AI STUDIO REPORT -->
  ```
  *(Os marcadores mantêm o identificador histórico do template por compatibilidade com specs existentes; qualquer ambiente ou agente compatível escreve dentro deles.)*
- **Seção vazia antes de `implementado`:** enquanto a spec estiver em `rascunho`, `em-leitura` ou `aprovado`, o espaço entre os marcadores deve permanecer vazio.
- **Append-only:** após gravado, um bloco `T-NN` não deve ser editado manualmente para "maquiar" erros. Se uma nova rodada de implementação/correção acontecer, gere um novo bloco completo e íntegro substituindo integralmente o conteúdo entre os marcadores (ou registre a nova rodada preservando rastreabilidade no histórico de revisões).
- **Sem relatório avulso no chat:** texto solto na conversa não substitui o bloco persistido na seção `## Testes`.

---

## 3. Formato Canônico dos Blocos `T-NN`

Produza um único bloco Markdown com o formato abaixo:

```markdown
## Testes da Spec — <SPEC-NNNN> — <título>

### T-01 — <título curto da verificação>

- **Requisito:** R-01
- **Tipo:** unit | integration | build | lint | manual
- **Executado:** sim | não | parcial
- **Comando:** `<comando exato, ou — quando manual/não executado>`
- **Resultado:** passou | falhou | parcial | inconclusivo | não-especificado | não-aplicável
- **Evidência:** <arquivo, símbolo, contagem ou trecho real de saída observada>
- **Erro:** <mensagem resumida até 200 caracteres — incluir apenas quando Resultado=falhou>
- **Observações:** <opcional, uma linha objetiva>
```

### Regras do formato

1. Numeração sequencial começando em `T-01` (`T-01`, `T-02`, ...).
2. **Cobertura completa de `R-xx`:** todo requisito da spec precisa aparecer referenciado em pelo menos um `T-NN`. Se um requisito não possui teste viável no ambiente, emita o bloco com `Executado: não`, `Resultado: não-especificado` e explique o motivo em `Evidência` ou `Observações`.
3. `Comando` deve mostrar o comando **exatamente** como foi executado (ex.: `npm run check`, `npm test -- src/lib/foo.test.ts`), ou `—` quando manual ou não executado.
4. `Erro` aparece **apenas** quando `Resultado: falhou` (máximo 200 caracteres).
5. Texto limpo: sem emojis, sem marcações de cor, sem floreios.

---

## 4. Vocabulário Controlado

Use exatamente os valores abaixo. Não invente termos paralelos.

### 4.1 Campos do bloco `T-NN` (produzidos por `spec-implementation`)

| Campo | Valores permitidos |
|---|---|
| `Tipo` | `unit` · `integration` · `build` · `lint` · `manual` |
| `Executado` | `sim` · `não` · `parcial` |
| `Resultado` | `passou` · `falhou` · `parcial` · `inconclusivo` · `não-especificado` · `não-aplicável` |

### 4.2 Estados de auditoria por requisito (usados por `spec-verifier`)

| Estado | Significado |
|---|---|
| `ATENDIDO` | Evidência concreta suficiente no código inspecionado de que o requisito e seu critério foram cumpridos. |
| `PARCIAL` | Parte implementada, mas um ou mais critérios do `R-xx` faltam. |
| `NÃO ATENDIDO` | Busca abrangente no escopo relevante com ausência evidenciada (nunca usar apenas por falha de ferramenta). |
| `DIVERGENTE` | A implementação contradiz materialmente o requisito ou alguma restrição da spec. |
| `INCONCLUSIVO` | Evidência insuficiente para decidir (diff truncado, arquivo inacessível, spec ambígua). |

### 4.3 Estados de verificação de testes (usados por `spec-verifier`)

| Estado | Significado |
|---|---|
| `PASSOU` | Reexecutado **na sessão de auditoria** com resultado positivo observado. |
| `FALHOU` | Reexecutado **na sessão de auditoria** com resultado negativo observado. |
| `RELATADO` | Consta no bloco `T-NN` da spec como executado, sem reexecução independente nesta sessão. |
| `NÃO EXECUTADO` | Existe comando ou método identificável, mas não foi executado na sessão de auditoria. |
| `NÃO ESPECIFICADO` | Requisito sem método de verificação definido e sem `T-NN` válido. |
| `INDISPONÍVEL` | Ambiente, ferramenta ou dependência ausente para executar o comando. |
| `NÃO APLICÁVEL` | Não se aplica ao requisito, com justificativa explícita. |
| `INCONCLUSIVO` | Execução ou saída não permitiu concluir aprovação ou falha. |

---

## 5. Cadeia de Rastreabilidade

Toda auditoria deve preservar a cadeia ponta a ponta:

```text
R-xx (requisito + critério)
  → arquivo(s) e símbolo(s) modificados
    → T-NN na seção ## Testes (evidência relatada)
      → verificação independente na auditoria (quando executável)
        → status final do requisito + justificativa
```

---

## 6. Regras de Honestidade e Sinais de Alerta

**Pare imediatamente se estiver prestes a:**
- Registrar um `Comando` que não foi executado nesta sessão.
- Converter `inconclusivo` ou `não-especificado` em `passou` por inferência.
- Omitir um `R-xx` da seção `## Testes` por não haver teste automatizado.
- Promover `passou` (relato) para `PASSOU` (auditoria) sem reexecução real.
- Reutilizar resultado de execução anterior à última edição do código.
- Misturar contagens de `RELATADO` e `PASSOU` na mesma métrica de cobertura.
