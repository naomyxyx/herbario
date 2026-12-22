-- HERBÁRIO COLETIVO — TRAVA FINAL
-- NÃO EXECUTAR antes de:
-- 1. implantar a Edge Function enviar-submissao;
-- 2. configurar Turnstile e segredos;
-- 3. testar um envio completo;
-- 4. confirmar o registro pendente e apagar o teste.

drop policy if exists "Envio publico de submissoes"
on public.submissoes;

revoke insert on table public.submissoes from anon, authenticated;
revoke usage, select on sequence public.submissoes_id_seq
from anon, authenticated;

-- A chave administrativa fica somente dentro da Edge Function.
grant select, insert on table public.submissoes to service_role;

