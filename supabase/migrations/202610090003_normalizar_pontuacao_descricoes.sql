-- Garante ponto final nas descrições que são frases e não possuem pontuação final.
update public.plantas_catalogo
set descricao = rtrim(descricao) || '.'
where descricao is not null
  and btrim(descricao) <> ''
  and right(rtrim(descricao), 1) not in ('.', '!', '?', '…');
