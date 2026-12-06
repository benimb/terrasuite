-- TerraSuite : durcissement du serveur central (audit du 04/12/2026), à exécuter une fois dans Supabase
-- (projet « terrasuite » › SQL Editor › New query › coller ce fichier › Run). Peut être relancé sans dommage.
-- Les mêmes réglages sont repris dans serveur-central.sql et incidents.sql pour une installation neuve.

-- 1. Relevé des problèmes : les fonctions qui ouvrent les tickets GitHub ne s'appellent plus de l'extérieur.
--    Avant : ts_incident_ticket(...) était appelable avec la clé publique (droit d'exécution par défaut), ce qui permettait
--    d'ouvrir des tickets sur le dépôt sans limite. Elles ne servent qu'au déclencheur interne.
revoke execute on function public.ts_incident_ticket(public.ts_incident_groupes, text, text, text) from public, anon, authenticated;
revoke execute on function public.ts_incident_regroupe() from public, anon, authenticated;
revoke all on public.ts_incident_groupes from anon, authenticated;
revoke select, update, delete on public.ts_incidents from anon, authenticated;

-- 2. Relevé des problèmes : plafond des envois (une boucle d'erreurs ou un envoi malveillant ne remplit plus la table).
--    Au-delà de 600 envois dans l'heure, tous appareils confondus, les envois suivants sont ignorés sans erreur.
create or replace function public.ts_incident_plafond() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.ts_incidents where cree > now() - interval '1 hour') >= 600 then return null; end if;
  return new;
end $$;
revoke execute on function public.ts_incident_plafond() from public, anon, authenticated;
drop trigger if exists ts_incidents_plafond on public.ts_incidents;
create trigger ts_incidents_plafond before insert on public.ts_incidents for each row execute function public.ts_incident_plafond();

-- 3. Tickets : 15 au plus par heure et 60 par jour (au lieu de 30 par heure).
create or replace function public.ts_incident_ticket(g public.ts_incident_groupes, extra text, page text, ua text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok text; h int; j int;
begin
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'github_token' limit 1;
  if tok is null then return; end if;
  select count(*) filter (where premier > now() - interval '1 hour'), count(*) filter (where premier > now() - interval '1 day')
    into h, j from public.ts_incident_groupes where ticket_envoye;
  if h >= 15 or j >= 60 then return; end if;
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
revoke execute on function public.ts_incident_ticket(public.ts_incident_groupes, text, text, text) from public, anon, authenticated;

-- 4. Profils : un membre ne peut modifier que son nom (avant : il pouvait se donner le rôle d'administrateur de son agence).
revoke update on public.ts_profils from anon, authenticated;
grant update (nom) on public.ts_profils to authenticated;

-- 5. Codes d'invitation des nouvelles agences : 12 caractères au lieu de 8 (plus difficiles à deviner).
alter table public.ts_agences alter column code_invit set default upper(substr(md5(gen_random_uuid()::text), 1, 12));

-- 6. Écritures directes refusées sur les tables gérées par des fonctions (la sécurité par ligne les refusait déjà ; double verrou).
revoke insert, update, delete on public.ts_agences, public.ts_commun from anon, authenticated;
revoke all on public.ts_agences, public.ts_profils, public.ts_commun, public.tc_items from anon;
revoke execute on function public.ts_mon_agence() from anon;

-- 7. Ménage des envois bruts de plus de 90 jours (annoncé dans la politique de confidentialité).
--    Nécessite l'extension pg_cron (Database › Extensions › pg_cron) ; sans elle, rien n'est fait : l'activer puis relancer ce fichier.
do $do$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ts-incidents-menage', '0 4 * * *', $c$delete from public.ts_incidents where cree < now() - interval '90 days'$c$);
  else raise notice 'pg_cron absent : ménage des incidents non programmé'; end if;
end $do$;

-- 8. Contrôle : chaque ligne ci-dessous doit afficher « sécurité par ligne : oui ».
select c.relname as "table", case when c.relrowsecurity then 'oui' else 'NON' end as "sécurité par ligne : oui",
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as "règles"
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;
