-- TerraSuite : accès des entreprises sans compte, version LT (étape 1 : serveur). Conception : note « Accès des entreprises » du 29/12/2026.
-- À exécuter dans Supabase (projet « terrasuite » › SQL Editor › New query › coller › Run), après serveur-central.sql.
-- Peut être relancé sans perte de données. N'ajoute que des éléments nouveaux : aucune table existante n'est modifiée.
--
-- Principe : l'architecte publie une copie filtrée (ts_acces_points) ; l'entreprise ne parle qu'au relais (fonction Edge « entreprise »),
-- qui utilise seul les fonctions ts_relais_*. Rien n'est ouvert à la clé publique. Une réponse n'écrit jamais dans les fiches de l'architecte.

-- ===================== Tables =====================
create table if not exists public.ts_acces (
  id uuid primary key,
  agence_id uuid not null references public.ts_agences on delete cascade,
  projet_id text not null, projet_nom text not null,
  entreprise_id text not null, entreprise_nom text not null,
  empreinte text not null unique check (empreinte ~ '^[0-9a-f]{64}$'),   -- SHA-256 de la clé ; la clé n'est jamais envoyée par l'architecte
  publie_at timestamptz not null default now(),
  expire_at timestamptz not null,                                         -- 30 jours après la dernière publication
  revoque_at timestamptz,
  ouvert_at timestamptz,                                                  -- dernière ouverture par l'entreprise
  fenetre timestamptz not null default now(), lectures int not null default 0, envois int not null default 0,  -- plafonds par heure
  cree_par uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique (agence_id, projet_id, entreprise_id));

create table if not exists public.ts_acces_points (
  id uuid primary key default gen_random_uuid(),
  acces_id uuid not null references public.ts_acces on delete cascade,
  type text not null check (type in ('question', 'reserve')),
  ref_id text not null,                                                   -- identifiant de la question ou de la réserve dans TerraChantier
  numero text not null default '', texte text not null default '', local text not null default '',
  echeance date, etat text not null default '', ordre int not null default 0,
  photos text[] not null default '{}',                                    -- chemins dans le stockage tc-partage
  retire_at timestamptz, updated_at timestamptz not null default now(),
  unique (acces_id, type, ref_id));

create table if not exists public.ts_reponses (
  id uuid primary key,                                                    -- choisi par le téléphone : un renvoi après coupure ne crée pas de doublon
  point_id uuid not null references public.ts_acces_points on delete cascade,
  acces_id uuid not null references public.ts_acces on delete cascade,
  agence_id uuid not null references public.ts_agences on delete cascade,
  texte text not null default '', nom text not null, fait boolean not null default false,  -- « fait, à contrôler » : simple signalement
  photos text[] not null default '{}', octets bigint not null default 0,                   -- chemins dans le stockage tc-reponses
  suite text not null default 'recue' check (suite in ('recue', 'prise_en_compte', 'a_completer')),
  suite_texte text not null default '', suite_at timestamptz,
  created_at timestamptz not null default now());
create index if not exists ts_reponses_acces on public.ts_reponses (acces_id, created_at);
create index if not exists ts_reponses_agence on public.ts_reponses (agence_id, created_at);
create index if not exists ts_reponses_point on public.ts_reponses (point_id);

-- clés inconnues présentées au relais (adresse du visiteur hachée, gardée un jour) ; fichiers à effacer par le relais
create table if not exists public.ts_acces_essais (ip text not null, at timestamptz not null default now());
create index if not exists ts_acces_essais_ip on public.ts_acces_essais (ip, at);
create table if not exists public.ts_fichiers_a_effacer (seau text not null, chemin text not null, at timestamptz not null default now(), primary key (seau, chemin));

-- ===================== Droits : lecture par l'agence, écriture par les fonctions seulement =====================
alter table public.ts_acces enable row level security;
alter table public.ts_acces_points enable row level security;
alter table public.ts_reponses enable row level security;
alter table public.ts_acces_essais enable row level security;
alter table public.ts_fichiers_a_effacer enable row level security;
revoke all on public.ts_acces, public.ts_acces_points, public.ts_reponses, public.ts_acces_essais, public.ts_fichiers_a_effacer from public, anon, authenticated;
-- l'empreinte de la clé n'est lisible par personne : demander les colonnes par leur nom
grant select (id, agence_id, projet_id, projet_nom, entreprise_id, entreprise_nom, publie_at, expire_at, revoque_at, ouvert_at, created_at) on public.ts_acces to authenticated;
grant select on public.ts_acces_points, public.ts_reponses to authenticated;
drop policy if exists ts_acces_agence on public.ts_acces;
create policy ts_acces_agence on public.ts_acces for select to authenticated using (agence_id = public.ts_mon_agence());
drop policy if exists ts_acces_points_agence on public.ts_acces_points;
create policy ts_acces_points_agence on public.ts_acces_points for select to authenticated
  using (exists (select 1 from public.ts_acces x where x.id = acces_id and x.agence_id = public.ts_mon_agence()));
drop policy if exists ts_reponses_agence on public.ts_reponses;
create policy ts_reponses_agence on public.ts_reponses for select to authenticated using (agence_id = public.ts_mon_agence());

-- ===================== Stockage =====================
-- tc-partage : photos montrées à l'entreprise, copies réduites et sans données cachées, déposées par l'architecte : <agence>/<accès>/<uuid>.jpg
-- tc-reponses : photos reçues, déposées par le relais seul : <agence>/<accès>/<réponse>/<n>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tc-partage', 'tc-partage', false, 1048576, array['image/jpeg']), ('tc-reponses', 'tc-reponses', false, 3145728, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- place restante pour les photos partagées : 1000 par agence
create or replace function public.ts_partage_place() returns boolean language sql stable security definer set search_path = public, pg_temp as
$$ select (select count(*) from storage.objects where bucket_id = 'tc-partage' and split_part(name, '/', 1) = public.ts_mon_agence()::text) < 1000 $$;

drop policy if exists tc_partage_lire on storage.objects;
create policy tc_partage_lire on storage.objects for select to authenticated using (bucket_id = 'tc-partage' and split_part(name, '/', 1) = public.ts_mon_agence()::text);
drop policy if exists tc_partage_ajouter on storage.objects;
create policy tc_partage_ajouter on storage.objects for insert to authenticated with check (bucket_id = 'tc-partage'
  and split_part(name, '/', 1) = public.ts_mon_agence()::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and public.ts_partage_place());
drop policy if exists tc_partage_effacer on storage.objects;
create policy tc_partage_effacer on storage.objects for delete to authenticated using (bucket_id = 'tc-partage' and split_part(name, '/', 1) = public.ts_mon_agence()::text);
drop policy if exists tc_reponses_lire on storage.objects;
create policy tc_reponses_lire on storage.objects for select to authenticated using (bucket_id = 'tc-reponses' and split_part(name, '/', 1) = public.ts_mon_agence()::text);

-- photos qui ne servent plus (point retiré, projet, agence ou accès supprimé) : mises dans la file d'effacement
create or replace function public.ts_acces_file() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare s text := case tg_table_name when 'ts_reponses' then 'tc-reponses' else 'tc-partage' end; f text; garde text[] := '{}';
begin
  if tg_op = 'UPDATE' then garde := new.photos; end if;
  foreach f in array old.photos loop
    if not f = any (garde) then insert into ts_fichiers_a_effacer (seau, chemin) values (s, f) on conflict do nothing; end if;
  end loop;
  return null;
end $$;
drop trigger if exists ts_points_file on public.ts_acces_points;
create trigger ts_points_file after update of photos or delete on public.ts_acces_points for each row execute function public.ts_acces_file();
drop trigger if exists ts_reponses_file on public.ts_reponses;
create trigger ts_reponses_file after delete on public.ts_reponses for each row execute function public.ts_acces_file();

-- ===================== Côté architecte =====================
-- publie (ou publie de nouveau) les points d'une entreprise sur un projet ; repart pour 30 jours ; les points absents de la liste sont retirés.
-- p_acces : identifiant choisi par l'appareil ; p_empreinte : nouvelle clé (obligatoire à la création et après une révocation), sinon le lien reste le même.
-- p_points : [{ type, ref, numero, texte, local, echeance, etat, photos: [chemins tc-partage] }]
create or replace function public.ts_acces_publier(p_acces uuid, p_projet text, p_projet_nom text, p_entreprise text, p_entreprise_nom text,
  p_points jsonb, p_empreinte text default null) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a uuid := ts_mon_agence(); r ts_acces; it jsonb; ph text[]; vus uuid[] := '{}'; pid uuid; k int := 0; fin timestamptz := now() + interval '30 days';
begin
  if a is null then raise exception 'compte sans agence'; end if;
  if p_acces is null or coalesce(trim(p_projet), '') = '' or coalesce(trim(p_entreprise), '') = '' or length(p_projet) > 100 or length(p_entreprise) > 100 then raise exception 'projet ou entreprise manquant'; end if;
  if p_empreinte is not null and p_empreinte !~ '^[0-9a-f]{64}$' then raise exception 'empreinte de clé incorrecte'; end if;
  if jsonb_typeof(p_points) is distinct from 'array' then raise exception 'liste de points incorrecte'; end if;
  if jsonb_array_length(p_points) > 200 then raise exception '200 points au plus par lien'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ts_acces' || a::text, 0));
  select * into r from ts_acces where id = p_acces for update;
  if found then
    if r.agence_id <> a or r.projet_id <> p_projet or r.entreprise_id <> p_entreprise then raise exception 'accès inconnu'; end if;
    if r.revoque_at is not null and p_empreinte is null then raise exception 'lien révoqué : une nouvelle clé est nécessaire'; end if;
    if r.revoque_at is not null and p_empreinte = r.empreinte then raise exception 'lien révoqué : une nouvelle clé est nécessaire'; end if;
    update ts_acces set projet_nom = left(trim(p_projet_nom), 200), entreprise_nom = left(trim(p_entreprise_nom), 200), empreinte = coalesce(p_empreinte, empreinte),
      publie_at = now(), expire_at = fin, revoque_at = null where id = p_acces;
  else
    if p_empreinte is null then raise exception 'clé manquante'; end if;
    if exists (select 1 from ts_acces where agence_id = a and projet_id = p_projet and entreprise_id = p_entreprise) then raise exception 'un lien existe déjà pour cette entreprise sur ce projet'; end if;
    if (select count(*) from ts_acces where agence_id = a and revoque_at is null and expire_at > now()) >= 100 then raise exception '100 liens actifs au plus par agence'; end if;
    insert into ts_acces (id, agence_id, projet_id, projet_nom, entreprise_id, entreprise_nom, empreinte, expire_at, cree_par)
      values (p_acces, a, p_projet, left(trim(p_projet_nom), 200), p_entreprise, left(trim(p_entreprise_nom), 200), p_empreinte, fin, auth.uid());
  end if;
  for it in select * from jsonb_array_elements(p_points) loop
    k := k + 1;
    if coalesce(it->>'type', '') not in ('question', 'reserve') or coalesce(it->>'ref', '') = '' or length(it->>'ref') > 100 then raise exception 'point n° % incorrect', k; end if;
    select coalesce(array_agg(x), '{}') into ph from jsonb_array_elements_text(case when jsonb_typeof(it->'photos') = 'array' then it->'photos' else '[]' end) x;
    if cardinality(ph) > 10 then raise exception 'point n° % : 10 photos au plus', k; end if;
    -- photos de cet accès seulement, et bien déposées : une agence ne peut pas publier la photo d'une autre
    if exists (select 1 from unnest(ph) x where x !~ ('^' || a::text || '/' || p_acces::text || '/[0-9a-f-]{36}\.jpg$')
        or not exists (select 1 from storage.objects o where o.bucket_id = 'tc-partage' and o.name = x)) then raise exception 'point n° % : photo inconnue', k; end if;
    insert into ts_acces_points as p (acces_id, type, ref_id, numero, texte, local, echeance, etat, ordre, photos)
      values (p_acces, it->>'type', it->>'ref', left(coalesce(it->>'numero', ''), 40), left(coalesce(it->>'texte', ''), 4000), left(coalesce(it->>'local', ''), 300),
        nullif(it->>'echeance', '')::date, left(coalesce(it->>'etat', ''), 60), k, ph)
      on conflict (acces_id, type, ref_id) do update set numero = excluded.numero, texte = excluded.texte, local = excluded.local, echeance = excluded.echeance,
        etat = excluded.etat, ordre = excluded.ordre, photos = excluded.photos, retire_at = null, updated_at = now()
      returning p.id into pid;
    vus := vus || pid;
    delete from ts_fichiers_a_effacer where seau = 'tc-partage' and chemin = any (ph);
  end loop;
  update ts_acces_points set retire_at = now(), photos = '{}' where acces_id = p_acces and retire_at is null and not id = any (vus);
  return jsonb_build_object('acces', p_acces, 'points', k, 'expire_at', fin);
end $$;

create or replace function public.ts_acces_revoquer(p_acces uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update ts_acces set revoque_at = coalesce(revoque_at, now()) where id = p_acces and agence_id = ts_mon_agence();
  if not found then raise exception 'accès inconnu'; end if;
end $$;

-- projet supprimé : liens, copies et réponses supprimés avec lui (les photos suivent par la file d'effacement)
create or replace function public.ts_acces_supprimer_projet(p_projet text) returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  delete from ts_acces where projet_id = p_projet and agence_id = ts_mon_agence(); get diagnostics n = row_count; return n;
end $$;

-- suite donnée par l'architecte ; ne règle ni ne lève rien : ces décisions restent dans TerraChantier
create or replace function public.ts_reponse_suite(p_reponse uuid, p_suite text, p_texte text default '') returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(p_suite, '') not in ('recue', 'prise_en_compte', 'a_completer') then raise exception 'suite inconnue'; end if;
  update ts_reponses set suite = p_suite, suite_texte = left(coalesce(p_texte, ''), 1000), suite_at = now() where id = p_reponse and agence_id = ts_mon_agence();
  if not found then raise exception 'réponse inconnue'; end if;
end $$;

-- ===================== Côté relais (clé secrète du serveur seulement) =====================
-- état d'un lien ; un lien éteint ne rend rien d'autre que son extinction
create or replace function public.ts_relais_etat(p_empreinte text, p_ip text, p_envoi boolean, out etat text, out acces ts_acces) language plpgsql security definer set search_path = public, pg_temp as $$
begin
  select * into acces from ts_acces where empreinte = p_empreinte for update;
  if not found then
    acces := null;
    -- une bonne clé n'est jamais refusée à cause d'essais faits depuis la même adresse
    if (select count(*) from ts_acces_essais where ip = p_ip and at > now() - interval '1 hour') >= 30 then etat := 'trop'; return; end if;
    insert into ts_acces_essais (ip) values (left(coalesce(p_ip, ''), 64)); etat := 'inconnu'; return;
  end if;
  if acces.revoque_at is not null or acces.expire_at <= now() then acces := null; etat := 'eteint'; return; end if;
  if acces.fenetre < now() - interval '1 hour' then acces.fenetre := now(); acces.lectures := 0; acces.envois := 0; end if;
  if (p_envoi and acces.envois >= 60) or (not p_envoi and acces.lectures >= 120) then acces := null; etat := 'trop'; return; end if;
  if p_envoi then acces.envois := acces.envois + 1; else acces.lectures := acces.lectures + 1; end if;
  update ts_acces set fenetre = acces.fenetre, lectures = acces.lectures, envois = acces.envois, ouvert_at = now() where id = acces.id;
  etat := 'ok';
end $$;

create or replace function public.ts_relais_ouvrir(p_empreinte text, p_ip text) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare e record; x ts_acces;
begin
  select * into e from ts_relais_etat(p_empreinte, p_ip, false); x := e.acces;
  if e.etat <> 'ok' then return jsonb_build_object('etat', e.etat); end if;
  return jsonb_build_object('etat', 'ok', 'agence', (select nom from ts_agences where id = x.agence_id), 'projet', x.projet_nom, 'entreprise', x.entreprise_nom,
    'publie_at', x.publie_at, 'expire_at', x.expire_at,
    'points', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'type', p.type, 'numero', p.numero, 'texte', p.texte, 'local', p.local, 'echeance', p.echeance,
        'etat', p.etat, 'photos', to_jsonb(p.photos),
        'reponses', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'texte', q.texte, 'nom', q.nom, 'fait', q.fait, 'nb_photos', cardinality(q.photos),
            'suite', q.suite, 'suite_texte', q.suite_texte, 'at', q.created_at) order by q.created_at) from ts_reponses q where q.point_id = p.id), '[]'))
        order by p.echeance nulls last, p.ordre) from ts_acces_points p where p.acces_id = x.id and p.retire_at is null), '[]'));
end $$;

-- avant de recevoir les photos : le lien, le point et les plafonds permettent-ils la réponse ? rend le dossier où les déposer
create or replace function public.ts_relais_verifier(p_empreinte text, p_ip text, p_point uuid, p_reponse uuid, p_octets bigint) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare e record; x ts_acces;
begin
  select * into e from ts_relais_etat(p_empreinte, p_ip, true); x := e.acces;
  if e.etat <> 'ok' then return jsonb_build_object('etat', e.etat); end if;
  if exists (select 1 from ts_reponses where id = p_reponse and acces_id = x.id) then return jsonb_build_object('etat', 'deja'); end if;
  if exists (select 1 from ts_reponses where id = p_reponse) or not exists (select 1 from ts_acces_points where id = p_point and acces_id = x.id and retire_at is null) then return jsonb_build_object('etat', 'point'); end if;
  if (select count(*) from ts_reponses where acces_id = x.id and created_at > now() - interval '1 day') >= 50 then return jsonb_build_object('etat', 'plafond'); end if;
  -- 150 Mo de photos reçues par agence : l'offre gratuite de Supabase donne 1 Go pour toute la suite
  if (select coalesce(sum(octets), 0) from ts_reponses where agence_id = x.agence_id) + coalesce(p_octets, 0) > 157286400 then return jsonb_build_object('etat', 'place'); end if;
  return jsonb_build_object('etat', 'ok', 'dossier', x.agence_id || '/' || x.id || '/' || p_reponse);
end $$;

create or replace function public.ts_relais_repondre(p_empreinte text, p_point uuid, p_reponse uuid, p_texte text, p_nom text, p_fait boolean, p_photos text[], p_octets bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare x ts_acces;
begin
  -- verrou du lien : les plafonds tiennent même si plusieurs réponses arrivent ensemble
  select * into x from ts_acces where empreinte = p_empreinte and revoque_at is null and expire_at > now() for update;
  if not found then return jsonb_build_object('etat', 'eteint'); end if;
  if exists (select 1 from ts_reponses where id = p_reponse and acces_id = x.id) then return jsonb_build_object('etat', 'deja'); end if;
  if not exists (select 1 from ts_acces_points where id = p_point and acces_id = x.id and retire_at is null) then return jsonb_build_object('etat', 'point'); end if;
  if (select count(*) from ts_reponses where acces_id = x.id and created_at > now() - interval '1 day') >= 50 then return jsonb_build_object('etat', 'plafond'); end if;
  if coalesce(trim(p_nom), '') = '' or (coalesce(trim(p_texte), '') = '' and cardinality(coalesce(p_photos, '{}')) = 0 and not coalesce(p_fait, false)) then return jsonb_build_object('etat', 'vide'); end if;
  if cardinality(coalesce(p_photos, '{}')) > 5 or exists (select 1 from unnest(p_photos) f where f !~ ('^' || x.agence_id || '/' || x.id || '/' || p_reponse || '/[0-4]\.jpg$')) then return jsonb_build_object('etat', 'photo'); end if;
  insert into ts_reponses (id, point_id, acces_id, agence_id, texte, nom, fait, photos, octets)
    values (p_reponse, p_point, x.id, x.agence_id, left(trim(coalesce(p_texte, '')), 2000), left(trim(p_nom), 80), coalesce(p_fait, false), coalesce(p_photos, '{}'), greatest(coalesce(p_octets, 0), 0));
  return jsonb_build_object('etat', 'ok');
exception when unique_violation then return jsonb_build_object('etat', 'point');
end $$;

-- fichiers à effacer, remis au relais par paquets (les fichiers ne s'effacent que par l'interface de stockage de Supabase, jamais en SQL)
create or replace function public.ts_relais_fichiers(p_n int) returns table (seau text, chemin text) language sql security definer set search_path = public, pg_temp as $$
  delete from ts_fichiers_a_effacer f using (select g.seau, g.chemin from ts_fichiers_a_effacer g order by g.at limit least(greatest(p_n, 0), 500) for update skip locked) s
  where f.seau = s.seau and f.chemin = s.chemin returning f.seau, f.chemin $$;

-- ménage quotidien : accès éteints depuis 90 jours (réponses comprises), essais de plus d'un jour, fichiers restés sans fiche
create or replace function public.ts_acces_menage() returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from ts_acces where least(expire_at, coalesce(revoque_at, 'infinity')) < now() - interval '90 days';
  delete from ts_acces_essais where at < now() - interval '1 day';
  insert into ts_fichiers_a_effacer (seau, chemin)
    select o.bucket_id, o.name from storage.objects o where o.created_at < now() - interval '1 day'
      and ((o.bucket_id = 'tc-partage' and not exists (select 1 from ts_acces_points p where p.acces_id::text = split_part(o.name, '/', 2) and o.name = any (p.photos)))
        or (o.bucket_id = 'tc-reponses' and not exists (select 1 from ts_reponses r where r.id::text = split_part(o.name, '/', 3) and o.name = any (r.photos))))
    on conflict do nothing;
end $$;

create or replace function public.ts_relais_sante() returns jsonb language sql stable security definer set search_path = public, pg_temp as
$$ select jsonb_build_object('version', 1, 'seaux', (select count(*) from storage.buckets where id in ('tc-partage', 'tc-reponses') and not public)) $$;

-- Supabase donne par défaut l'exécution de toute fonction nouvelle à anon et authenticated : retirée, puis rendue au strict nécessaire
revoke execute on function public.ts_partage_place(), public.ts_acces_file(), public.ts_acces_publier(uuid, text, text, text, text, jsonb, text), public.ts_acces_revoquer(uuid),
  public.ts_acces_supprimer_projet(text), public.ts_reponse_suite(uuid, text, text), public.ts_relais_etat(text, text, boolean), public.ts_relais_ouvrir(text, text),
  public.ts_relais_verifier(text, text, uuid, uuid, bigint), public.ts_relais_repondre(text, uuid, uuid, text, text, boolean, text[], bigint),
  public.ts_relais_fichiers(int), public.ts_acces_menage(), public.ts_relais_sante() from public, anon, authenticated;
grant execute on function public.ts_partage_place(), public.ts_acces_publier(uuid, text, text, text, text, jsonb, text), public.ts_acces_revoquer(uuid),
  public.ts_acces_supprimer_projet(text), public.ts_reponse_suite(uuid, text, text) to authenticated;
grant execute on function public.ts_relais_ouvrir(text, text), public.ts_relais_verifier(text, text, uuid, uuid, bigint),
  public.ts_relais_repondre(text, uuid, uuid, text, text, boolean, text[], bigint), public.ts_relais_fichiers(int), public.ts_relais_sante() to service_role;

-- ===================== Ménage programmé (pg_cron déjà activé ; pg_net sert à réveiller le relais) =====================
do $do$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ts-acces-menage', '10 4 * * *', 'select public.ts_acces_menage()');
    if exists (select 1 from pg_extension where extname = 'pg_net') then
      perform cron.schedule('ts-acces-fichiers', '20 4 * * *', $c$select net.http_post(url := 'https://jkfxoapwpsbvporsfwho.supabase.co/functions/v1/entreprise', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"a":"menage"}'::jsonb)$c$);
    end if;
  else raise notice 'pg_cron absent : ménage non programmé'; end if;
end $do$;

-- Contrôle : cinq lignes, « oui » partout, et aucun droit pour anon.
select c.relname as "table", case when c.relrowsecurity then 'oui' else 'NON' end as "sécurité par ligne",
  case when has_table_privilege('anon', c.oid, 'select, insert, update, delete') then 'OUI, À CORRIGER' else 'aucun' end as "droits de la clé publique"
from pg_class c where c.oid in ('public.ts_acces'::regclass, 'public.ts_acces_points'::regclass, 'public.ts_reponses'::regclass, 'public.ts_acces_essais'::regclass, 'public.ts_fichiers_a_effacer'::regclass) order by 1;
