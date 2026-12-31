# TerraSuite : guide utilisateur

## 1. Présentation

TerraSuite réunit dans une seule application web tout le suivi d'un projet d'architecture, de l'esquisse à la fin de la garantie de parfait achèvement. Le projet est au centre : on le crée une fois, puis chaque phase reprend ses données (adresse, maître d'ouvrage, lots, entreprises).

Adresse : [suite.terraform.archi](https://suite.terraform.archi/). Version décrite : TerraSuite 0.12.66 (bêta), décembre 2026.

**Ce que contient la suite**

| Application | Rôle | Où la trouver |
| --- | --- | --- |
| TerraModel | Maquette 3D type SketchUp : volumes, enveloppe du PLU, variantes, ensoleillement, rendu, plans de permis | ESQ › Maquette 3D |
| TerraGeo | Étude de parcelle : cadastre, PLU, servitudes, risques, vue 3D du site | ESQ › Site |
| TerraEstim | Estimation, base de prix, DPGF, CCTP, comparaison des devis | ESQ, AVP, PRO / DCE, Analyse des offres |
| TerraPlanning | Planning de Gantt d'études, de chantier ou d'agence ; export MS Project | Onglet Planning |
| TerraChantier | Visites, photos localisées sur plans, comptes-rendus, réserves | Chantier, OPR |
| TerraDocs | Catalogue des produits et fiches techniques, classés par lot | PRO / DCE › Produits, Bibliothèques |
| TerraContacts | Carnet de contacts : MOA, BET, entreprises et lots | Fiche et intervenants, Bibliothèques |
| TerraSourcing | Veille des appels d'offres publics | Bibliothèques › Veille appels d'offres |

**Appareils** : PC, tablette et téléphone, dans un navigateur récent (Chrome ou Edge de préférence ; Safari sur iPhone). L'application s'installe comme une appli (voir section 6) et fonctionne hors réseau : les données se synchronisent au retour de la connexion.

## 2. Premiers pas

Cinq minutes suffisent pour créer son compte et son agence, puis essayer la suite sur le projet exemple.

**Créer son compte et son agence**

1. Ouvrez [suite.terraform.archi](https://suite.terraform.archi/) sur ordinateur.
2. Cliquez sur « Se connecter », en haut de l'accueil.
3. Saisissez votre e-mail, choisissez un mot de passe (« Afficher » permet de le relire), puis « Créer mon compte ».
4. Cliquez sur le lien de confirmation reçu par e-mail, puis revenez vous connecter.
5. Dans « Votre agence » : votre nom, le nom de l'agence, acceptez les conditions, puis « Créer l'agence ».

Un collègue qui rejoint une agence existante saisit le code d'invitation et clique sur « Rejoindre l'agence ». Chaque agence ne voit que ses propres projets.

Sans compte, la suite fonctionne aussi : les données restent alors dans le navigateur de cet appareil.

**Renseigner le profil de l'agence**

Accueil › « Profil de l'agence » : logo, adresse, architectes. Ces informations figurent en tête des comptes-rendus, des PV et des documents imprimés. Le profil se complète ou se corrige à tout moment.

**L'accueil : trois choix**

| Choix | Pour quoi faire |
| --- | --- |
| Travailler sur un projet | Rouvrir un projet en cours (liste des projets) |
| Créer un projet | Code, nom, phase ; le reste se complète au fil des phases |
| Utiliser une application | Sans projet : maquette 3D, étude de parcelle, planning, estimation, visites. Pour un essai ou une étude rapide ; le travail peut être rattaché plus tard à un projet |

Sous les choix : « Cette semaine » (réunions, réserves et échéances de tous les projets), « Profil de l'agence », « Bibliothèques », « Compte et appareils ».

**Essayer avec le projet exemple**

Tant qu'aucun projet n'existe, l'accueil propose d'abord « Explorer le projet exemple », puis « Étudier une parcelle » et « Créer un projet », avec une liste « Prise en main » en cinq étapes. Le projet exemple est une maison de ville en chantier, remplie de façon cohérente : intervenants, lots et entreprises, permis, règles du PLU de la zone UC91Jb2 (ESQ › Règles du PLU), maquette 3D sur la parcelle BH 83 (ESQ › Maquette 3D : maison R+1 et combles, extension sur jardin, gabarit théorique du PLU sur le calque PLU : bande principale de 18 m à 19,5 m, bande secondaire à 13,5 m ; surfaces par niveau), placée d'elle-même dans la vue 3D de TerraGeo (ESQ › Site), avec les bâtiments voisins en gris, verrouillés, pour se repérer, estimation PRO, offres reçues ligne à ligne, marchés, planning des travaux, deux comptes-rendus de chantier, réserves. C'est le moyen le plus rapide de tout parcourir.

Dans la vue d'ensemble, le badge de chaque carte indique l'avancement de la mission (passée, en cours) ; la ligne en gras indique ce qui est saisi dans TerraSuite.

**Se repérer**

- Sur PC, la colonne de gauche liste les projets et donne accès aux bibliothèques communes.
- Sur téléphone, la barre du bas donne Accueil, Projets, Photo et Bibliothèques.
- Sur téléphone, le bouton coloré en haut d'un projet ouvre toutes les rubriques : une ligne par phase, à sa couleur, dans l'ordre de la mission.
- Chaque bouton montre au survol (ou par un appui long au doigt) son nom, son raccourci clavier et une ligne d'explication.
- Chaque rubrique affiche une aide courte à la première visite ; le bouton ⓘ de l'en-tête la rouvre.
- Le champ « Chercher » en haut de la colonne de gauche, puis Entrée, cherche dans toute l'agence : projets, contacts, produits, articles de CCTP, comptes-rendus et réserves.

## 3. Le projet

Un projet s'ouvre sur des onglets qui suivent les phases de la mission, plus deux onglets transversaux : Planning et Fiche et intervenants. Chaque onglet a ses sous-onglets ; les applications s'y ouvrent directement sur le projet.

**Créer un projet** : Accueil › « Créer un projet », puis code, nom et phase en cours. Commencez ensuite par la Fiche (adresse, maître d'ouvrage, intervenants, lots) : toutes les rubriques la reprennent.

**Les onglets et leurs rubriques**

| Onglet | Rubriques | Application |
| --- | --- | --- |
| Vue d'ensemble | État du projet, prochaines étapes, « Partager l'état du projet » | TerraSuite |
| ESQ (esquisse) | Programme, Site, Règles du PLU, Incendie et accessibilité, Maquette 3D, Estimation | TerraGeo, TerraModel, TerraEstim |
| AVP (avant-projet, permis) | Plans et notice, Estimation, PC, DP, modificatifs | TerraEstim, TerraSuite |
| PRO / DCE | Estimation, Descriptif (CCTP), Produits, Dossier DCE | TerraEstim, TerraDocs |
| Analyse des offres | Devis d'entreprises, Rapport d'analyse, Marchés | TerraEstim, TerraSuite |
| Chantier | Visites et CR, Ordres de service, Situations | TerraChantier, TerraSuite |
| OPR | Réserves, PV d'OPR | TerraChantier, TerraSuite |
| Réception | PV de réception et levée des réserves, DOE et DIUO | TerraSuite |
| GPA | Désordres signalés, Fin de GPA | TerraSuite |
| Planning | Planning d'études et de chantier | TerraPlanning |
| Fiche et intervenants | Fiche, intervenants, lots du marché et entreprises retenues | TerraContacts |

**Ce que fait chaque rubrique**

- **Programme** : locaux et surfaces utiles par bâtiment et niveau, saisis ou importés ; comparés en direct à la maquette 3D.
- **Site** : la parcelle choisie dans TerraGeo sert à l'enveloppe du PLU, au bandeau du projet et à l'indice de prix du lieu.
- **Règles du PLU** : « Récupérer le règlement » lit le règlement de la zone ; les règles retenues (hauteur, emprise, reculs, pleine terre) définissent l'enveloppe constructible de la maquette. La carte « Pièces du PLU » ouvre le règlement écrit, les plans de zonage, les OAP et le PADD publiés au Géoportail de l'urbanisme ; la recherche dans tout le règlement retrouve les définitions (par exemple la façon de mesurer la hauteur), page par page.
- **Incendie, accessibilité** : classement du bâtiment (habitation, ERP, IGH, lieu de travail) et exigences correspondantes, contrôlées sur la maquette.
- **PC, DP, modificatifs** : numéros, dates de dépôt et de délivrance, délais d'instruction et de recours, pièces demandées. Les modificatifs restent rangés avec leur permis.
- **Dossier DCE** : assemblage du dossier de consultation (CCTP par pièce, DPGF vierges par lot, plans, planning).
- **Rapport d'analyse, Marchés** : comparaison des offres, entreprise retenue et montant par lot, repris dans les intervenants, le planning et le chantier.
- **Ordres de service, Situations** : OS de démarrage et modificatifs ; avancement et montants par lot et par mois, visa de l'architecte.
- **PV d'OPR, PV de réception, levée des réserves** : reprennent les réserves relevées dans TerraChantier ; impression avec l'en-tête de l'agence.
- **DOE, DIUO, GPA** : dossiers reçus par lot, désordres signalés pendant l'année de parfait achèvement, courrier de fin de GPA.

**Partager l'état du projet** (Vue d'ensemble) : produit une page autonome (lots, marchés, autorisations, réunions, réserves ouvertes) à envoyer au maître d'ouvrage ou aux entreprises.

**Carte des projets** (Projets › « Carte », ou « Carte et itinéraire » dans la Vue d'ensemble) : chaque projet est placé d'après son étude de site ou son adresse, à la couleur de sa phase. Un appui sur un projet donne l'itinéraire (Waze, Google Maps, Plans sur iPhone et Mac) et l'ouvre. « Ma position » donne la distance à vol d'oiseau. Ouverte depuis un projet, la carte montre aussi ses photos de chantier, quand le fichier contient sa position GPS. Contour en pointillé : position approximative, l'adresse est à préciser dans la fiche.

**Plein écran** : le bouton « Plein écran » de l'en-tête agrandit l'application ouverte sans rien fermer (étude, vue 3D, saisie en cours) ; le même bouton ou Échap en sort. Ctrl + clic l'ouvre dans un nouvel onglet.

## 4. Les applications

Chaque application s'ouvre soit dans un onglet du projet (elle travaille alors sur ce projet), soit seule depuis Accueil › « Utiliser une application ».

### 4.1 TerraModel : maquette 3D

Modeleur de volumes inspiré de SketchUp, posé sur la parcelle du site. Ses surfaces par niveau alimentent l'estimation, ses niveaux les plans du chantier.

**Outils de dessin et de modification**

| Outil | Touche | Outil | Touche |
| --- | --- | --- | --- |
| Sélection | Espace | Pousser / tirer | P |
| Ligne | L | Déplacer (Ctrl : copier, puis x5 ou /5 pour un réseau) | M |
| Rectangle | R | Rotation | Q |
| Cercle | C | Décalage (comme DECALER d'AutoCAD) | F |
| Polygone | G | Suivez-moi | U |
| Arc | A | Peindre (Alt : pipette) | B |
| Gomme | E | Mètre et lignes de construction | T |
| Orbite (bouton du milieu) | O | Cotation | D |
| Panoramique (glisser avec le bouton droit) | H | Annuler / Rétablir | Ctrl+Z / Ctrl+Y |

Autres commandes utiles : Grouper (Ctrl+G), Copier (Ctrl+C), Coller (Ctrl+V), Coller sur place (Ctrl+Maj+V). Après chaque action, l'outil revient à la Sélection, sauf option « Garder l'outil actif » (menu Options) ou double-clic sur l'outil.

**Trouver une commande** : F3 (ou le bouton Rechercher) ouvre la recherche par nom, en français ou avec le mot de SketchUp. Le clic droit propose les commandes utiles à ce qui est visé. Options › Raccourcis clavier permet de changer chaque touche ou de prendre celles de SketchUp. Double-clic : face et ses arêtes, ou ouvrir un groupe ; triple-clic : tout le volume.

**Groupes** : un groupe peut en contenir d'autres ; une barre indique le groupe ouvert et permet de remonter d'un niveau.

**Autres outils** : rectangle incliné, congé et chanfrein (Maj+F), prolonger un trait, diviser une arête, perspective à deux points, angle du nord.

**Vues et coupes** : boîte de coupe à six poignées (Outils de vue), hachures par matériau dans les coupes (Affichage), seconde vue dans un coin de l'écran, personnages et arbres toujours tournés vers la vue.

**Cotes** : cote d'angle (Maj+D) ; les cotes suivent la géométrie modifiée. En mise en page, « + Cote » et « + Texte » annotent directement la feuille.

**Textures** : clic droit › « Texture : punaises » redresse une photo de façade par quatre points.

**Échanges** : import SketchUp (.skp), IFC, DWG, DXF, OBJ, COLLADA, glTF, STL, et relevés LAS, PLY ou XYZ en nuage de points ; export .skp, IFC, DXF, USDZ (réalité augmentée sur iPhone) et page de consultation HTML à envoyer au maître d'ouvrage.

**Panneaux** (à droite de l'écran) : propriétés, matériaux, calques, composants, niveaux, vues et caméras, ombres, rendu.

**Fonctions d'étude**

- **Enveloppe constructible** : parcelle, reculs, hauteur, emprise et pleine terre repris du PLU ; bandes principale et secondaire avec leur emprise propre, retrait des limites proportionnel à la hauteur (L ≥ H/2, en gradins d'un étage), attique en retrait sur voie, prospect sur voie H ≤ L + x (largeur de la voie mesurée sur le cadastre, modifiable).
- **Bâtiments voisins** (panneau de l'enveloppe) : bâtiments existants autour de la parcelle (BD TOPO de l'IGN), en volumes gris verrouillés sur le calque Existant ; rayon réglable de 30 à 300 m. Leur pied est posé sur le relief quand la maquette a un terrain (Plus › Relief du site, ou terrain modelé) ; sinon au niveau 0, au même plan que le sol plat de la maquette. Sur un terrain en pente, chargez le Relief du site pour les voir à leur altitude. Ils ne comptent pas dans les surfaces ni dans le cadrage de la vue (Zoom étendu cadre le projet).
- **Variantes de volumes** dans l'enveloppe (plot, barre, L, U, îlot, tours sur socle) : SDP, niveaux, emprise, rendement ; recoupées étage par étage par l'enveloppe (bandes, gradins, attique) ; tableau de comparaison, puis « Retenir ».
- **Programme** (Plus › Programme) : locaux du programme (nom, nombre, surface utile, niveau, exigences) comparés en direct à la maquette : surface utile, plancher à prévoir (SU ÷ 0,82, réglable), plancher brut et écart. « Répartir dans les volumes » (volumes sélectionnés, sinon tous) place les noyaux (escalier, ascenseur, gaines) aux mêmes places à tous les niveaux, puis les locaux niveau par niveau en blocs colorés étiquetés, au niveau demandé sinon de bas en haut ; le reste devient circulation, les locaux sans place sont signalés, la distance au noyau le plus proche est contrôlée (alerte au-delà de 40 m, indicatif). Les blocs sont sur le calque Programme, hors des surfaces, à reprendre à la main ; « Rayons X » les montre à travers les volumes, « Effacer les blocs » les retire.
- **Du volume au bâtiment** : murs, planchers, toitures-terrasses et acrotères tirés des volumes ; les noyaux du programme deviennent des voiles en béton et percent les planchers (trémies).
- **Mise à jour en chaîne** : programme, volumes, locaux, bâtiment et métrés de l'estimation, sans refaire les étapes validées.
- **Ensoleillement** : heures de soleil sur les façades et au sol, voisins avec et sans le projet, planche des trois dates.
- **Terrain** : relief IGN repris de TerraGeo, bac à sable (modeler, tamponner, projeter).
- **Calques** : Existant, Projet, À démolir, Terrain, Tracé, Mobilier, Végétation ; visibilité, couleur, verrouillage.
- **Composants paramétrables** : lames, escalier, garde-corps, trame de poteaux.

**Présentation et sorties**

- Vues enregistrées et caméras (compatibles avec TerraGeo), annotations sur la vue figée ou sur un tableau blanc.
- Rendu réaliste par lancer de rayons (soleil, ciel, ombres douces, reflets), image PNG ; plans, façades et axonométries en vraie projection parallèle ; débruitage en fin de calcul (case « Effacer le grain », navigateur avec WebGPU) ou à la demande après un arrêt ; aspect (non métallique, métal, verre) et brillance réglables par matériau dans le panneau Matériaux. Les motifs du rendu (brique, tuile, bois, zinc…) s'affichent aussi dans la vue de travail (Affichage › Motifs). La bibliothèque comprend le RheinZink à joint debout (bleu-gris, graphite) et le métal déployé ajouré. Il s'arrête quand on tourne la vue, sauf option contraire.
- Planche A3 de réunion : perspective, plan des reculs, chiffres du projet, ensoleillement au 21 décembre.
- Plans de permis : plan de masse (PC2), coupe (PC3), façades (PC5), à l'échelle, avec cartouche.
- Fichier › Mise en page et PDF : pages A4 à A0, fenêtres de vues à l'échelle.
- Import : SketchUp (.skp de toutes versions jusqu'à 2026, avec groupes, composants, textures, balises et scènes ; 150 000 faces au plus), IFC (la voie à suivre pour une maquette d'ArchiCAD ou de Revit), DWG, DXF (tracé 2D pour dessiner dessus, ou faces 3D ; les volumes pleins ACIS ne sont pas lus), OBJ, COLLADA, glTF, STL, images. Le fichier peut être déposé sur la vue ; il est lu sur l'appareil, sans envoi.
- Export : SketchUp (.skp au format 2017, lu par les versions suivantes), IFC (BIM), DXF 2D et 3D, SVG, OBJ, glTF (Blender), COLLADA, STL, KMZ, rapport des entités pour Excel.

### 4.2 TerraGeo : étude de parcelle

Rassemble les informations géographiques et urbanistiques d'une parcelle dans une fiche.

- **Parcelle** : cliquer sur la carte sélectionne la parcelle cadastrale ; Maj + clic ou « + Ajouter des parcelles » en sélectionne plusieurs. Hors de France ou sans cadastre : dessiner le contour du terrain.
- **Zonage PLU** : limites et noms de toutes les zones visibles, à partir de l'échelle du quartier. La fiche donne le règlement écrit et les plans de zonage de la commune.
- **Calques** : cartes du PLU (zonage, prescriptions, servitudes) du Géoportail de l'urbanisme, couches IGN, photo aérienne IGN ou Esri (monde entier), OpenStreetMap.
- **Vue 3D du site** : bâtiments BD TOPO, relief IGN, toitures LiDAR HD, photo aérienne plaquée, arbres OpenStreetMap (bouton « Arbres » pour les masquer, aussi dans les exports) ; vue 3D photoréaliste Google (affichage seul).
- **Repère de la parcelle** : dans la vue 3D, la parcelle étudiée est teintée en orange, entourée d'une clôture orange et signalée par une étiquette à son nom, toujours visible au-dessus des toits ; les bâtiments de la parcelle sont soulignés en orange. La vue s'ouvre cadrée sur la parcelle ; « ⌖ Parcelle » y revient. Le repère se masque dans Options. Une maquette TerraModel qui porte sa position (projet exemple) se place d'elle-même, avec le gabarit du PLU en violet translucide.
- **Vue piéton** : marcher dans la rue avec les flèches du clavier ; photos de rue Panoramax ou Google Street View.
- **Projet dans le site** : masquer des bâtiments existants et placer la maquette TerraModel ; caméras avant / après.
- **Environnement** : équipements et services OpenStreetMap dans un rayon de 500 m.
- **Export de la vue 3D** (bouton Exporter de la vue 3D) : DXF 3D en Lambert-93 et altitudes NGF (AutoCAD, ArchiCAD, Revit, SketchUp Pro), glTF .glb (Blender, Twinmotion, SketchUp 2024 et suivants), COLLADA .dae (SketchUp toutes versions, Fichier › Importer ; un groupe par calque), OBJ, image de la vue. glTF, COLLADA et OBJ sont en repère local en mètres, l'origine Lambert-93 est notée dans le fichier.
- **Sorties** : imprimer les planches, imprimer la fiche en PDF, exporter ou importer les fiches (.json). « Reporter dans le projet » renvoie adresse, commune et parcelles vers la fiche du projet.

### 4.3 TerraEstim : estimation, DPGF, CCTP

Estimation par lot, DPGF pour les entreprises et CCTP reliés aux lignes. Les prix viennent des devis (DPGF) d'entreprises que vous importez : chacun alimente la base de prix de l'agence, revalorisé à la date choisie et ramené au lieu du projet. Une base neuve contient les prestations types avec des prix de référence TerraSuite (médianes de DPGF réelles, sans nom ni projet, ou à défaut prix indicatifs, marqués « réf. »), remplacés par vos propres devis dès que vous les importez ; un prix peut aussi être saisi à la main.

| Onglet | Contenu |
| --- | --- |
| Accueil | Point de départ et dernières estimations |
| Bibliothèque | Base de prix de l'agence (prestations, prix de référence, produits TerraDocs) |
| Estimations | Estimatifs par lot, de l'esquisse au PRO / DCE |
| CCTP | Articles de CCTP types ou propres au projet |
| Devis d'entreprises | DPGF reçues, comparées ligne à ligne à l'estimation |
| Indices et réglages | Indice du lieu (1 = médiane des départements), revalorisation INSEE |

- **Faire une estimation** : « Nouvelle estimation », puis ajoutez des prestations tirées de la base de prix (prix de vos DPGF importées, ou saisis). Les métrés de la maquette 3D se mettent à jour d'eux-mêmes ; une quantité saisie à la main est gardée, une ligne de métré supprimée ne revient pas (« Rétablir »), la prestation de chaque métré se choisit dans une liste et les menuiseries peuvent se compter à l'unité (nombre de baies) ; les acrotères donnent leur longueur (béton, relevés d'étanchéité, couvertines, en mètres linéaires). Les voiles des noyaux et les murs extérieurs en béton armé reçoivent d'office un prix indicatif de construction neuve (marqué « réf. », environ 750 et 700 € HT/m³ tout compris, avant indice du lieu) ; ce sont des estimations de TerraSuite, pas des prix d'offres : les autres prestations restent au choix dans la liste, et vos devis les remplacent.
- **Lieu du projet** : un indice de prix selon l'adresse s'applique aux prix de référence (environ 1,3 à Paris). Les prix saisis à la ligne ne changent pas.
- **Lots du marché** : l'estimation suit la nomenclature commune (lots 00 à 20 ; le VRD, code 18, vient en tête, juste après les prescriptions communes) ; les lots et sous-lots se regroupent ensuite en lots du marché pour obtenir le découpage réel du chantier.
- **CCTP** : chaque ligne renvoie à un article de CCTP (plusieurs lignes peuvent partager un article). Le CCTP ne donne jamais de quantités, qui relèvent de la DPGF.
- **Exports** : estimatif Excel ou PDF, DPGF vierge Excel, CCTP Word (.docx) par lot, export pour TerraPlanning (entreprises par lot).
- **Offres** : « Importer une DPGF » (Excel, OpenDocument, CSV, ou tableau collé depuis Excel). Les devis se comparent ligne à ligne et leurs prix enrichissent la base.

### 4.4 TerraPlanning : planning

Planning de Gantt d'études, de chantier ou d'agence, et frises chronologiques.

- **Créer** : « Nouveau planning » à partir d'un modèle, « Nouvelle frise », ou « Importer un fichier » (.json de l'application, MS Project XML).
- **Saisie** : tâches, durées, liens avec décalage (-5 j pour un chevauchement, 2 sem pour une attente, « é » pour des jours calendaires), niveaux (Alt+Maj+← / →), jours exceptionnellement travaillés.
- **Sélection** : Ctrl + clic sur un numéro ajoute une ligne, Maj + clic une plage ; Ctrl+C / Ctrl+V copient et collent ; zoom par Ctrl + molette.
- **Entreprises** : « Importer les lots de TerraEstim », puis l'entreprise de chaque lot s'écrit dans la colonne Entreprise.
- **Consultation** : suivi d'avancement ; une tâche en retard sur sa fin prévue ou sur la référence est signalée.
- **Mise en page** : format, colonnes, cartouche, puis export PDF.
- **Exports** : MS Project XML (2003 à 365, ProjectLibre), MS Project 98 et 2000, Excel et outils en ligne, PDF.

### 4.5 TerraChantier : visites, comptes-rendus, réserves

Photos prises sur place, localisées sur les plans, et comptes-rendus rédigés sur tablette ou PC.

1. **Préparer le chantier** : intervenants, lots et entreprises sont repris du projet. Importez les plans de niveaux en PDF (« + Plan PDF ») : un PDF de plusieurs pages donne un niveau par page ; nommez chaque niveau (Sous-sol, RDC, R+1…).
2. **Visite** : prenez ou importez des photos. Touchez le plan pour placer le repère, puis le point visé pour la direction. Chaque photo porte une localisation, un texte et un destinataire. « Annoter » ajoute flèche, cercle, texte ou cote (valeur saisie, non mesurée) ; la version annotée part dans les CR, les réserves et les PDF, l'original est conservé. Pour retrouver une photo, cherchez dans l'onglet Photos par mot (pièce, entreprise, texte d'une question ou d'une réserve) ou ouvrez « Filtres » : lot, entreprise, local, date, usage.
3. **Compte-rendu** : « + Nouveau compte-rendu », par type de réunion (chantier, préparation, OPC, synthèse, maîtrise d'ouvrage, interne). Les présences tiennent sur une ligne par intervenant avec « Condenser » (d'office au téléphone) ; touchez un nom pour voir ses lots et son contact. Les questions non réglées du CR précédent sont reprises en questions en cours. « Importer un CR (Word, PDF, photo) » reprend un compte-rendu existant, Word (.docx ou ancien .doc), PDF, ou photo d'un CR papier : numéro, date, présences et questions par lot sont relevés, à relire avant de créer le CR. Un PDF scanné ou une photo est lu par reconnaissance du texte, sur l'appareil, sans envoi : relisez les chiffres et les dates.
4. **Dicter** : un micro se trouve à droite de chaque champ de saisie (sauf codes et numéros). Dans un texte, la dictée s'ajoute ; dans un champ d'une ligne, elle remplace. Sur la fiche d'une photo, le micro choisit aussi le lot (« lot 7 » ou « plâtrerie »), les destinataires (« Durand et Elec Services », « enlève Durand ») et l'émetteur. Dites « virgule », « point » en fin de phrase, « à la ligne » ; « R plus 2 » s'écrit R+2. Touchez de nouveau le micro pour finir, puis relisez. Chrome, Edge et Safari transcrivent en général par leur propre service, avec du réseau ; Firefox à jour, sur ordinateur, le fait sur l'appareil après un premier téléchargement. À défaut, utilisez le micro du clavier du téléphone. TerraSuite ne garde que le texte.
5. **Diffusion** : PDF complet, PDF par destinataire, ou Excel.
6. **Points de contrôle** (rubrique Chantier, avant les OPR) : listes de points à contrôler pendant les travaux, avant qu'un ouvrage soit recouvert. « + Contrôle » part d'un modèle fourni, rangé dans l'ordre du chantier et à adapter à votre marché, ou d'un modèle de l'agence. Chaque point est conforme, non conforme ou sans objet ; un défaut reçoit remarque et photos, puis devient une question du compte-rendu ou une réserve. « Modèles » crée et modifie vos listes, communes à tous les chantiers. PDF en un bouton.
7. **Réserves** (rubrique OPR) : relevées par lot sur les plans, avec photo ; reprises dans le PV d'OPR, puis dans la levée des réserves (rubrique Réception).

Le bouton « Photo » de la barre du bas, sur téléphone, ouvre directement la visite du dernier projet consulté.

### 4.6 TerraDocs : produits et fiches techniques

Catalogue des produits classés par lot (plâtrerie, façades, mobilier…), avec liens directs vers les documents des fabricants.

| Onglet | Contenu |
| --- | --- |
| Produits | Liste filtrable : fiches techniques, DoP, FDES, avis techniques |
| Explorer | Schémas d'ouvrage : choisir un lot, une partie d'ouvrage puis un type de matériau pour trouver les produits et les fabricants |
| Lots | Classement par lot de la nomenclature commune |
| Ressources | Bases officielles (FDES et PEP, avis techniques…) |

- **Critères** (Explorer) : au-dessus des produits d'un lot, des pastilles cumulables restreignent la liste (pour les menuiseries extérieures : rupture de pont thermique, très isolant, profils minimaux, grands formats, acoustique, anti-effraction, coupe-feu, motorisé, solaire, rénovation, bas carbone). Plusieurs pastilles allumées ne gardent que les produits qui les remplissent toutes.
- Ajouter : coller un lien, créer une fiche avec « + Produit », « Importer un CSV » ou « Importer des favoris du navigateur ».
- Dans un projet (PRO / DCE › Produits), la liste se limite aux produits prescrits pour ce projet.
- Sorties : imprimer la liste par lot, exporter en CSV (Excel) ou JSON.

### 4.7 TerraContacts : contacts et intervenants

Carnet de l'agence (maîtres d'ouvrage, BET, entreprises et leurs lots), où puisent la fiche du projet, les comptes-rendus, l'estimation et le planning.

- « + Nouveau contact », ou import et export Excel.
- Dans un projet, Fiche et intervenants : code, adresse, maître d'ouvrage, intervenants, lots du marché et entreprises retenues.
- Un lot sans entreprise peut recevoir automatiquement la seule entreprise du carnet qui déclare ce lot.

### 4.8 TerraSourcing : veille des appels d'offres

Veille des appels d'offres publics (BOAMP et plateformes), collectée chaque jour.

| Onglet | Contenu |
| --- | --- |
| Recherche | Avis filtrés par mots-clés, mots exclus, domaines et départements |
| Veilles | Critères enregistrés, relancés automatiquement |
| Suivi des réponses | Avis retenus, état de la réponse |
| Attributions | Marchés attribués par un acheteur |
| Refusés | Avis classés « pas intéressé » |

- « Enregistrer ces critères comme veille » transforme une recherche en veille.
- « Importer l'analyse de Claude » charge l'analyse d'un dossier de consultation préparée dans une conversation avec Claude.
- « Exporter tout » : un tableau par ligne de suivi, pour Excel.

## 5. Données communes et sauvegarde

Ce qui sert à tous les projets est rangé à part, dans **Bibliothèques** (colonne de gauche sur PC, barre du bas sur téléphone).

| Bibliothèque | Contenu | Application |
| --- | --- | --- |
| Catalogue des produits | Produits et fiches techniques, à chercher ou à feuilleter | TerraDocs |
| Base de prix | Prestations et prix de référence de l'agence | TerraEstim |
| Articles de CCTP types | Bibliothèque de rédaction | TerraEstim |
| Contacts | Maîtres d'ouvrage, BET, entreprises et leurs lots | TerraContacts |
| Veille appels d'offres | Recherches, veilles, suivi des réponses | TerraSourcing |

Chaque bibliothèque s'ouvre dans la suite ou en grand avec « Plein écran ».

**Où sont les données**

- Tout est d'abord enregistré sur l'appareil, ce qui permet de travailler hors réseau.
- Avec un compte, les données de l'agence (projets, estimations, plannings, études de site, produits, chantiers, photos et plans) sont synchronisées entre tous ses appareils et ses membres.
- L'état s'affiche dans la colonne de gauche : « Synchronisé », « Synchronisation… », « Hors réseau, enregistré ici » ou « Enregistré sur cet appareil » (sans compte).
- Si une même fiche est modifiée sur deux appareils, la modification la plus récente l'emporte.
- Compte et appareils › « Voir ce qui est envoyé » montre ce qui part vers la base commune, après anonymisation (noms, adresses, maîtres d'ouvrage retirés).

**Annuler une erreur** : le bouton ↶ (Ctrl+Z) annule les 10 dernières opérations, ↷ (Ctrl+Y) les rétablit. Dans un champ de saisie, Ctrl+Z annule la frappe.

**Garder une copie** : chaque application exporte ses données (Exporter ▾) : fiches TerraGeo et TerraDocs en JSON ou CSV, plannings en .json et MS Project, estimations en Excel, PDF et Word, maquettes en IFC, DXF, OBJ… Pendant la bêta, gardez une copie de ce que vous ne pourriez pas perdre.

## 6. Pratique

### 6.1 Installer sur PC, tablette ou téléphone

Une seule application, à la même adresse sur tous les appareils.

- **PC (Chrome, Edge)** : Compte et appareils › « Installer », ou l'icône d'installation de la barre d'adresse.
- **Android** : menu du navigateur › « Ajouter à l'écran d'accueil ».
- **iPhone, iPad** : dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».

Sur téléphone, l'interface se réduit à l'essentiel : barre du bas (Accueil, Projets, Photo, Bibliothèques) et volets modifiables au doigt. Un appui long sur un bouton affiche son infobulle.

### 6.2 Raccourcis communs

| Action | Raccourci |
| --- | --- |
| Annuler | Ctrl+Z |
| Rétablir | Ctrl+Y (ou Ctrl+Maj+Z) |
| Copier, coller | Ctrl+C, Ctrl+V |
| Zoomer (planning, plans) | Ctrl + molette |
| Sortir du plein écran, abandonner une commande | Échap |

Les raccourcis propres à la maquette 3D sont au 4.1 ; chaque infobulle rappelle le raccourci de son bouton.

### 6.3 Signaler un problème

Les erreurs du logiciel, les fichiers ou services qui ne répondent pas (cadastre, PLU, BOAMP…) et les liens morts sont relevés automatiquement, sans donnée personnelle ni contenu de projet, et rejoignent la liste des corrections à faire.

Pour ce qu'un programme ne voit pas (résultat faux, fonction qui manque, libellé peu clair), cliquez sur « Signaler » en bas à gauche, ou Compte et appareils › « Signaler un problème », et décrivez-le en une phrase. Inutile de proposer une correction.

### 6.4 Limites de la version bêta

- Les prix de référence de la base publique (médianes de DPGF réelles, sinon prix indicatifs) sont des repères : beaucoup reposent sur une seule offre, et les prix indicatifs ne viennent pas d'offres. Vos propres devis importés les remplacent prestation par prestation.
- Certaines fonctions dépendent de services publics français (cadastre, IGN, Géoportail de l'urbanisme, BOAMP) : hors de France, TerraGeo travaille sur un contour dessiné et la photo aérienne Esri.
- La maquette 3D n'écrit pas le DWG (DXF à la place) ; la mise à jour en chaîne se lance au bouton.
- Les appels d'offres privés ne sont pas encore couverts par TerraSourcing.

### 6.5 Questions fréquentes

**Je ne retrouve pas mon projet sur un autre appareil.** Vérifiez que vous êtes connecté avec le même compte sur les deux appareils (état de synchronisation en bas à gauche), puis Compte et appareils › « Synchroniser maintenant ».

**Un collègue voit-il mes projets ?** Oui s'il a rejoint votre agence avec le code d'invitation ; non s'il a créé sa propre agence.

**Comment supprimer mon compte ?** Compte et appareils › Compte TerraSuite › « Supprimer mon compte ». Vous pouvez y effacer aussi les données de l'agence sur le serveur (si vous en êtes le seul membre) et celles de l'appareil. La suppression est définitive. Mentions légales et confidentialité : lien en bas de l'accueil.

**Puis-je travailler sans réseau, sur le chantier ?** Oui. Tout est enregistré sur l'appareil et envoyé au retour du réseau.

**J'ai fait une estimation sans projet. Comment la rattacher ?** Depuis l'application elle-même, en choisissant le projet ; elle apparaît ensuite dans l'onglet de la phase.

**Les fonctions d'analyse par IA (règlement de PLU, dossiers d'appels d'offres) ?** Elles se font dans une conversation avec Claude : on y dépose les pièces, puis on importe le résultat dans la suite.
