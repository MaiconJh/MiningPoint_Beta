# Checks Duros — Derivados de PROJECT_STANDARDS.md e AGENTS.md

Carregue este arquivo **somente** ao executar o **Eixo C (Normas duras)** da skill `spec-reviewer`.

Cada check recebe exatamente um estado: `CONFORME` · `VIOLADO` · `NÃO APLICÁVEL` · `INCONCLUSIVO`.

**Regra de evidência:** todo achado `VIOLADO` deve citar a linha ou seção da spec que viola e a regra exata do arquivo-fonte. Sem evidência, o achado é inválido e não deve ser emitido.

---

## Sumário

- [C-01 — Escopo: mais de 5 arquivos](#c-01--escopo-mais-de-5-arquivos)
- [C-02 — Escopo: arquivos não nomeados](#c-02--escopo-arquivos-não-nomeados)
- [C-03 — Dados: termos proibidos](#c-03--dados-termos-proibidos)
- [C-04 — Idioma: strings visíveis em inglês](#c-04--idioma-strings-visíveis-em-inglês)
- [C-05 — Estilo: utilitários de cor Tailwind](#c-05--estilo-utilitários-de-cor-tailwind)
- [C-06 — Estilo: cores literais sem TOKEN-EXCEPTION](#c-06--estilo-cores-literais-sem-token-exception)
- [C-07 — Firebase: auth não-Google](#c-07--firebase-auth-não-google)
- [C-08 — Firebase: coleção sem regra explícita](#c-08--firebase-coleção-sem-regra-explícita)
- [C-09 — Schema: nomenclatura de coleção/campo](#c-09--schema-nomenclatura-de-coleçãocampo)
- [C-10 — Plataforma: arquivo protegido](#c-10--plataforma-arquivo-protegido)
- [C-11 — Segredos: chave no cliente](#c-11--segredos-chave-no-cliente)
- [C-12 — Derivação: isStaff ou effectivePermissions editados à mão](#c-12--derivação-isstaff-ou-effectivepermissions-editados-à-mão)
- [C-13 — Ícones: SVG sem sanitização](#c-13--ícones-svg-sem-sanitização)
- [C-14 — Chip: classes CSS por variante](#c-14--chip-classes-css-por-variante)
- [C-15 — Motion: efeito fora de superfície permitida](#c-15--motion-efeito-fora-de-superfície-permitida)
- [Tabela-resumo](#tabela-resumo)

---

## C-01 — Escopo: mais de 5 arquivos

- **Fonte:** `AGENTS.md` §Scope / `PROJECT_STANDARDS.md` §Scope
- **Verificar:** `files:` do frontmatter lista mais de 5 arquivos?
- **Violação:** Lista > 5 arquivos sem seção explícita de justificativa/aprovação de escopo.
- **NÃO APLICÁVEL:** quando a spec lista ≤ 5 arquivos.

## C-02 — Escopo: arquivos não nomeados

- **Fonte:** `AGENTS.md` §Scope
- **Verificar:** O corpo descreve mudanças em arquivos ausentes de `files:`?
- **Violação:** O corpo exige criar ou alterar um arquivo que não consta em `files:`.
- **NÃO APLICÁVEL:** quando toda alteração descrita está refletida em `files:`.

## C-03 — Dados: termos proibidos

- **Fonte:** `AGENTS.md` §Non-negotiable / `PROJECT_STANDARDS.md` §Content
- **Verificar:** A spec propõe strings visíveis ou dados com termos proibidos (`mock`, `fake`, `dummy`, `sample`, `placeholder`, `TODO`, `lorem`, "em breve", "demonstração", "prévia", "fictício", "simulado", "conteúdo de demonstração")?
- **Violação:** Qualquer ocorrência em texto que descreva comportamento visível ou dado renderizado (comentários técnicos explicando decisões são permitidos).
- **NÃO APLICÁVEL:** quando a spec não define UI nem dados renderizados.

## C-04 — Idioma: strings visíveis em inglês

- **Fonte:** `PROJECT_STANDARDS.md` §Language
- **Verificar:** A spec determina strings visíveis (`label`, `aria-label`, `alt`, `title`, texto de tela) em inglês?
- **Violação:** Qualquer `R-xx` que exija texto visível ao usuário em inglês.
- **NÃO APLICÁVEL:** quando a spec não define strings visíveis.

## C-05 — Estilo: utilitários de cor Tailwind

- **Fonte:** `PROJECT_STANDARDS.md` §Styling
- **Verificar:** A spec propõe utilitários de cor do Tailwind (`bg-slate-900`, `text-blue-500`, etc.)?
- **Violação:** Qualquer menção a utilitário de cor do Tailwind no lugar de `var(--token)`.
- **NÃO APLICÁVEL:** quando a spec não trata de estilização.

## C-06 — Estilo: cores literais sem TOKEN-EXCEPTION

- **Fonte:** `PROJECT_STANDARDS.md` §Styling
- **Verificar:** A spec propõe cor literal (`white`, `#fff`, `rgb(...)`, `hsl(...)`) sem declarar `TOKEN-EXCEPTION` registrada?
- **Violação:** Cor literal proposta sem exceção declarada e justificada.
- **NÃO APLICÁVEL:** quando a spec não menciona cores.

## C-07 — Firebase: auth não-Google

- **Fonte:** `PROJECT_STANDARDS.md` §Firebase
- **Verificar:** A spec propõe e-mail/senha, magic link ou autenticação anônima?
- **Violação:** Qualquer provedor diferente de Google.
- **NÃO APLICÁVEL:** quando a spec não toca autenticação.

## C-08 — Firebase: coleção sem regra explícita

- **Fonte:** `PROJECT_STANDARDS.md` §Firebase / §Ban Semantics & Security Rules
- **Verificar:** A spec cria ou modifica coleção do Firestore sem definir regras explícitas de leitura e escrita (incluindo proteção contra usuário banido)?
- **Violação:** Nova coleção sem regra ou alteração de regra sem explicitar `read`/`write`.
- **NÃO APLICÁVEL:** quando a spec não toca Firestore.

## C-09 — Schema: nomenclatura de coleção/campo

- **Fonte:** `PROJECT_STANDARDS.md` §Firebase
- **Verificar:** Coleções seguem plural em inglês minúsculo (ou `camelCase` composto) e campos seguem `camelCase` em inglês?
- **Violação:** Coleção em português/singular/PascalCase ou campo em `snake_case`/PascalCase.
- **NÃO APLICÁVEL:** quando a spec não define schema.

## C-10 — Plataforma: arquivo protegido

- **Fonte:** `AGENTS.md` §Non-negotiable
- **Verificar:** A spec inclui em `files:` algum arquivo protegido (`vite.config.ts`, `eslint.config.js`, `package.json`, `metadata.json`, `firestore.rules` ou tokens de cor no CSS global)?
- **Violação:** Arquivo protegido no escopo sem justificativa explícita de exceção.
- **NÃO APLICÁVEL:** quando nenhum arquivo protegido aparece em `files:`.

## C-11 — Segredos: chave no cliente

- **Fonte:** `AGENTS.md` §Non-negotiable
- **Verificar:** A spec propõe expor segredo em `VITE_*`, `import.meta.env`, `src/` ou UI de entrada de chave?
- **Violação:** Qualquer exposição de segredo no cliente.
- **NÃO APLICÁVEL:** quando a spec não toca segredos ou chaves.

## C-12 — Derivação: isStaff ou effectivePermissions editados à mão

- **Fonte:** `PROJECT_STANDARDS.md` §Firestore schema
- **Verificar:** A spec propõe gravar diretamente `isStaff` ou `effectivePermissions` fora da derivação de grupos?
- **Violação:** Qualquer `R-xx` que determine escrita manual nesses campos derivados.
- **NÃO APLICÁVEL:** quando a spec não toca grupos ou permissões.

## C-13 — Ícones: SVG sem sanitização

- **Fonte:** `PROJECT_STANDARDS.md` §Badges & Icons
- **Verificar:** A spec aceita SVG customizado sem passar por `src/lib/svgSanitizer.ts`?
- **Violação:** Fluxo de SVG customizado que ignora o sanitizador.
- **NÃO APLICÁVEL:** quando a spec não toca ícones.

## C-14 — Chip: classes CSS por variante

- **Fonte:** `PROJECT_STANDARDS.md` §Chip system
- **Verificar:** A spec propõe classes CSS por variante de chip em vez do componente único `<Chip>`?
- **Violação:** Criação de classes CSS paralelas por variante de chip.
- **NÃO APLICÁVEL:** quando a spec não toca chips, grupos ou títulos.

## C-15 — Motion: efeito fora de superfície permitida

- **Fonte:** `PROJECT_STANDARDS.md` §Effect Stack / §Chip system
- **Verificar:** A spec propõe efeitos visuais (`tilt`, `spotlight`, `holo`, `aurora`, `prism`, `shimmer`, `neon`, `ember`) fora de `<EffectSurface>`, chips ou banners?
- **Violação:** Efeito visual proposto em superfície não permitida.
- **NÃO APLICÁVEL:** quando a spec não toca efeitos visuais.

---

## Tabela-resumo

| ID | Check | Fonte | Bloqueante? |
|---|---|---|---|
| C-01 | Escopo > 5 arquivos | `AGENTS.md` §Scope | Sim |
| C-02 | Arquivos não nomeados | `AGENTS.md` §Scope | Sim |
| C-03 | Termos proibidos | `AGENTS.md` §Non-negotiable | Sim |
| C-04 | Strings visíveis em inglês | `PROJECT_STANDARDS.md` §Language | Sim |
| C-05 | Utilitário de cor Tailwind | `PROJECT_STANDARDS.md` §Styling | Sim |
| C-06 | Cor literal sem exceção | `PROJECT_STANDARDS.md` §Styling | Sim |
| C-07 | Auth não-Google | `PROJECT_STANDARDS.md` §Firebase | Sim |
| C-08 | Coleção sem regra | `PROJECT_STANDARDS.md` §Firebase | Sim |
| C-09 | Nomenclatura de schema | `PROJECT_STANDARDS.md` §Firebase | Sim |
| C-10 | Arquivo protegido | `AGENTS.md` §Non-negotiable | Sim |
| C-11 | Segredo no cliente | `AGENTS.md` §Non-negotiable | Sim |
| C-12 | Derivação editada à mão | `PROJECT_STANDARDS.md` §Firestore schema | Sim |
| C-13 | SVG sem sanitização | `PROJECT_STANDARDS.md` §Badges & Icons | Sim |
| C-14 | Chip por variante | `PROJECT_STANDARDS.md` §Chip system | Sim |
| C-15 | Motion fora de superfície | `PROJECT_STANDARDS.md` §Effect Stack | Sim |
