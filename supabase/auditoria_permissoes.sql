-- CONSULTA SOMENTE DE LEITURA
-- Pode executar inteira no SQL Editor. Não altera o banco.

-- 1. RLS das tabelas públicas
select
  schemaname,
  tablename,
  rowsecurity as rls_ativo
from pg_tables
where schemaname = 'public'
order by tablename;

-- 2. Políticas existentes
select
  schemaname,
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. Permissões efetivas de visitantes
select
  table_name,
  grantee,
  string_agg(privilege_type, ', ' order by privilege_type) as permissoes
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
group by table_name, grantee
order by table_name, grantee;

-- 4. Funções que merecem revisão especial
select
  n.nspname as schema_name,
  p.proname as funcao,
  p.prosecdef as security_definer,
  pg_get_function_identity_arguments(p.oid) as argumentos,
  array_to_string(p.proacl, ', ') as permissoes
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

