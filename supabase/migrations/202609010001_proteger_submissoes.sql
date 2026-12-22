-- HERBÁRIO COLETIVO
-- Validações, duplicidade e limite de frequência.
-- Revisado para aplicação antes da ativação da Edge Function.

-- ------------------------------------------------------------
-- 1. VALIDAÇÕES OBRIGATÓRIAS
-- ------------------------------------------------------------

alter table public.submissoes
  alter column id set generated always;

alter table public.submissoes
  add column if not exists localizacao_validada boolean not null default false,
  add column if not exists possivel_duplicata boolean not null default false;

alter table public.submissoes
  drop constraint if exists submissoes_nome_tamanho_valido,
  drop constraint if exists submissoes_endereco_tamanho_valido,
  drop constraint if exists submissoes_descricao_tamanho_valido,
  drop constraint if exists submissoes_latitude_valida,
  drop constraint if exists submissoes_longitude_valida;

alter table public.submissoes
  add constraint submissoes_nome_tamanho_valido
    check (char_length(btrim(nome_planta)) between 2 and 120),
  add constraint submissoes_endereco_tamanho_valido
    check (char_length(btrim(endereco)) between 5 and 250),
  add constraint submissoes_descricao_tamanho_valido
    check (descricao is null or char_length(descricao) <= 2000),
  add constraint submissoes_latitude_valida
    check (latitude between -90 and 90),
  add constraint submissoes_longitude_valida
    check (longitude between -180 and 180);

-- Impede uma nova submissão pendente da mesma planta praticamente
-- no mesmo ponto. Cinco casas decimais representam cerca de um metro.
create unique index if not exists submissoes_pendentes_local_unico
on public.submissoes (
  lower(btrim(nome_planta)),
  round(latitude::numeric, 5),
  round(longitude::numeric, 5)
)
where status = 'pendente';


-- ------------------------------------------------------------
-- 2. REGISTRO PRIVADO PARA LIMITAR FREQUÊNCIA
-- ------------------------------------------------------------

create table if not exists public.limites_submissao (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  criado_em timestamptz not null default now(),

  constraint limites_submissao_ip_hash_valido
    check (char_length(ip_hash) = 64)
);

create index if not exists limites_submissao_ip_data_idx
on public.limites_submissao (ip_hash, criado_em desc);

alter table public.limites_submissao enable row level security;

-- Visitantes não podem ler nem escrever o histórico de frequência.
revoke all on public.limites_submissao from anon, authenticated;
grant all on public.limites_submissao to service_role;


-- ------------------------------------------------------------
-- 3. FUNÇÃO ATÔMICA DE LIMITE
-- ------------------------------------------------------------

create or replace function public.registrar_tentativa_submissao(
  p_ip_hash text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  envios_cinco_minutos integer;
  envios_uma_hora integer;
  envios_um_dia integer;
begin
  if p_ip_hash is null or char_length(p_ip_hash) <> 64 then
    raise exception 'Identificador de frequência inválido';
  end if;

  -- Evita que requisições simultâneas da mesma origem passem juntas.
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));

  delete from public.limites_submissao
  where criado_em < now() - interval '2 days';

  select
    count(*) filter (
      where criado_em >= now() - interval '5 minutes'
    ),
    count(*) filter (
      where criado_em >= now() - interval '1 hour'
    ),
    count(*) filter (
      where criado_em >= now() - interval '1 day'
    )
  into
    envios_cinco_minutos,
    envios_uma_hora,
    envios_um_dia
  from public.limites_submissao
  where ip_hash = p_ip_hash;

  if envios_cinco_minutos >= 1 then
    raise exception 'Aguarde cinco minutos antes de enviar novamente';
  end if;

  if envios_uma_hora >= 3 then
    raise exception 'Limite de três envios por hora atingido';
  end if;

  if envios_um_dia >= 10 then
    raise exception 'Limite de dez envios por dia atingido';
  end if;

  insert into public.limites_submissao (ip_hash)
  values (p_ip_hash);
end;
$$;

revoke all on function public.registrar_tentativa_submissao(text)
from public, anon, authenticated;

grant execute on function public.registrar_tentativa_submissao(text)
to service_role;

-- IMPORTANTE:
-- A política atual de INSERT público em submissoes permanece ativa nesta etapa.
-- Ela só será removida depois que a Edge Function e o Turnstile forem testados.
