# Accès des entreprises sans compte, version LT : serveur

Étapes 1 à 3 sur 4 : serveur (installé le 31/12/2026), écran de l'architecte (`partage.js`, masqué ; essai : `index.html?partage=1`) et page de l'entreprise (`entreprise.html`, `entreprise/`, `entreprise-sw.js` à la racine du dépôt). Reste l'étape 4 : retour des réponses dans TerraChantier, confidentialité, guide.

## Partie serveur
- `acces-entreprises.sql` : tables, droits, plafonds, ménage. N'ajoute que des éléments nouveaux ; peut être relancé.
- `relais/entreprise.ts` : le relais, seul point d'entrée des entreprises (fonction Edge Supabase).
- `relais/essais/` : essais d'intrusion sur données fictives.

## Installation dans Supabase (une fois)
1. **Script** : projet « terrasuite » › SQL Editor › New query › coller `acces-entreprises.sql` › Run. Le tableau final doit afficher cinq lignes, « oui » et « aucun » partout.
2. **Relais** : Edge Functions › Deploy a new function › Via Editor. Nom : `entreprise` (exactement). Remplacer le code proposé par celui de `relais/entreprise.ts`, puis Deploy.
3. **Accès sans compte** : dans les détails de la fonction, désactiver la vérification du jeton (« Verify JWT »). L'entreprise n'a pas de compte ; c'est la clé du lien que le relais vérifie.
4. **Contrôle** : onglet de test de la fonction, méthode POST, corps `{"a":"sante"}`. Réponse attendue : `{"etat":"ok","base":{"version":1,"seaux":2}}`.

Aucune clé n'est à copier : Supabase fournit la clé secrète au relais. Ne jamais l'écrire dans le code ni la transmettre.

## Plafonds
| Sujet | Limite |
|---|---|
| Durée d'un lien | 30 jours après la dernière publication |
| Liens actifs | 100 par agence |
| Points par lien, photos par point | 200, 10 |
| Réponses | 50 par jour et par lien |
| Photos d'une réponse | 5, de 3 Mo au plus |
| Photos reçues | 150 Mo par agence |
| Photos partagées | 1 000 par agence, de 1 Mo au plus |
| Ouvertures, envois | 120 et 60 par heure et par lien |
| Conservation | 90 jours après l'extinction du lien |

Ces valeurs conviennent à l'offre gratuite de Supabase (1 Go de fichiers pour toute la suite, sans sauvegarde). Passer à l'offre Pro avant d'envoyer des liens à de vraies entreprises.

## Désinstaller
Supprimer la fonction `entreprise` suffit à éteindre tous les liens.

## Refaire les essais
Dans un dossier hors du dépôt, avec PostgreSQL 16 et sans être root : `npm i pg deno`, puis `node <dépôt>/TerraChantier/relais/essais/essais.mjs`. L'interface REST et le stockage de Supabase y sont simulés ; la base et le relais sont réels.
