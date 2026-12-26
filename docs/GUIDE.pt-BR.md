# Guia do Grimarium

[English](GUIDE.md) · [Início](../README.pt-BR.md) · [Formato dos dados](../FORMAT.md) · [Histórico de versões](../CHANGELOG.md)

Grimarium é uma biblioteca visual local para desenvolver personagens, lugares, objetos e mundos. Imagens são arquivos reais do vault; a biblioteca é um documento `.imagelib`. Notas Markdown são opcionais, criadas quando você precisa desenvolver uma referência.

As imagens deste guia foram capturadas no Chromium em Ubuntu, usando o plugin em uma interface fictícia de testes. **Não são capturas do Obsidian instalado.** Textos e ilustrações foram criados para a demonstração; nenhum vault pessoal foi usado. [Como reproduzir](DEMO.md).

## Começar uma biblioteca

O idioma padrão é inglês. Para seguir os nomes de botões em português deste guia, escolha **Settings → Grimarium → Interface language → Português**. A escolha fica salva e não traduz seus dados. As capturas de divulgação ficam em inglês em ambos os guias.

1. Ative Grimarium nos plugins comunitários. Requer Obsidian desktop 1.15.1 ou superior.
2. Execute **Grimarium: Criar biblioteca Grimarium** pela paleta de comandos ou use o ícone do plugin.
3. Importe PNG, JPEG, WebP, GIF ou BMP pelo botão, arrastando arquivos ou colando uma imagem na área da biblioteca.
4. Clique numa imagem para abrir o painel e as ações. Nome, anotação, estrelas e tags salvam ao concluir a edição. Tags também aceitam Enter e vírgula.

![Biblioteca fictícia com imagens e painel de edição](images/gallery.png)

Mosaico preserva as proporções e encaixa as fileiras. Grade usa cartões uniformes. Lista oferece colunas configuráveis em **Exibir**, com cabeçalhos clicáveis para ordenar. O slider redimensiona as miniaturas. Nomes, Tags e Descrição ficam nos modos Mosaico e Grade.

## Criar uma nota da imagem

No painel de ações, clique em **Criar nota**. Confira o caminho proposto (`<catálogo>.notes/Nome.md`) e confirme. Se o nome da imagem for um hash, a sugestão usa Referência de imagem e até duas tags. Se o nome já existir, o plugin usa um sufixo numérico; não substitui a nota existente. A nota abre em outra aba e o botão passa a ser **Abrir nota**.

Ela contém a imagem, tags nas propriedades YAML, uma seção **Anotação**, espaço para **Desenvolvimento** e a origem quando conhecida. O botão **Conectar** continua servindo para relacionar outras notas existentes; essas conexões não passam a ser notas sincronizadas automaticamente.

![Nota fictícia com anotação, desenvolvimento e recorte](images/note.png)

### O que sincroniza

| Campo | Onde editar | Resultado |
|---|---|---|
| Anotação curta | Painel ou trecho delimitado na seção Anotação | Atualiza nota e catálogo |
| Tags | Painel ou propriedade `tags` no YAML | Atualiza nota e catálogo |
| Desenvolvimento e outros textos | Nota Markdown | Ficam livres; o plugin não os sincroniza ao catálogo |
| Comentário de recorte | Texto abaixo do recorte na nota | Editável normalmente na nota |
| Nome, estrelas e origem | Painel | Permanecem metadados do catálogo |

Preserve o YAML e o título da seção Anotação. O trecho até o próximo título de nível 2 é sincronizado. As novas notas não usam marcadores técnicos visíveis; notas padrão da versão 1.3.0 são convertidas após sincronização bem-sucedida. A propriedade `grimarium.imageId` identifica a imagem e também deve ser preservada. Ao atualizar tags, a formatação do YAML pode ser normalizada; valores de outras propriedades são preservados, mas comentários YAML não têm preservação garantida.

A sincronização observa alterações salvas pelo Obsidian e também funciona com a biblioteca fechada. Mudanças ainda não salvas no editor não chegaram ao plugin. Mantenha o título Anotação único; ele identifica a seção sincronizada. Tags válidas do Obsidian entram no painel nativo de Tags por existirem na nota. Tags de catálogo com espaços não se tornam tags nativas válidas só por serem copiadas ao YAML.

### Conflitos e recuperação

Mudanças em campos diferentes são combinadas. As tags sempre se combinam: valem as adições e remoções dos dois lados. Se a anotação mudar nos dois lados, o plugin preserva ambos os textos e mostra **Resolver conflito** no painel da imagem. Escolha **Biblioteca** ou **Nota Markdown**; o restante da nota não é alterado. Se houver outra edição durante a escolha, o plugin pede que você abra a resolução novamente.

Dentro da Anotação, use títulos `###` ou menores e feche os blocos de código. Um título `##` começaria outra seção da nota, então o plugin mantém o texto onde foi escrito e avisa no painel.

YAML inválido, título de Anotação removido, identificador diferente ou nota ausente interrompem a sincronização daquela nota. O painel mostra **Sem sincronizar** com o motivo até que o problema seja resolvido. Ao salvar uma marcação, uma nota ausente é recriada a partir da anotação e das tags disponíveis no catálogo; textos livres do arquivo ausente não podem ser reconstruídos.

### Renomear e mover

Renomeie ou mova bibliotecas, imagens, notas e pastas **dentro do Obsidian**: os caminhos são atualizados em todas as bibliotecas, abertas ou fechadas. Arquivos movidos por outros programas precisam ser localizados em **Verificar integridade**. Evite editar a mesma biblioteca em dois computadores ao mesmo tempo.

## Guardar um detalhe com comentário

1. Selecione a imagem e clique em **Marcar detalhe**.
2. Arraste um retângulo sobre o detalhe.
3. Escreva o motivo de guardar esse trecho.
4. Clique em **Adicionar à nota**. Se a imagem ainda não tiver nota, o plugin cria e vincula a nota automaticamente, sem perder a seleção nem o comentário.

![Seleção de um recorte com comentário em ambiente fictício](images/crop.png)

O plugin salva um PNG separado e acrescenta a imagem e o comentário ao final da nota. O original não é substituído, nem é criada uma nova entrada na galeria. Outros comentários e recortes da nota continuam editáveis como Markdown normal. O catálogo guarda a imagem de origem e o retângulo selecionado; o comentário na nota é o texto de trabalho. Alterar esse texto depois não reescreve o comentário histórico do registro do recorte. Recortar GIF animado produz um detalhe estático.

## Fazer uma prancha no Canvas

Selecione as imagens (veja [Selecionar e aplicar tags em lote](#selecionar-e-aplicar-tags-em-lote)) e clique em **Prancha** na barra da seleção. O plugin cria um Canvas com até três referências por fileira, cada uma com imagem, cartão de comentário/tags/origem e um nó da nota anexada quando houver.

![Prancha fictícia com referências e notas](images/canvas.png)

É um `.canvas` nativo e editável, sem formato privado de apresentação. Mova, agrupe e acrescente conteúdo normalmente. Os cartões de texto são uma **cópia no momento da criação**, sem sincronização posterior com anotação/tags. Os nós de arquivo apontam para os arquivos reais. **Criar Canvas** no painel faz a mesma composição para uma imagem.

## Zoom, seleção e organização

- Clique no preview lateral ou dê duplo clique num cartão para abrir o zoom. Scroll amplia/reduz; arraste move; duplo clique ajusta. Setas e botões navegam na ordem visível; Esc fecha. **Criar/Abrir nota**, **Marcar detalhe** e, no botão direito, **Copiar imagem** agem sobre a imagem exibida.
- O botão direito reúne ações da imagem e da seleção. É possível adicionar/remover tags, mover registros, exportar e enviar à lixeira em lote.
- Arraste um cartão para uma nota ou Canvas para inserir a imagem original.
- **Inserir** copia um embed de imagem. **Copiar imagem** copia o conteúdo visual. **Copiar origem** prioriza a página/pin; usa a URL do arquivo como alternativa. **Mostrar pasta** seleciona o arquivo no explorador do sistema.
- **Nova versão** aceita arquivos do computador ou vault. Girar cria uma versão PNG, mantendo o original. O painel permite voltar a versões anteriores. Embeds existentes continuam apontando ao arquivo que foi inserido; trocar a versão ativa não os reescreve.
- Mover entre bibliotecas transfere registros com metadados e mantém os caminhos físicos dos arquivos, preservando notas e Canvas que os usam.

## Menu Biblioteca

**Lixeira:** oculta registros da galeria e permite restaurar. Não apaga arquivos físicos; não há exclusão permanente pelo plugin.

**Desfazer:** até 20 operações na sessão atual, incluindo edições e lotes. Há verificação contra alterações de conteúdo posteriores. Arquivos de notas, versões e recortes são preservados após desfazer; desfazer um registro de recorte não remove seu bloco de texto livre da nota.

**Detectar duplicatas:** compara bytes, inclusive das imagens migradas. Não detecta semelhança visual entre arquivos recomprimidos. A importação localiza o registro já existente em vez de criar outra entrada.

**Verificar integridade:** encontra referências ausentes de imagens, miniaturas e versões e oferece relocalização dentro do vault. Não reescreve caminhos arbitrários em notas ou Canvas.

**Exportar:** pela seleção, baixe um ZIP ou copie imagens para uma nova subpasta no vault, com JSON opcional. Exporta as imagens ativas; notas anexadas, recortes e versões inativas não são copiados como arquivos. Os caminhos e metadados desses recursos permanecem no JSON. O ZIP usa imagens sem recompressão e tem limite de 4 GiB/65.535 entradas; divida lotes maiores.

**Novidades:** disponível também nas configurações do plugin e na paleta de comandos. Após atualizar há um aviso curto, uma vez por versão; nenhuma janela é aberta automaticamente.

## Importação da web, privacidade e backup

Página/pin e URL do arquivo são campos distintos. Sites podem não entregar a origem, exigir login ou bloquear downloads. O plugin usa apenas os dados públicos recebidos no arraste/colagem e não usa a sessão do seu navegador.

O plugin não envia catálogos a serviços de IA e não exige conta ou serviço pago. Acesso à rede ocorre em importações de URL solicitadas. Exportação em pasta usa a API do vault; não há importação de `fs` no plugin distribuído. Copiar e revelar arquivos são ações explícitas do usuário.

Faça backup de **catálogos, notas e pastas de imagens juntos**, preservando caminhos relativos à raiz do vault. Desinstalar não apaga esses arquivos. Mover um catálogo não move seus assets automaticamente; não remova uma pasta antiga enquanto houver referências a ela. As pastas auxiliares ficam ocultas no explorador com o plugin ativo e podem ser exibidas pelo comando do Grimarium.

As notas anexadas aparecem como filhas expansíveis da biblioteca no explorador. Os arquivos Markdown continuam reais e mantêm seus vínculos. Use **Marcar detalhe** para selecionar uma área com comentário, preservando o original.

## Selecionar e aplicar tags em lote

1. Clique em uma imagem para selecionar apenas ela.
2. Use Ctrl/Cmd para adicionar ou remover, Shift para intervalos ou arraste a partir da área vazia para selecionar por retângulo. O retângulo acompanha a rolagem; Esc cancela.
3. Digite uma tag no campo da barra de seleção. Tags existentes aparecem nas sugestões; separe várias tags por vírgula.
4. Pressione **Aplicar tags** ou Enter. As tags são acrescentadas a todas as selecionadas, mantendo as anteriores e sincronizando as notas Markdown anexadas.

**Selecionar resultados** considera somente o filtro de busca atual. **Limpar seleção** remove as marcações. O duplo clique abre o zoom e mantém a imagem aberta selecionada. Um único **Desfazer** reverte as tags do lote. Aplicar tags não cria uma nota Markdown para imagens que ainda não tenham nota.
