# Créditos e licença

O ícone `src/icon.js` foi reutilizado do Grimorio Catalog (Arddhu), criado pelo OpenAI Codex sob direção de Arddhu, sob MIT. O aviso MIT original está em `ICON-LICENSE.txt`, incluído no pacote.

Projeto e manutenção pública: **Arddhu**.
A codificação própria e as adaptações até a versão 1.4.2 foram feitas pelo **OpenAI Codex sob direção de Arddhu**. As correções e a refatoração da versão 1.4.3 foram feitas pelo **Claude (Anthropic) sob direção de Arddhu**, sobre esse código. O cabeçalho de cada arquivo indica quem o escreveu e quem o modificou.

Base: [Grimorio](https://github.com/Dohkku/grimorio), copyright © 2026 **Frederick Andrade Pérez (Dohkku)**, AGPL versão 3. Este projeto derivado usa **AGPL-3.0-only**; o texto completo e o aviso original estão em LICENSE.md. Sem garantia. Não é produto oficial do Grimorio ou do Obsidian.

Referência fixada: Grimorio 0.1.22, commit `f27a3dc9ddb495029c0b9d28ae66778f3a3a638d`, consultado em 2026-11-27.

- `vendor/query.js`: extração de `app/qml/consulta.js`, função `trozos`; em 2026-11-27 foram acrescentados cabeçalho e exportação CommonJS pelo OpenAI Codex; em 2026-12-26 o arquivo foi reformatado pelo Claude, sem mudança de comportamento.
- `src/catalog.js::thumbSize`: porte da regra de dimensões de `crates/grimorio-core/src/image_ops.rs::make_thumb`, adaptado para Canvas e PNG com transparência.
- Formato de registros e separação entre original, metadados e derivados adaptados de `item.rs`, `import.rs` e `docs/FORMATO.md`. Não é um formato `.grimorio` compatível.

Não foram incorporados Qt, SQLite, crates Rust, codecs, extensão de navegador ou binários do Grimorio. Não há dependências npm de runtime. Obsidian fornece sua própria API; Node/Electron e APIs Web são fornecidos pelo host. Os avisos das dependências upstream continuam no checkout de referência; não são dependências deste pacote.

Grimarium mantém os avisos e a licença do upstream. O pacote público inclui fonte correspondente e scripts de build. A API do Obsidian é fornecida pelo host e não é redistribuída. A publicação no GitHub não implica aprovação no catálogo comunitário do Obsidian.

As dependências `yaml`, por Eemeli Aro (ISC), e `happy-dom`, por David Ortner (MIT), são apenas de desenvolvimento (testes); os avisos originais ficam em `node_modules` após `npm ci`. Elas não são incorporadas ao plugin distribuído, que usa o parser fornecido pelo Obsidian. As ilustrações e a interface fictícia de documentação foram geradas pelo OpenAI Codex sob direção de Arddhu e seguem a licença do repositório.
