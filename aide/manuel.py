"""Construit aide/manuel.html : le guide en pages A4, une double page par application
(page de gauche : le texte ; page de droite : les captures d'écran), à lire à l'écran en vis-à-vis
ou à imprimer en recto verso. Source du texte : aide/guide-fr.md ; captures : aide/captures/*.jpg.
Usage : python3 aide/manuel.py   (pip install markdown)"""
import html, pathlib, re
import markdown

ICI = pathlib.Path(__file__).parent
MD = (ICI / 'guide-fr.md').read_text(encoding='utf-8')
VERSION = re.search(r'TerraSuite (\d+\.\d+\.\d+)', MD)[1]  # version écrite dans guide-fr.md
DATE = 'décembre 2026'


def section(titre_re, niveau):
    """texte d'une section du guide, sans sa ligne de titre"""
    lignes = MD.splitlines()
    pref = '#' * niveau + ' '
    debut = next(i for i, l in enumerate(lignes) if l.startswith(pref) and re.search(titre_re, l))
    fin = len(lignes)
    for j in range(debut + 1, len(lignes)):
        if re.match(r'#{1,%d} ' % niveau, lignes[j]):
            fin = j; break
    return '\n'.join(lignes[debut + 1:fin]).strip()


def md(t):
    h = markdown.markdown(t, extensions=['tables', 'sane_lists'])
    return h.replace('<a href="http', '<a target="_blank" rel="noopener" href="http')


# applications : titre, couleur, section du guide, captures (fichier, légende) ; la première capture est la grande
APPS = [
    ('Premiers pas', 'Compte, agence, accueil', '#176bcb', ('## ', r'2\. Premiers pas', 2), [
        ('suite-accueil', "Accueil sans projet : se connecter, explorer le projet exemple, étudier une parcelle ou créer un projet ; la prise en main en cinq étapes."),
        ('suite-agence', "Profil de l'agence : coordonnées, logo, architectes, repris en tête des CR et des PV."),
        ('suite-applications', 'Utiliser une application sans projet : maquette, parcelle, planning, estimation, visites.')]),
    ('TerraSuite', 'Le projet au centre', '#176bcb', ('## ', r'3\. Le projet', 2), [
        ('suite-projet', "Vue d'ensemble d'un projet : une carte par phase (badge : avancement de la mission ; ligne en gras : ce qui est saisi)."),
        ('suite-telephone', 'Au téléphone : la vue d\'ensemble, et toutes les rubriques, une ligne par phase à sa couleur.'),
        ('suite-carte', 'Carte et itinéraire : le projet à la couleur de sa phase, itinéraire Waze ou Google Maps, plan ou photo aérienne.'),
        ('suite-permis', 'AVP › PC, DP, modificatifs : dates, délais et état de chaque autorisation.'),
        ('suite-os', 'Chantier › Ordres de service : numérotation, nature, lot, montant et délai.')]),
    ('TerraModel', 'Maquette 3D', '#087BBD', ('### ', r'4\.1 ', 3), [
        ('model-maquette', 'Outils de dessin à gauche, styles d\'affichage en haut, panneaux à droite.'),
        ('model-enveloppe', 'Enveloppe constructible du PLU autour de la maison existante, bande principale et bande secondaire.'),
        ('model-ombres', 'Ombres du soleil au lieu du projet, à la date et à l\'heure choisies.'),
        ('model-rendu', 'Rendu réaliste par lancer de rayons, calculé sur place.')]),
    ('TerraGeo', 'Étude de parcelle', '#06854B', ('### ', r'4\.2 ', 3), [
        ('geo-parcelle', 'Parcelle sélectionnée sur le cadastre, avec la fiche ; « Zonage PLU » trace les limites et les noms de toutes les zones.'),
        ('geo-3d', 'Vue 3D du site : bâtiments, relief et photo aérienne de l\'IGN.')]),
    ('TerraEstim', 'Estimation, DPGF, CCTP', '#108362', ('### ', r'4\.3 ', 3), [
        ('estim-estimation', 'Estimation PRO par lot du marché : chaque ligne est reliée à un article de CCTP et à ses produits.'),
        ('estim-cctp', 'Articles de CCTP types, avec les prestations et les produits rattachés.'),
        ('estim-offres', 'Devis d\'entreprises importés, rattachés au projet et aux lots, lignes rapprochées de la base de prix.')]),
    ('TerraPlanning', 'Planning', '#067DA0', ('### ', r'4\.4 ', 3), [
        ('planning-consultation', 'Consultation : le Gantt du chantier complet, tâches, liens et jalons.'),
        ('planning-saisie', 'Saisie : tâches, durées, dates et liens, avec le Gantt à côté.'),
        ('planning-mise-en-page', 'Mise en page : format, colonnes, cartouche, puis export PDF.')]),
    ('TerraChantier', 'Visites, comptes-rendus, réserves', '#0D72DF', ('### ', r'4\.5 ', 3), [
        ('chantier-cr', 'Compte-rendu : réunion, approbation et présences repliables, questions par lot, micro à droite de chaque champ pour dicter.'),
        ('chantier-comptes-rendus', 'Chantier › Visites et CR : comptes-rendus numérotés, import d\'un CR Word, PDF ou photo ; onglets Photos, Points de contrôle, Plans.'),
        ('chantier-reserves', 'OPR › Réserves : par lot, filtrées par état et par phase ; export Excel et PDF.'),
        ('chantier-points', 'Points de contrôle : conforme, non conforme ou sans objet ; un défaut devient question ou réserve.'),
        ('chantier-telephone', 'Au téléphone : questions à dicter, présences sur une ligne par intervenant.')]),
    ('TerraDocs', 'Produits et fiches techniques', '#108372', ('### ', r'4\.6 ', 3), [
        ('docs-explorer', 'Explorer : cliquer une partie de la maison pour trouver les produits du lot.'),
        ('docs-produits', 'Produits classés par lot, avec leurs documents (fiches techniques, DoP, FDES, avis techniques).')]),
    ('TerraContacts', 'Contacts et intervenants', '#0A7F90', ('### ', r'4\.7 ', 3), [
        ('contacts-fiche', 'Fiche du projet : code, adresse, maître d\'ouvrage, dates, intervenants.'),
        ('contacts-accueil', 'Accueil : projets en cours, nouveau contact, carnet, profil de l\'agence.')]),
    ('TerraSourcing', "Veille des appels d'offres", '#0D8283', ('### ', r'4\.8 ', 3), [
        ('sourcing-recherche', 'Recherche : mots-clés, mots exclus, domaines, types de mission, départements.'),
        ('sourcing-accueil', 'Accueil : recherche, veilles, suivi des réponses, attributions.')]),
]

LOGO = (ICI.parent / 'suite' / 'logo.svg').read_text(encoding='utf-8')
pages = []  # (html, classe)


def page(contenu, cls='', titre='', couleur='#176bcb'):
    pages.append((contenu, cls, titre, couleur))


def capture(nom, legende, grande=False):
    f = ICI / 'captures' / (nom + '.jpg')
    if f.exists():
        img = f'<img src="captures/{nom}.jpg" alt="{html.escape(legende)}">'
    else:
        img = f'<div class="manque">Capture à venir</div>'
    return f'<figure class="{"g" if grande else "p"}">{img}<figcaption>{html.escape(legende)}</figcaption></figure>'


# --- couverture
page(f'''<div class="cover"><div class="clogo">{LOGO}</div><div class="cwm">Terra<span>Suite</span></div>
<div class="ctag">Le projet d'architecture, de l'esquisse à la garantie de parfait achèvement</div>
<div class="ctit">Guide utilisateur</div><div class="cver">Version {VERSION} (bêta) · {DATE}</div>
<div class="capps">{''.join(f'<span style="--c:{a[2]}">{a[0]}</span>' for a in APPS if a[0] != 'Premiers pas')}</div>
<div class="curl">suite.terraform.archi</div></div>''', 'pcover')

# --- présentation
page('<h1>Présentation</h1>' + md(section(r'1\. Présentation', 2)), titre='Présentation')


# --- une double page par application : gauche = texte, droite = captures
# texte trop long pour une page : seconde double page à partir de ce titre (sous-titre de la seconde page, captures gardées sur la première)
COUPES = {'TerraSuite': ("**Ce que fait chaque rubrique**", "Les rubriques, la carte des projets", 2),
          'TerraModel': ("**Fonctions d'étude**", "Fonctions d'étude, présentation, échanges", 2)}
DOUBLES = []
for nom, sous, coul, sec, caps in APPS:
    txt = section(sec[1], sec[2])
    if nom in COUPES:
        titre, sous2, n = COUPES[nom]
        assert titre in txt, nom
        a, b = txt.split(titre, 1)
        DOUBLES += [(nom, sous, coul, a, caps[:n]), (nom + ' (suite)', sous2, coul, titre + b, caps[n:])]
    else:
        DOUBLES.append((nom, sous, coul, txt, caps))
for nom, sous, coul, txt, caps in DOUBLES:
    page(f'<div class="ahead" style="--c:{coul}"><div class="an">{nom}</div><div class="as">{html.escape(sous)}</div></div>' + md(txt),
         'gauche' + (' dense' if len(txt) > 2600 else '') + (' serre' if len(txt) > 3500 else ''), nom, coul)
    g, *autres = caps
    page(f'<div class="ahead r" style="--c:{coul}"><div class="an">{nom}</div><div class="as">{'En images' if nom != 'Premiers pas' else 'Les écrans du départ'}</div></div>'
         + capture(*g, grande=True) + (capture(*autres[0], grande=True) if len(autres) == 1 else '<div class="paire">' + ''.join(capture(*c) for c in autres) + '</div>'), 'droite' + (' nb' if len(caps) > 3 else ''), nom, coul)

# --- données communes, pratique
page('<h1>Données communes et sauvegarde</h1>' + md(section(r'5\. Données communes', 2)), titre='Données communes')
prat = section(r'6\. Pratique', 2).replace('### ', '## ')
page('<h1>Pratique</h1><div class="cols">' + md(prat) + '</div>', 'dense', titre='Pratique')
if len(pages) % 2:
    page('<div class="fin">TerraSuite · guide utilisateur · version ' + VERSION + '</div>', 'pfin')

# --- sommaire : inséré en page 2 (la couverture est la page 1) ; les doubles pages commencent sur une page paire
som = ['<h1>Sommaire</h1><ol class="som">']
for i, (c, cls, t, col) in enumerate(pages, start=2):
    if t and 'droite' not in cls:
        som.append(f'<li style="--c:{col}"><a href="#p{i}">{html.escape(t)}</a><span>{i}</span></li>')
som.append('</ol>')
pages.insert(1, (''.join(som), 'psom', 'Sommaire', '#176bcb'))
# contrôle : page de gauche de chaque application = page paire
for i, (c, cls, t, col) in enumerate(pages, start=1):
    if 'gauche' in cls:
        assert i % 2 == 0, (t, i)

out = []
for i, (c, cls, t, col) in enumerate(pages, start=1):
    cote = 'pair' if i % 2 == 0 else 'impair'
    pied = '' if i == 1 else f'<div class="pied"><span>TerraSuite · guide utilisateur</span><span>{html.escape(t)}</span><b>{i}</b></div>'
    out.append(f'<section class="page {cls} {cote}" id="p{i}" style="--c:{col}"><div class="in">{c}</div>{pied}</section>')
# vis-à-vis à l'écran : la couverture seule, puis les pages par paires (paire à gauche, impaire à droite)
corps = [f'<div class="spread one">{out[0]}</div>']
for k in range(1, len(out), 2):
    corps.append(f'<div class="spread">{"".join(out[k:k + 2])}</div>')

CSS = '''
@page{size:A4;margin:0}
:root{--a:#176bcb;--t:#1f1d1a;--m:#6b665e;--l:#e7e2da}
*{box-sizing:border-box}
body{margin:0;background:#dcd6cd;font:10pt/1.45 Inter,system-ui,sans-serif;color:var(--t)}
.bar{position:sticky;top:0;z-index:3;display:flex;gap:10px;align-items:center;padding:8px 16px;background:#fff;border-bottom:1px solid var(--l);font:14px Inter,sans-serif}
.bar b{font:700 17px 'Space Grotesk',sans-serif}.bar b span{color:var(--a)}.bar .sp{flex:1}
.bar a{color:var(--a);font-weight:600;text-decoration:none;border:1px solid var(--l);border-radius:8px;padding:5px 10px}
.spread{display:flex;justify-content:center;gap:0;margin:22px auto;width:max-content;box-shadow:0 6px 28px rgba(0,0,0,.18)}
.spread.one{justify-content:flex-end;box-shadow:none}.spread.one .page{box-shadow:0 6px 28px rgba(0,0,0,.18)}
.page{position:relative;width:210mm;height:297mm;background:#fff;overflow:hidden}
.page.pair{border-right:1px solid #eee}
.in{position:absolute;inset:15mm 15mm 18mm 15mm;overflow:hidden}
.pied{position:absolute;left:15mm;right:15mm;bottom:8mm;display:flex;gap:10px;font-size:7.5pt;color:var(--m);border-top:1px solid var(--l);padding-top:2mm}
.pied b{color:var(--t)}.pair .pied{flex-direction:row-reverse}.pair .pied span:first-of-type{margin-left:auto}.impair .pied span:first-of-type{margin-right:auto}
h1{font:700 22pt 'Space Grotesk',sans-serif;color:var(--a);margin:0 0 5mm}
h2{font:600 12.5pt Inter,sans-serif;margin:5mm 0 2mm;color:var(--t)}
h3{font:600 11pt Inter,sans-serif;margin:4mm 0 1.5mm}
p{margin:0 0 2.4mm}ul,ol{margin:0 0 2.6mm;padding-left:5mm}li{margin:0 0 1mm}
table{border-collapse:collapse;width:100%;margin:1.5mm 0 3.5mm;font-size:8.6pt}
th,td{border:1px solid var(--l);padding:1.3mm 2mm;text-align:left;vertical-align:top}th{background:#f6f2ec}
a{color:var(--a)}
.dense{font-size:9pt;line-height:1.38}.dense table{font-size:8pt}.serre th,.serre td{padding:1mm 2mm}
.cols{column-count:2;column-gap:7mm}.cols h2{break-after:avoid;margin-top:0}.cols table,.cols li{break-inside:avoid}
.ahead{display:flex;align-items:baseline;gap:4mm;border-bottom:3px solid var(--c);padding-bottom:2mm;margin-bottom:5mm}
.ahead .an{font:700 22pt 'Space Grotesk',sans-serif;color:var(--c)}.ahead .as{font-size:11pt;color:var(--m)}
.ahead.r{justify-content:flex-end}
figure{margin:0 0 4mm}figure img{display:block;width:100%;border:1px solid var(--l);border-radius:2mm}
figcaption{font-size:8.3pt;color:var(--m);margin-top:1.5mm;line-height:1.35}
.paire{display:grid;grid-template-columns:1fr 1fr;gap:0 5mm}.nb figure.g{width:80%;margin:0 auto 3mm}.nb .paire figure{margin-bottom:3mm}
.manque{aspect-ratio:16/10;border:1.5px dashed var(--c);border-radius:2mm;display:flex;align-items:center;justify-content:center;color:var(--c);font-weight:600}
.cover{height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:0 8mm}
.clogo svg{width:34mm;height:34mm}.cwm{font:700 46pt 'Space Grotesk',sans-serif;margin-top:6mm}.cwm span{color:var(--a)}
.ctag{font-size:12pt;color:var(--m);margin-top:2mm}.ctit{font:700 26pt 'Space Grotesk',sans-serif;margin-top:28mm;color:var(--a)}
.cver{font-size:11pt;color:var(--m);margin-top:2mm}.capps{display:flex;flex-wrap:wrap;gap:2.5mm;margin-top:26mm}
.capps span{border:1.5px solid var(--c);color:var(--c);border-radius:20mm;padding:1.2mm 4mm;font-weight:600;font-size:9.5pt}
.curl{margin-top:auto;margin-bottom:6mm;color:var(--m)}
.som{list-style:none;padding:0;font-size:12pt}.som li{display:flex;align-items:center;gap:3mm;padding:2.6mm 0;border-bottom:1px solid var(--l)}
.som li::before{content:"";width:3mm;height:3mm;border-radius:50%;background:var(--c)}.som a{color:var(--t);text-decoration:none;flex:1}
.fin{height:100%;display:flex;align-items:flex-end;justify-content:center;color:var(--m);font-size:9pt}
@media screen and (max-width:900px){.spread{flex-direction:column;width:auto;transform:none}.page{width:100vw;height:auto;min-height:0}.in{position:static;padding:6mm}.pied{position:static;margin:0 6mm 6mm}}
@media print{body{background:none}.bar{display:none}.spread{display:block;margin:0;box-shadow:none;width:auto}.spread.one .page{box-shadow:none}.page{break-after:page;border:0}}
'''
doc = f'''<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TerraSuite : guide utilisateur (pages en vis-à-vis)</title><link rel="icon" href="../suite/logo-petit.svg" type="image/svg+xml">
<link rel="stylesheet" href="../fonts/terrasuite.css">
<style>{CSS}</style></head><body>
<div class="bar"><b>Terra<span>Suite</span></b> Guide utilisateur, pages en vis-à-vis<span class="sp"></span><a href="index.html">Version à défiler</a><a href="#" onclick="print();return false">Imprimer</a><a href="../index.html">Retour à TerraSuite</a></div>
{''.join(corps)}
</body></html>'''
(ICI / 'manuel.html').write_text(doc, encoding='utf-8')
print('aide/manuel.html :', len(pages), 'pages')
