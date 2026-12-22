-- Remove o ponto de teste do Peregun na Avenida dos Oleiros.
-- O registro do catálogo permanece. Uma nova ocorrência só deve ser criada
-- quando o endereço correto tiver latitude e longitude confirmadas.
delete from public.ocorrencias o
using public.plantas_catalogo p
where p.id = o.planta_id
  and lower(trim(p.nome)) = 'peregun'
  and lower(o.endereco) like '%avenida dos oleiros%';
