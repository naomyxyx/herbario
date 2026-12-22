-- Plantas adicionadas ao catálogo sem localização confirmada.
-- A ausência de ocorrência é intencional: elas não aparecerão no mapa.
insert into public.plantas_catalogo (nome, nome_cientifico, descricao)
values
  (
    'VASSOURINHA-DOCE',
    'Scoparia dulcis',
    'Planta associada, em referências populares, a efeitos antimicrobianos, antioxidantes, expectorantes, digestivos e ao cuidado tradicional do fígado. Essas informações são de uso popular e não substituem orientação médica.'
  ),
  (
    'BREDO OU CARURU',
    'Amaranthus viridis',
    'Planta alimentícia valorizada por suas folhas e nutrientes, relacionada ao fornecimento de fibras, vitaminas e minerais. Também aparece em usos populares ligados à digestão, à ação antioxidante e ao cuidado geral do organismo.'
  )
on conflict (lower(nome)) do nothing;

update public.plantas_catalogo
set nome_cientifico = coalesce(nullif(nome_cientifico, ''), 'Costus spicatus'),
    descricao = coalesce(nullif(descricao, ''), 'Planta associada ao cuidado tradicional do sistema urinário, à eliminação de líquidos, à digestão e à redução de inflamações. Também aparece em referências populares como planta antioxidante e de uso tradicional, sem substituir orientação médica.')
where lower(trim(nome)) in ('cana-do-brejo', 'cana do brejo');
