# Herbário Coletivo

Aplicação inicial para catalogar plantas e suas ocorrências em Três Lagoas - MS.

## Estrutura atual

- `index.html`: página principal, mapa, formulário e catálogo.
- `js/mapa.js`: mapa Leaflet, seleção de coordenadas e marcadores com `icone.png`.
- `js/busca.js`: buscas, autocomplete, popups e carregamento do catálogo.
- `js/formulario.js`: validação e envio de submissões.
- `js/relatos.js`: formulário público de relatos de problemas do mapa.
- `supabase/functions/enviar-submissao`: validação segura do formulário no servidor.
- `supabase/migrations`: estrutura, RLS, limites e futura trava de inserção pública.

## Contrato do mapa e catálogo

O mapa exibe somente plantas que possuem ocorrência com coordenadas válidas. Plantas
que estão apenas no catálogo, sem endereço, continuam cadastradas, mas não aparecem
como marcadores nem como resultados localizáveis no mapa. Cada ocorrência exibe nome popular, nome científico, endereço,
descrição e usos. O catálogo lista as plantas aprovadas, informa a quantidade
de localizações e oferece o botão **Ver no mapa**. IDs, status e coordenadas
numéricas permanecem dados internos.

Na página inicial, o mapa integra uma área de exploração com busca por espécie,
busca por endereço e painel lateral de resultados. Selecionar um resultado no
painel centraliza o mapa e abre os detalhes da ocorrência. Header, hero,
autocomplete, catálogo e contribuição compartilham atualmente a mesma base
visual; textos e detalhes editoriais continuam em refinamento.

As plantas iniciais serão importadas administrativamente. A inserção pública
direta permanece aberta apenas durante essa fase; antes da divulgação do site,
deve ser aplicada a migração `202609010003_bloquear_insert_direto.sql`.

## Desenvolvimento local

Abra o projeto pelo servidor local já configurado e use o endereço de
desenvolvimento permitido em `js/config.js`. Antes da publicação, revise o
domínio permitido, as chaves do CAPTCHA e as políticas RLS descritas em
`supabase/SEGURANCA_REVISAO.md`.

### Relatos de problemas

O formulário “Viu algo de errado?” grava relatos sem exigir e-mail ou telefone.
Execute `supabase/migrations/202609220001_criar_relatos_problemas.sql` no SQL
Editor do Supabase para criar a tabela e permitir apenas novos envios públicos.
Leitura, edição e exclusão continuam restritas ao ambiente administrativo. O
envio automático de e-mail será conectado posteriormente por uma Edge Function.
