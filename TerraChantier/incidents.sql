-- TerraSuite : problèmes détectés par les applications (ts-incidents.js), regroupés, puis envoyés en tickets GitHub.
-- À exécuter une fois dans Supabase (projet « terrasuite ») : SQL Editor › New query › coller ce fichier › Run.
-- Avant : 1) Database › Extensions : activer pg_net (et supabase_vault s'il ne l'est pas) ;
--         2) créer sur GitHub un jeton « fine-grained » limité au dépôt benimb/terrasuite, permission Issues : Read and write ;
--         3) l'enregistrer dans le coffre de Supabase sous le nom github_token :
--            select vault.create_secret('ghp_…votre jeton…', 'github_token');
-- Les applications n'envoient rien de personnel (pas d'e-mail, de nom, de contenu de projet) ; personne ne peut relire les envois
-- avec la clé publique : seule l'insertion est permise.

create table if not exists public.ts_incidents (
  id bigserial primary key,
  cree timestamptz not null default now(),
  sig text not null check (length(sig) <= 700),
  app text check (length(app) <= 60),
  version text check (length(version) <= 20),
  kind text check (kind in ('erreur', 'fichier', 'service', 'lien', 'signalement')),
  message text check (length(message) <= 1500),
  source text check (length(source) <= 400),
  line int,
  page text check (length(page) <= 200),
  extra text check (length(extra) <= 1500),
  ua text check (length(ua) <= 160),
  ecran text check (length(ecran) <= 20)
);
alter table public.ts_incidents enable row level security;
drop policy if exists ts_incidents_envoi on public.ts_incidents;
create policy ts_incidents_envoi on public.ts_incidents for insert to anon, authenticated with check (true);

-- un problème = une signature ; compte, premier et dernier signalement, ticket GitHub
create table if not exists public.ts_incident_groupes (
  sig text primary key,
  app text, kind text, message text, source text, line int, version text,
  premier timestamptz not null default now(),
  dernier timestamptz not null default now(),
  n int not null default 1,
  ticket_envoye boolean not null default false
);
alter table public.ts_incident_groupes enable row level security; -- aucune lecture par la clé publique

create or replace function public.ts_incident_ticket(g public.ts_incident_groupes, extra text, page text, ua text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok text; recent int;
begin
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'github_token' limit 1;
  if tok is null then return; end if;
  -- garde-fou : 30 tickets au plus par heure (une boucle d'erreurs ne doit pas inonder la liste)
  select count(*) into recent from public.ts_incident_groupes where ticket_envoye and premier > now() - interval '1 hour';
  if recent >= 30 then return; end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/benimb/terrasuite/issues',
    headers := jsonb_build_object('Authorization', 'Bearer ' || tok, 'Accept', 'application/vnd.github+json', 'User-Agent', 'terrasuite-incidents'),
    body := jsonb_build_object(
      'title', left('[' || coalesce(g.app, '?') || '] ' || case g.kind when 'erreur' then 'Erreur' when 'fichier' then 'Fichier manquant' when 'service' then 'Service' when 'lien' then 'Lien mort' else 'Signalé' end || ' : ' || coalesce(g.message, ''), 240),
      'body', 'Détecté automatiquement par TerraSuite (ts-incidents.js).' || E'\n\n'
        || '- Application : ' || coalesce(g.app, '') || ' ' || coalesce(g.version, '') || E'\n'
        || '- Nature : ' || coalesce(g.kind, '') || E'\n'
        || '- Message : ' || coalesce(g.message, '') || E'\n'
        || '- Fichier : ' || coalesce(g.source, '') || coalesce(':' || g.line, '') || E'\n'
        || '- Page : ' || coalesce(page, '') || E'\n'
        || '- Navigateur : ' || coalesce(ua, '') || E'\n'
        || case when coalesce(extra, '') <> '' then '- Précisions : ' || extra || E'\n' else '' end
        || E'\n' || 'Signature : `' || g.sig || '`',
      'labels', jsonb_build_array('incident', coalesce(g.kind, 'autre'), coalesce(g.app, 'TerraSuite'))
    ));
  update public.ts_incident_groupes set ticket_envoye = true where sig = g.sig;
end $$;

create or replace function public.ts_incident_regroupe() returns trigger language plpgsql security definer set search_path = public as $$
declare g public.ts_incident_groupes; nouveau boolean;
begin
  insert into public.ts_incident_groupes as x (sig, app, kind, message, source, line, version)
    values (new.sig, new.app, new.kind, new.message, new.source, new.line, new.version)
    on conflict (sig) do update set n = x.n + 1, dernier = now(), version = excluded.version
    returning (xmax = 0) into nouveau;
  select * into g from public.ts_incident_groupes where sig = new.sig;
  -- premier signalement d'un problème, ou signalement écrit par une personne : un ticket
  if nouveau or (new.kind = 'signalement' and not g.ticket_envoye) then
    perform public.ts_incident_ticket(g, new.extra, new.page, new.ua);
  end if;
  return new;
end $$;

drop trigger if exists ts_incidents_regroupe on public.ts_incidents;
create trigger ts_incidents_regroupe after insert on public.ts_incidents for each row execute function public.ts_incident_regroupe();

-- ménage : les envois bruts de plus de 90 jours (les groupes restent)
-- select cron.schedule('ts-incidents-menage', '0 4 * * *', $$delete from public.ts_incidents where cree < now() - interval '90 days'$$);
