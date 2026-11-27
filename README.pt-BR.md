# Grimarium

Na versão 1.2, Nomes/Tags/Descrição aparecem no mosaico e na grade; **Exibir** configura somente as colunas da lista. O slider redimensiona miniaturas e os cabeçalhos da lista permitem ordenar. Preferências ficam salvas por biblioteca.

Biblioteca local de imagens para Obsidian, baseada no [Grimorio](https://github.com/Dohkku/grimorio), de Frederick Andrade Pérez (Dohkku), que também inspira e é homenageado pelo projeto.

Organize referências visuais sem criar uma nota para cada imagem. Importe arquivos por arraste, colagem ou seleção; edite tags e anotações; alterne mosaico, grade e lista; conecte notas e use as imagens no Canvas. A imagem continua sendo um arquivo real no vault. O Grimorio não precisa estar aberto ou instalado.

## Instalação

Requer Obsidian desktop 1.15.1 ou superior. Plataforma conferida: Windows. A interface inicial é em português. Esta publicação no GitHub ainda não é uma inclusão no catálogo comunitário do Obsidian.

Baixe `main.js`, `manifest.json` e `styles.css` em [Releases](https://github.com/arddhu-hub/grimarium/releases), copie os três arquivos para `<vault>/.obsidian/plugins/grimarium/`, reabra o Obsidian e habilite **Grimarium** nos plugins comunitários. Execute **Grimarium: Criar biblioteca Grimarium**. O ID público é `grimarium`. Desative a instalação de desenvolvimento `arddhu-image-library` antes de ativar Grimarium; ambas registram a extensão `.imagelib`. Os documentos e imagens existentes não precisam ser modificados.

## Uso

- Selecione uma imagem para abrir prévia, estrelas, paleta, tags, anotação e informações na lateral.
- Os campos salvam automaticamente ao concluir a edição/sair do campo; tags também aceitam Enter e vírgula. O botão Salvar foi removido.
- **Conectar** relaciona uma nota existente. **Inserir** copia `![[caminho/da/imagem]]` para colar na nota desejada.
- **Ver imagem** abre uma nova aba. **Abrir imagem** mostra uma ampliação: scroll amplia/reduz, arraste move e duplo clique ajusta novamente.
- **Criar Canvas** gera um Canvas nativo com a imagem.
- Clique na prévia lateral ou dê duplo clique na galeria para abrir o zoom. No zoom, use ←/→ ou os botões para navegar; Esc fecha.
- **Copiar origem** prioriza a página/pin e usa a URL da imagem como alternativa. **Copiar imagem** copia a imagem para outros aplicativos. **Mostrar pasta** abre o explorador com o arquivo selecionado.
- Ctrl/clique alterna seleção e Shift/clique seleciona um intervalo na ordem visível. A barra da seleção oferece tags, mover, exportar e lixeira. O botão direito reúne ações individuais e em lote, incluindo remover tags.
- **Biblioteca** abre Lixeira, Desfazer, Verificar integridade e Detectar duplicatas. A lixeira permite restaurar registros e preserva os arquivos físicos.
- **Nova versão** aceita um arquivo do computador ou do vault. Girar cria uma versão PNG; o original permanece disponível no painel Versões. Escolher uma versão muda a imagem ativa do registro, sem alterar arquivos já inseridos em notas.
- Mover transfere registros e metadados entre bibliotecas do mesmo vault, mantendo os caminhos dos arquivos para preservar notas e Canvas.
- Exportar permite baixar um ZIP ou copiar as imagens ativas selecionadas para uma nova subpasta dentro do vault, com JSON de metadados opcional. Versões inativas não são copiadas.
- Clique no espaço vazio para limpar a seleção. Ao abrir uma nota, a lateral volta ao Sumário e às Propriedades anteriores.

As origens de página/pin e de arquivo de imagem são campos separados. Alguns sites não entregam esses dados ou bloqueiam downloads; o Grimarium não inventa informações ausentes nem usa a sessão autenticada do navegador.

## Preservação e limites

Catálogo `.imagelib` em JSON e imagens em `.assets` permanecem no vault após desinstalar. As pastas auxiliares ficam ocultas no explorador enquanto o plugin está ativo; há um comando para exibi-las. Faça backup do catálogo e das pastas de arquivos juntos, preservando os caminhos relativos à raiz do vault.

Use uma aba editável por catálogo. Renomear arquivos com o catálogo fechado não repara seus caminhos automaticamente. Tags e conexões em JSON não se integram automaticamente aos painéis Tags/Backlinks nativos. Coleções grandes ainda precisam de avaliação de desempenho. Não há editor completo de imagens nem assistente genérico de importação do Grimorio. Desfazer guarda até 20 operações na sessão atual e preserva arquivos criados por importações/versões. Mudanças de conteúdo externas podem impedir o desfazer para evitar sobrescrita. Rotação de GIF animado gera uma versão estática; o original animado permanece intacto. A detecção de duplicatas compara bytes, não semelhança visual. A relocalização corrige referências do catálogo, sem reescrever notas ou Canvas arbitrários.

O [Grimorio Catalog](https://github.com/arddhu-hub/grimorio-catalog) foi descontinuado em favor do Grimarium. Seu histórico continua disponível. Veja [MIGRATION.md](MIGRATION.md) antes de migrar uma biblioteca antiga.

## Créditos

Projeto e manutenção: **Arddhu**. Toda codificação própria e adaptações foram realizadas pelo **OpenAI Codex sob direção de Arddhu**. O código original do Grimorio pertence a **Frederick Andrade Pérez (Dohkku)** e conserva seus créditos. Grimarium é um derivado sob **AGPL-3.0-only**, sem garantia; não é um produto oficial do Grimorio ou do Obsidian.

Documentação técnica, limitações e instruções de build no [README em inglês](README.md). Licença e procedência: [LICENSE.md](LICENSE.md) e [ATTRIBUTION.md](ATTRIBUTION.md).

O plugin enumera caminhos do vault para localizar catálogos/pastas auxiliares e listar as notas no botão Conectar; não transmite esses caminhos. Inserir, copiar origem, copiar imagem e copiar uma cor escrevem na área de transferência somente por ação do usuário. A exportação em pasta usa somente a API do Obsidian, dentro do vault; para levar as imagens a outro local, baixe o ZIP. O plugin não importa o módulo de arquivos do Node; Mostrar pasta usa o explorador do sistema. Não usa APIs de leitura do clipboard. Os avisos completos de licença/créditos estão incorporados em main.js; o código-fonte correspondente está no repositório e nos arquivos de código-fonte da tag.
