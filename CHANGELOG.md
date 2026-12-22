# Histórico de atualizações

Registro resumido das mudanças essenciais do Herbário Coletivo. As versões
representam etapas do projeto, não releases públicos; o sistema ainda está em
desenvolvimento inicial.

## 0.10 — Relatos de problemas (estrutura inicial)

- Adicionado formulário “Viu algo de errado?” para sinalizar informações incorretas, localizações imprecisas, duplicidades e outros problemas.
- O formulário não solicita e-mail nem telefone e valida categoria, descrição e limite de tamanho.
- Criada a migração `202609220001_criar_relatos_problemas.sql`, com status de revisão, índice por fila e RLS permitindo somente inserção pública de relatos novos.
- O envio automático de notificações por e-mail ficou separado para uma próxima etapa, usando Edge Function sem expor credenciais no navegador.

## 0.1 — Estrutura inicial do catálogo

- Criadas as tabelas de catálogo de plantas, ocorrências e submissões.
- Criada a relação entre uma planta e vários locais encontrados.
- Adicionados campos de nome, descrição, usos, endereço e coordenadas.
- Definidos os estados de submissão: `pendente`, `aprovado` e `rejeitado`.
- Criados índices para buscas por planta e status.

## 0.2 — Migração dos dados existentes

- Dados aprovados da tabela antiga passaram a alimentar o catálogo novo.
- Endereços e coordenadas existentes foram associados às ocorrências.
- Duplicidades de ocorrências foram identificadas e removidas.
- A tabela antiga foi mantida, mas deixou de ser usada pelo site.

## 0.3 — Segurança inicial do banco

- RLS habilitado nas tabelas públicas.
- Leitura pública limitada ao catálogo e às ocorrências.
- Submissões públicas ficaram sem leitura, alteração ou exclusão.
- Criada a tabela privada de controle de frequência.
- Criada a função atômica de limite por origem: um envio em cinco minutos,
  três por hora e dez por dia.
- Criados limites de tamanho para nome, endereço, descrição e coordenadas.
- Criado índice contra submissões pendentes repetidas no mesmo local.
- Configurados privilégios padrão para que novos objetos não sejam expostos
  automaticamente.

## 0.4 — Fluxo seguro de submissões

- Criada a Edge Function `enviar-submissao`.
- A chave administrativa fica somente no servidor, nunca no frontend.
- Adicionadas validações de origem, método, tamanho e campos obrigatórios.
- Adicionado campo-armadilha contra robôs simples.
- Adicionada validação de tempo mínimo de preenchimento.
- Adicionada validação reversa das coordenadas, aceitando apenas Três Lagoas -
  MS.
- Adicionada detecção de possível duplicata em raio de 10 metros.
- Erros internos passaram a receber mensagens genéricas no site.

## 0.5 — Testes e correções de segurança

- Testados envio válido, origem proibida, campos longos, coordenadas fora da
  cidade, campo-armadilha e limite de frequência.
- Corrigido erro na validação de localização da função publicada.
- Confirmado que o envio válido retorna sucesso e cria uma submissão pendente.
- Registro temporário usado nos testes foi removido após a verificação.
- A trava final da inserção direta pública permaneceu deliberadamente desligada
  para permitir a carga inicial de dados.

## 0.6 — Mapa e catálogo no frontend

- Marcadores do mapa passaram a usar `icone.png` como ícone personalizado.
- Popups do mapa exibem nome popular, nome científico, endereço, descrição e
  usos.
- Criada seção de catálogo com nome, informações resumidas e quantidade de
  localizações.
- Adicionado botão “Ver no mapa” em cada planta.
- Adicionado botão para atualizar o catálogo.
- Adicionados estados de carregamento, catálogo vazio e erro de consulta.
- IDs, status e coordenadas numéricas continuam ocultos do visitante.

## Estado atual — 13/09/2026

- O projeto continua em fase inicial e não está pronto para divulgação pública.
- A carga inicial de plantas ainda será preparada e importada.
- A inserção direta pública ainda está permitida temporariamente.
- O CAPTCHA permanece em configuração de teste.
- A área administrativa de moderação ainda não foi criada.
- O visual continuará sendo refinado depois da organização dos dados e das
  regras do backend.

## 0.7 — Base da identidade visual

- Definida a direção visual “cartografia botânica contemporânea”.
- Definida paleta-base de branco quente, verde profundo e laranja suave.
- Adicionada a fonte Fraunces para títulos e Manrope para textos e controles.
- Esta etapa não reorganiza a página nem altera o funcionamento do mapa; cria
  somente a base tipográfica e cromática para as próximas decisões de design.

## 0.8 — Estrutura, hero e exploração do território

- Criado header fixo com marca, navegação e chamada para contribuição.
- Criada hero com mensagem principal e chamadas de ação.
- A ilustração abstrata e a lista numerada foram substituídas por uma breve
  apresentação editorial, com acessos diretos ao mapa e à contribuição.
- Criada faixa de contexto entre a apresentação e o conteúdo principal.
- As buscas por espécie e endereço passaram a integrar a seção do mapa.
- O mapa passou a ocupar o papel de elemento central da página.
- Criado painel lateral que mostra resultados da busca por planta e permite
  centralizar e abrir cada marcador.
- O menu de sugestões agora se fecha ao confirmar uma busca, sem cobrir o mapa
  ou o painel de resultados.
- A busca por endereço informa o local selecionado e a possibilidade de ajustar
  o marcador.
- Adicionado comportamento responsivo: no celular, mapa e resultados ficam
  empilhados.
- O catálogo e as demais seções foram mantidos para refinamento posterior.

## 0.9 — Refinamento da linguagem e dos componentes

- As pequenas legendas deixaram de usar caixa alta e espaçamento exagerado,
  adotando uma linguagem mais próxima de anotações botânicas.
- A lupa antiga em PNG foi substituída por um ícone vetorial integrado aos
  campos de pesquisa.
- O autocomplete recebeu cantos suaves, melhor espaçamento, contraste, foco e
  resposta visual ao passar o cursor.
- O catálogo foi alinhado à paleta, à tipografia e ao espaçamento da nova página.
- A contribuição ganhou uma apresentação própria e o formulário passou a usar
  rótulos visíveis, campos mais claros e a mesma identidade visual do site.
- Consultas, validações e regras do backend foram preservadas.

## Próximas etapas previstas

1. Importar e revisar a lista inicial de plantas.
2. Criar o fluxo de moderação administrativa.
3. Refinar endereço e seleção de ponto no mapa.
4. Revisar duplicidades e mensagens de falha geográfica.
5. Configurar CAPTCHA e domínio reais.
6. Ativar a trava final antes da publicação.
7. Continuar a evolução visual do site.
- 2026-10-09: Descrições passam a ser exibidas com inicial maiúscula; plantas sem ocorrência deixam de mostrar ação "Ver no mapa" e ficam identificadas como sem localização cadastrada.
- 2026-10-09: Camélia, Melissa e Rosa Vermelha passam a permanecer no catálogo sem localização até que um endereço e coordenadas sejam confirmados; ocorrências antigas dessas três plantas foram separadas para remoção controlada.
- 2026-10-09: Descrições exibidas com inicial maiúscula e pontuação final consistente.
- 2026-10-09: Removido o ponto de teste do Peregun na Avenida dos Oleiros; o catálogo permanece preservado até a confirmação das coordenadas do endereço real.
- 2026-10-09: Adicionado campo opcional de nome tradicional/iorubá para manter o nome popular como título principal.
- 2026-10-09: Corrigida a restauração da rolagem no recarregamento; sem âncora, o site retorna ao início.
- 2026-10-09: O botão “Ver no mapa” agora direciona para a seção de exploração, atualiza a âncora #explorar e centraliza a planta pesquisada.
- 2026-10-09: Adicionado fallback para o catálogo continuar carregando enquanto a coluna nome_tradicional ainda não foi criada no banco remoto.
- 2026-10-09: Preparados os registros de Vassourinha-doce e Bredo/Caruru sem localização, além do complemento da Cana-do-brejo.
- 2026-10-09: Nomes tradicionais curtos passam a receber o prefixo visual “Ewé”, sem alterar o nome salvo nem o nome popular principal.
- 2026-10-09: Preparada a complementação do catálogo com os nomes identificados nas imagens; todos entram sem endereço e sem ocorrência.
- 2026-10-09: Estado de busca não encontrada agora oculta “Descubra no mapa” e exibe o indicador de pulso em vermelho junto da mensagem de erro.
- 2026-10-09: Mensagem de busca sem correspondência alterada para “Nenhum registro encontrado”, abrangendo plantas, ervas e frutos.
- 2026-10-09: Resultados de busca passam a solicitar localização opcional do navegador e ordenar ocorrências pela proximidade, sem salvar a localização da pessoa.
- 2026-10-09: O painel lateral de resultados passou a exibir também a descrição da planta junto de cada localização.
- 2026-10-09: O botão “Atualizar catálogo” foi convertido em “Registrar no catálogo” e agora direciona para o formulário de contribuição.
- 2026-10-09: Cartões do catálogo agora sinalizam descrições pendentes e oferecem “Ver detalhes” para abrir o registro completo.
- 2026-10-09: O botão principal do cabeçalho foi renomeado de “Contribuir” para “Adicionar um registro”, deixando a ação mais clara.
- 2026-10-09: Título principal do hero reorganizado em duas linhas fixas para melhorar a leitura no mobile.
