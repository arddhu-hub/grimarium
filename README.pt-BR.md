# Grimarium

**Referências visuais para RPGs, livros e mundos, dentro do Obsidian.**

[English](README.md) · [Guia de uso](docs/GUIDE.pt-BR.md) · [Última versão](https://github.com/arddhu-hub/grimarium/releases/latest) · [Novidades](CHANGELOG.md)

Guarde imagens como arquivos reais do vault, organize um catálogo visual, desenvolva referências em notas Markdown, comente detalhes por recortes e monte pranchas no Canvas. **Notas de imagem são opcionais**: o plugin não cria uma nota para cada arquivo. Sem aplicativo externo, conta, assinatura de IA ou serviço pago.

![Biblioteca fictícia do Grimarium](docs/images/gallery.png)

*Demonstração fictícia capturada em navegador no Linux, com o código compilado do plugin em uma interface de testes. Não é uma captura do Obsidian instalado. Ilustrações e textos foram criados para a demonstração; nenhum dado de vault pessoal foi usado. [Como os prints foram feitos](docs/DEMO.md).*

## Novo na 1.4.3

Versão de segurança: catálogos ilegíveis nunca são sobrescritos, pastas renomeadas mantêm as imagens, arrastar uma imagem insere o original em vez da miniatura, e o painel não perde mais o que está sendo digitado. [Notas completas](docs/releases/1.4.3.pt-BR.md).

## Novidades da 1.4

Clique simples seleciona uma imagem; Ctrl/clique adiciona ou remove e Shift/clique seleciona um intervalo. Arraste a partir da área vazia para selecionar por retângulo. Digite uma tag na barra da seleção e pressione **Aplicar tags** ou Enter. As tags anteriores são mantidas, as notas anexadas são sincronizadas e um único Desfazer reverte a operação. Tags existentes aparecem nas sugestões; vírgulas permitem aplicar várias tags de uma vez.

![Tags em lote em uma demonstração fictícia](docs/images/batch-tags.png)

No zoom, use o botão direito e **Copiar imagem** para copiar os pixels da imagem exibida. O menu acompanha a imagem atual ao navegar.

## Da referência à criação

- **Biblioteca visual:** mosaico, grade e lista, busca, tags, anotação, estrelas e paleta.
- **Nota da imagem:** escrita livre com anotação e tags sincronizadas nos dois sentidos.
- **Detalhes comentados:** registre o detalhe que importa, na própria nota, mantendo o original.
- **Prancha de criação:** reúna imagens selecionadas, comentários, origens e notas num Canvas nativo.
- **Organização:** seleção múltipla, ações em lote, lixeira/restauração, versões, rotação, desfazer, duplicatas e integridade.
- **Uso nas notas:** copie o embed ou a imagem, conecte notas existentes e exporte por ZIP ou pasta do vault.

## Novidades da 1.3

Selecione uma imagem e use **Criar nota**. A anotação curta e as tags passam a ser editáveis tanto no painel quanto na nota; o restante do texto fica livre. Mudanças compatíveis são combinadas e conflitos preservam os dois lados para você escolher.

![Nota fictícia com anotação, desenvolvimento e detalhe](docs/images/note.png)

Use **Marcar detalhe** para selecionar uma área e acrescentá-la à nota com um comentário. Para reunir referências, selecione várias imagens e clique em **Prancha**.

![Recorte comentado em demonstração fictícia](docs/images/crop.png)

![Prancha fictícia em Canvas](docs/images/canvas.png)

[Passo a passo completo](docs/GUIDE.pt-BR.md) · [Histórico de versões](CHANGELOG.md)

## Instalar e começar

Requer **Obsidian desktop 1.15.1+**. Windows é a plataforma principal de teste nativo; os testes de navegador no Ubuntu não equivalem a validar todo o aplicativo no Linux ou macOS. A interface inicia em inglês; selecione **Settings → Grimarium → Interface language → Português** para usar a tradução. Nomes, tags e textos da biblioteca não são traduzidos automaticamente.

Use a listagem do Obsidian, quando disponível, ou baixe `main.js`, `manifest.json` e `styles.css` em [Releases](https://github.com/arddhu-hub/grimarium/releases). Coloque os três arquivos em `<vault>/.obsidian/plugins/grimarium/`, reabra e habilite Grimarium. Na paleta de comandos, execute **Grimarium: Criar biblioteca Grimarium** e importe as imagens.

O ID público é `grimarium`. Desative a instalação antiga de desenvolvimento `arddhu-image-library` antes de habilitar o plugin; ambas registram `.imagelib`. Catálogos existentes continuam compatíveis. [Grimorio Catalog](https://github.com/arddhu-hub/grimorio-catalog) foi descontinuado em favor do Grimarium; consulte [MIGRATION.md](MIGRATION.md).

## Dados, limites e privacidade

O catálogo é JSON `.imagelib`; imagens e miniaturas são arquivos comuns; as notas opcionais são Markdown e as pranchas são Canvas. Desinstalar não apaga nada disso. Faça backup de catálogos, notas e assets juntos, preservando caminhos relativos ao vault. Pastas antigas podem continuar sendo usadas após mover catálogos.

A sincronização cuida apenas da anotação delimitada e das tags YAML. Preserve o título da seção Anotação e o identificador da imagem. Tags válidas em notas entram no índice nativo; tags e vínculos apenas no JSON não alimentam Tags/Backlinks automaticamente. Cartões de texto no Canvas são cópias do momento da criação, sem sincronização posterior.

Desfazer guarda até 20 operações da sessão e preserva arquivos criados. A lixeira não apaga arquivos físicos. A exportação copia as imagens ativas, com JSON opcional; não inclui como arquivos as notas, recortes ou versões inativas. Fontes da web podem omitir dados ou bloquear downloads, e duplicatas são verificadas por conteúdo exato, sem busca por semelhança visual. Use uma aba editável por catálogo.

O plugin usa as APIs do vault para ler/gravar e não importa `fs` no arquivo distribuído. Copiar imagem, embed, origem e cor escreve na área de transferência por ação explícita. Não há leitura do clipboard fora dos eventos de colagem. Rede é usada em importações de URL solicitadas. [Guia e recuperação](docs/GUIDE.pt-BR.md) · [Formato](FORMAT.md) · [Validação](VALIDATION.md).

## Desenvolvimento e créditos

Build e testes: `npm ci --ignore-scripts`, `npm run build`, `npm test`. Não há dependência npm de runtime; `yaml` e `happy-dom` são apenas de desenvolvimento, para testes. A suíte em `tests/obsidian` executa o plugin em um Obsidian instalado no Linux. As capturas Linux fictícias são reproduzíveis pelos scripts em `tools/` e não substituem testes no Obsidian instalado.

Projeto e manutenção: **Arddhu**. Codificação própria e adaptações pelo **OpenAI Codex** e, a partir da 1.4.3, também pelo **Claude (Anthropic)**, sob direção de Arddhu. Baseado em partes do [Grimorio](https://github.com/Dohkku/grimorio), de **Frederick Andrade Pérez (Dohkku)**, que inspira e é homenageado pelo projeto.

**AGPL-3.0-only**, sem garantia. Autoria original e avisos de dependências foram preservados. Não é um produto oficial do Grimorio ou do Obsidian. [Licença](LICENSE.md) · [Procedência](ATTRIBUTION.md) · [Ícone](ICON-LICENSE.txt).

As notas anexadas aparecem como filhas expansíveis da biblioteca no explorador. Os arquivos Markdown continuam reais e mantêm seus vínculos. Use **Marcar detalhe** para selecionar uma área com comentário, preservando o original.

## Problemas e sugestões

[Relatar um problema](https://github.com/arddhu-hub/grimarium/issues/new?template=bug_report.md) ou [sugerir uma melhoria](https://github.com/arddhu-hub/grimarium/issues/new?template=feature_request.md). Pode escrever em português. O [levantamento público datado](docs/RECEPTION-2026-12-26.md) registra as fontes consultadas, distinguindo páginas de apresentação de relatos de uso.
