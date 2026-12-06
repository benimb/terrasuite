-- TerraSuite : suppression d'un compte par la personne elle-même (droit à l'effacement, RGPD art. 17).
-- À exécuter une fois dans Supabase (SQL Editor › New query › coller › Run). Peut être relancé sans dommage.
-- Repris dans serveur-central.sql pour une installation neuve.
--
-- ts_supprimer_compte(p_agence) :
--   - supprime le profil et le compte de connexion (auth.users) de la personne connectée ;
--   - si p_agence est vrai et qu'elle est le seul membre de son agence : supprime aussi toute la bibliothèque de l'agence
--     (projets, contacts, chantiers), ses contributions à la base commune et l'agence elle-même ;
--   - les photos et plans (stockage tc-blobs) sont effacés avant, par l'application, avec les droits de la personne.
create or replace function public.ts_supprimer_compte(p_agence boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); a uuid; n int; seul boolean; r jsonb := '{}'::jsonb;
begin
  if u is null then raise exception 'non connecté'; end if;
  select agence_id into a from ts_profils where user_id = u;
  select count(*) into n from ts_profils where agence_id = a;
  seul := a is not null and n <= 1;
  if p_agence and a is not null and not seul then raise exception 'l''agence a d''autres membres : seul votre compte peut être supprimé'; end if;
  if p_agence and seul then
    delete from tc_items where agence_id = a; get diagnostics n = row_count; r := r || jsonb_build_object('fiches', n);
    delete from ts_commun where agence_id = a; get diagnostics n = row_count; r := r || jsonb_build_object('base_commune', n);
  end if;
  -- contributions personnelles gardées pour l'agence (anonymes) mais détachées de la personne
  update ts_commun set contributeur = null where contributeur = u;
  delete from ts_profils where user_id = u;
  if p_agence and seul then delete from ts_agences where id = a; r := r || jsonb_build_object('agence', true); end if;
  delete from auth.users where id = u;
  return r || jsonb_build_object('compte', true);
end $$;
revoke execute on function public.ts_supprimer_compte(boolean) from public, anon;
grant execute on function public.ts_supprimer_compte(boolean) to authenticated;
