-- Remove somente ocorrências que foram associadas indevidamente a plantas
-- ainda sem endereço confirmado. O catálogo das plantas é preservado.
delete from public.ocorrencias o
using public.plantas_catalogo p
where p.id = o.planta_id
  and lower(trim(p.nome)) in ('camélia', 'camelia', 'melissa', 'rosa vermelha');
