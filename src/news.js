// AGPL-3.0-only. Original code by OpenAI Codex; texts updated by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
module.exports = {
  version: '1.4.3',
  title: 'Segurança dos dados e correções',
  summary:
    'Catálogos ilegíveis e pastas renomeadas não perdem mais dados; imagens arrastadas usam o original.',
  items: [
    [
      'Catálogos e pastas',
      'Fechar um catálogo ilegível não altera o arquivo. Renomear ou mover pastas atualiza imagens, versões, detalhes e notas, com a biblioteca aberta ou fechada.',
    ],
    [
      'Arraste e importação',
      'Arrastar uma imagem insere o arquivo original. Importações vão sempre para a biblioteca que as recebeu.',
    ],
    [
      'Painel e sincronização',
      'O painel não perde mais o que está sendo digitado. Tags dos dois lados se combinam, e falhas de sincronização aparecem na imagem.',
    ],
  ],
  guide: 'https://github.com/arddhu-hub/grimarium/blob/main/docs/GUIDE.pt-BR.md',
  releases: 'https://github.com/arddhu-hub/grimarium/releases',
};
