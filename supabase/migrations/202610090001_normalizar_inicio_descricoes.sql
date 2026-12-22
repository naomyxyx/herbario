-- Padroniza a primeira letra das descrições já existentes no catálogo.
-- O conteúdo e a capitalização interna não são alterados.
update public.plantas_catalogo
set descricao = left(descricao, posicao.primeira_letra - 1)
    || upper(substr(descricao, posicao.primeira_letra, 1))
    || substr(descricao, posicao.primeira_letra + 1)
from lateral (
  select nullif(
    regexp_instr(descricao, '[A-Za-zÀ-ÖØ-öø-ÿ]'),
    0
  ) as primeira_letra
) as posicao
where descricao is not null
  and btrim(descricao) <> ''
  and posicao.primeira_letra is not null
  and substr(descricao, posicao.primeira_letra, 1)
      <> upper(substr(descricao, posicao.primeira_letra, 1));
