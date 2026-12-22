# Segurança das submissões — revisão da etapa 4

## Estado atual

O bloqueio definitivo da inserção pública permanece deliberadamente desativado
durante a carga inicial de dados. A função segura continua publicada para os
testes do formulário; a ativação final ocorrerá antes da divulgação do site.

## Contrato de exibição do front-end

- O mapa mostra nome popular, nome científico, endereço, descrição e usos no
  popup de cada ocorrência.
- O catálogo mostra nome popular, nome científico, descrição, usos e quantidade
  de localizações, com atalho para centralizar a planta no mapa.
- Latitude, longitude, status, IDs internos e dados de controle não são exibidos.
- Os marcadores usam o arquivo `icone.png`, permitindo trocar a identidade
  visual do mapa substituindo esse ativo ou ajustando `ICONE_PLANTA` em
  `js/mapa.js`.

Parte desta preparação já está aplicada ao Supabase e a função segura está
publicada. A trava final da inserção pública continua deliberadamente pendente;
`SEGURANCA_ENVIO_ATIVA` permanece ligada no front-end de desenvolvimento.

## O que ficou preparado

1. Validação de tamanho dos textos e das coordenadas no navegador e no banco.
2. Campo-armadilha invisível para filtrar robôs simples.
3. Turnstile (captcha da Cloudflare) preparado no formulário.
4. Edge Function para receber o envio sem expor a chave administrativa.
5. Validação da coordenada por consulta reversa, aceitando somente Três Lagoas-MS.
6. Detecção de planta repetida em um raio de 10 metros.
7. Limite por origem: um envio a cada 5 minutos, três por hora e dez por dia.
8. Conferência do domínio e da finalidade do token Turnstile.
9. Rejeição de requisições maiores que 16 KB.
10. Scripts separados para permissões mínimas e para a trava final.

## O que não foi feito nesta etapa

- Nenhuma imagem ou armazenamento de imagens.
- Nenhuma conta por e-mail ou telefone.
- A permissão pública atual de inserção ainda não foi removida durante a carga
  inicial de dados.

## Ordem segura para a próxima etapa

1. Revisar e executar a migração no SQL Editor.
2. Criar o Turnstile e preencher a chave pública e o segredo privado.
3. Configurar a lista de endereços permitidos e o segredo do limite.
4. Implantar e testar a Edge Function com um registro identificável.
5. Apagar o registro de teste.
6. Ativar `SEGURANCA_ENVIO_ATIVA` no site.
7. Só depois remover a política de inserção pública direta.

## Arquivos da transição

- `auditoria_permissoes.sql`: apenas consulta o estado real do banco.
- `202609010002_restringir_api_publica.sql`: reduz permissões sem interromper o
  envio atual.
- `202609010003_bloquear_insert_direto.sql`: trava final; só executar após o
  teste protegido e a exclusão do registro usado no teste.
