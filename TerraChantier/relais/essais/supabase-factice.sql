-- Reproduction minimale de Supabase pour les essais (rôles, auth, storage, droits par défaut). Ne jamais exécuter sur le vrai serveur.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, owner uuid, created_at timestamptz default now(), contenu bytea, unique (bucket_id, name));
alter table storage.objects enable row level security;
create function storage.protect_delete() returns trigger language plpgsql as $$ begin
  if coalesce(current_setting('storage.allow_delete_query', true), '') <> 'true' then raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'; end if; return null; end $$;
create trigger protect_delete before delete on storage.objects for each statement execute function storage.protect_delete();
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- comme sur Supabase : tout objet créé dans public est ouvert par défaut à ces rôles ; les scripts doivent donc retirer les droits eux-mêmes
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
