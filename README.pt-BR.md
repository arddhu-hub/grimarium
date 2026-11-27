# Grimarium

Na versão 1.1, o slider redimensiona o mosaico nas duas dimensões e as miniaturas da lista. O menu **Exibir** reúne as opções Nomes/Tags/Descrição e permite escolher as colunas da lista, incluindo Tags, Anotação e Origem. Clique num cabeçalho para ordenar; clique novamente para inverter. Preferências e ordenação ficam salvas por biblioteca. A configuração de colunas não modifica os metadados das imagens.

Biblioteca local de imagens para Obsidian, baseada no [Grimorio](https://github.com/Dohkku/grimorio), de Frederick Andrade Pérez (Dohkku), que também inspira e é homenageado pelo projeto.

Organize referências visuais sem criar uma nota para cada imagem. Importe arquivos por arraste, colagem ou seleção; edite tags e anotações; alterne mosaico, grade e lista; conecte notas e use as imagens no Canvas. A imagem continua sendo um arquivo real no vault. O Grimorio não precisa estar aberto ou instalado.

## Instalação

Requer Obsidian desktop 1.15.1 ou superior. Plataforma conferida: Windows. A interface inicial é em português. Esta publicação no GitHub ainda não é uma inclusão no catálogo comunitário do Obsidian.

Baixe `main.js`, `manifest.json` e `styles.css` em [Releases](https://github.com/arddhu-hub/grimarium/releases), copie os três arquivos para `<vault>/.obsidian/plugins/grimarium/`, reabra o Obsidian e habilite **Grimarium** nos plugins comunitários. Execute **Grimarium: Criar biblioteca Grimarium**. O ID público é `grimarium`. Desative a instalação de desenvolvimento `arddhu-image-library` antes de ativar Grimarium; ambas registram a extensão `.imagelib`. Os documentos e imagens existentes não precisam ser modificados.

## Uso

- Selecione uma imagem para abrir prévia, estrelas, paleta, tags, anotação e informações na lateral.
- **Salvar** confirma os campos; tags também são gravadas com Enter, vírgula ou ao sair do campo.
- **Conectar** relaciona uma nota existente. **Inserir** copia `![[caminho/da/imagem]]` para colar na nota desejada.
- **Ver imagem** abre uma nova aba. **Abrir imagem** mostra uma ampliação: scroll amplia/reduz, arraste move e duplo clique ajusta novamente.
- **Criar Canvas** gera um Canvas nativo com a imagem.
- Clique no espaço vazio para limpar a seleção. Ao abrir uma nota, a lateral volta ao Sumário e às Propriedades anteriores.

As origens de página/pin e de arquivo de imagem são campos separados. Alguns sites não entregam esses dados ou bloqueiam downloads; o Grimarium não inventa informações ausentes nem usa a sessão autenticada do navegador.

## Preservação e limites

Catálogo `.imagelib` em JSON e imagens em `.assets` permanecem no vault após desinstalar. As pastas auxiliares ficam ocultas no explorador enquanto o plugin está ativo; há um comando para exibi-las. Faça backup do catálogo e das pastas de arquivos juntos, preservando os caminhos relativos à raiz do vault.

Use uma aba editável por catálogo. Renomear arquivos com o catálogo fechado não repara seus caminhos automaticamente. Tags e conexões em JSON não se integram automaticamente aos painéis Tags/Backlinks nativos. Coleções grandes ainda precisam de avaliação de desempenho. Não há editor de imagens, lixeira própria nem assistente genérico de importação do Grimorio nesta versão.

O [Grimorio Catalog](https://github.com/arddhu-hub/grimorio-catalog) foi descontinuado em favor do Grimarium. Seu histórico continua disponível. Veja [MIGRATION.md](MIGRATION.md) antes de migrar uma biblioteca antiga.

## Créditos

Projeto e manutenção: **Arddhu**. Toda codificação própria e adaptações foram realizadas pelo **OpenAI Codex sob direção de Arddhu**. O código original do Grimorio pertence a **Frederick Andrade Pérez (Dohkku)** e conserva seus créditos. Grimarium é um derivado sob **AGPL-3.0-only**, sem garantia; não é um produto oficial do Grimorio ou do Obsidian.

Documentação técnica, limitações e instruções de build no [README em inglês](README.md). Licença e procedência: [LICENSE.md](LICENSE.md) e [ATTRIBUTION.md](ATTRIBUTION.md).

O plugin enumera caminhos do vault para localizar catálogos/pastas auxiliares e listar as notas no botão Conectar; não transmite esses caminhos. Inserir e copiar uma cor escrevem na área de transferência somente por ação do usuário. Não usa APIs de leitura do clipboard. Os avisos completos de licença/créditos estão incorporados em main.js; o código-fonte correspondente está no repositório e nos arquivos de código-fonte da tag.
