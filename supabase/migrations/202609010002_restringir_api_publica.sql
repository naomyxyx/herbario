-- HERBÁRIO COLETIVO
-- Permissões mínimas da API pública.
-- Revisar no SQL Editor antes de executar.

-- O catálogo e as ocorrências são somente leitura para visitantes.
revoke all on table public.plantas_catalogo from anon, authenticated;
grant select on table public.plantas_catalogo to anon, authenticated;

revoke all on table public.ocorrencias from anon, authenticated;
grant select on table public.ocorrencias to anon, authenticated;

-- A tabela antiga não é mais utilizada pelo site e deixa de ser exposta.
-- Os dados não são apagados.
revoke all on table public."Plantas" from anon, authenticated;

-- Durante a transição, o envio atual ainda precisa de INSERT.
-- Leitura, alteração e exclusão ficam explicitamente proibidas.
revoke select, update, delete, truncate, references, trigger
on table public.submissoes from anon, authenticated;

grant insert on table public.submissoes to anon, authenticated;

-- Esta função é usada internamente pelo gatilho que liga o RLS em tabelas novas.
-- Visitantes não precisam executá-la diretamente.
revoke execute on function public.rls_auto_enable()
from public, anon, authenticated;

-- Objetos novos no schema public não ganham acesso público automaticamente.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke usage, select on sequences from anon, authenticated;
