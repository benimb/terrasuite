"""Construit aide/index.html (aide intégrée de TerraSuite) à partir de aide/guide-fr.md.
Usage : python3 aide/build.py   (pip install markdown)
Le guide source est aussi tenu dans un document partageable ; garder les deux alignés."""
import html, pathlib, re
import markdown

ICI = pathlib.Path(__file__).parent
md = (ICI / 'guide-fr.md').read_text(encoding='utf-8')
VERSION = re.search(r'TerraSuite (\d+\.\d+\.\d+)', md)[1]
titre = md.splitlines()[0].lstrip('# ').strip()
corps = '\n'.join(md.splitlines()[1:])
conv = markdown.Markdown(extensions=['tables', 'toc', 'sane_lists'], extension_configs={'toc': {'toc_depth': '2-3'}})
h = conv.convert(corps)
h = h.replace('<a href="http', '<a target="_blank" rel="noopener" href="http')
toc = conv.toc
# icône et couleur de chaque application devant son titre (suite/icons/apps)
APPS = {'model': '#087BBD', 'geo': '#06854B', 'estim': '#108362', 'planning': '#067DA0', 'chantier': '#0D72DF', 'docs': '#108372', 'contacts': '#0A7F90', 'sourcing': '#0D8283'}
NOMS = {'TerraModel': 'model', 'TerraGeo': 'geo', 'TerraEstim': 'estim', 'TerraPlanning': 'planning', 'TerraChantier': 'chantier', 'TerraDocs': 'docs', 'TerraContacts': 'contacts', 'TerraSourcing': 'sourcing'}
def _ico(m):
    k = NOMS[m.group(3)]
    return f'<h3 id="{m.group(1)}" class="app" style="color:{APPS[k]}"><img src="../suite/icons/apps/{k}.svg" alt="" width="28" height="28">{m.group(2)}{m.group(3)}'
h = re.sub(r'<h3 id="([^"]+)">(4\.\d+ )(Terra(?:Model|Geo|Estim|Planning|Chantier|Docs|Contacts|Sourcing))', _ico, h)

page = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{html.escape(titre)}</title>
<meta name="theme-color" content="#176bcb">
<link rel="icon" href="../suite/logo-petit.svg" type="image/svg+xml">
<link rel="stylesheet" href="../fonts/terrasuite.css">
<style>
:root{{--a:#176bcb;--t:#1f1d1a;--m:#6b665e;--l:#e7e2da;--bg:#faf8f5}}
*{{box-sizing:border-box}}
body{{margin:0;font:15px/1.6 Inter,system-ui,sans-serif;color:var(--t);background:var(--bg)}}
header{{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:10px 18px;background:#fff;border-bottom:1px solid var(--l)}}
header img{{width:30px;height:30px}}
header .wm{{font:700 19px 'Space Grotesk',sans-serif}} header .wm span{{color:var(--a)}}
header .k{{color:var(--m);font-size:13px}}
header .sp{{flex:1}}
header a.b{{color:var(--a);text-decoration:none;font-weight:600;font-size:14px;padding:6px 12px;border:1px solid var(--l);border-radius:8px;background:#fff}}
header input{{font:inherit;padding:6px 10px;border:1px solid var(--l);border-radius:8px;width:200px}}
.w{{display:grid;grid-template-columns:260px 1fr;gap:28px;max-width:1180px;margin:0 auto;padding:22px 18px 60px}}
nav.toc{{position:sticky;top:70px;align-self:start;max-height:calc(100vh - 90px);overflow:auto;font-size:14px}}
nav.toc ul{{list-style:none;margin:0;padding-left:0}} nav.toc ul ul{{padding-left:14px}}
nav.toc a{{display:block;padding:3px 8px;border-radius:6px;color:var(--t);text-decoration:none}}
nav.toc a:hover,nav.toc a.on{{background:#f3e7e1;color:var(--a)}}
main{{background:#fff;border:1px solid var(--l);border-radius:14px;padding:8px 34px 30px;min-width:0}}
h1{{font:700 28px 'Space Grotesk',sans-serif;margin:22px 0 4px}}
h2{{font:700 22px 'Space Grotesk',sans-serif;margin:34px 0 8px;padding-top:12px;border-top:1px solid var(--l);color:var(--a)}}
h3{{font:600 17px Inter,sans-serif;margin:26px 0 6px}}
h2,h3{{scroll-margin-top:70px}}
h3.app{{display:flex;align-items:center;gap:10px}} h3.app img{{flex:none;border-radius:7px}}
a{{color:var(--a)}}
table{{border-collapse:collapse;width:100%;margin:10px 0 16px;font-size:14px;display:block;overflow-x:auto}}
th,td{{border:1px solid var(--l);padding:6px 10px;text-align:left;vertical-align:top}}
th{{background:#f6f2ec;font-weight:600}}
li{{margin:3px 0}}
mark{{background:#ffe7a8}}
.sub{{color:var(--m);margin:0 0 10px}}
@media (max-width:860px){{.w{{grid-template-columns:1fr;padding:12px}} nav.toc{{position:static;max-height:none;border:1px solid var(--l);border-radius:12px;background:#fff;padding:8px}} main{{padding:4px 16px 24px}} header input{{width:120px}} header .k{{display:none}}}}
@media print{{header,nav.toc{{display:none}} .w{{display:block;padding:0}} main{{border:0;padding:0}} h2{{break-before:page}}}}
</style>
</head>
<body>
<header><img src="../suite/logo.svg" alt=""><div><div class="wm">Terra<span>Suite</span></div><div class="k">Guide utilisateur</div></div><span class="sp"></span>
<input id="q" type="search" placeholder="Chercher dans l'aide" aria-label="Chercher dans l'aide">
<a class="b" href="manuel.html" title="Une double page par application, avec les captures d'écran">Pages en vis-à-vis</a>
<a class="b" href="TerraSuite-guide-utilisateur.pdf" download>PDF</a>
<a class="b" href="../index.html">Retour à TerraSuite</a></header>
<div class="w"><nav class="toc" aria-label="Sommaire">{toc}</nav>
<main><h1>{html.escape(titre)}</h1><p class="sub">Version {VERSION} (bêta) · décembre 2026</p>
{h}
</main></div>
<script>
/* sommaire actif au défilement, recherche dans la page */
const links=[...document.querySelectorAll('nav.toc a')],hs=links.map(a=>document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
const onScroll=()=>{{let cur=hs[0];for(const h of hs){{if(h.getBoundingClientRect().top<120)cur=h;}}links.forEach(a=>a.classList.toggle('on',cur&&a.hash==='#'+cur.id));}};
addEventListener('scroll',onScroll,{{passive:true}});onScroll();
const q=document.getElementById('q'),M=document.querySelector('main');
function clear(){{M.querySelectorAll('mark').forEach(m=>m.replaceWith(m.textContent));M.normalize();}}
q.addEventListener('keydown',e=>{{if(e.key!=='Enter')return;clear();const t=q.value.trim().toLowerCase();if(t.length<2)return;
const w=document.createTreeWalker(M,NodeFilter.SHOW_TEXT),hits=[];let n;while(n=w.nextNode()){{const i=n.data.toLowerCase().indexOf(t);if(i>=0)hits.push([n,i]);}}
hits.forEach(([n,i])=>{{const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+t.length);const m=document.createElement('mark');r.surroundContents(m);}});
const f=M.querySelector('mark');if(f)f.scrollIntoView({{block:'center'}});else q.setCustomValidity('Rien trouvé'),q.reportValidity(),setTimeout(()=>q.setCustomValidity(''),1500);}});
if(location.hash){{const t=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(t)t.scrollIntoView();}}
</script>
</body>
</html>
'''
(ICI / 'index.html').write_text(page, encoding='utf-8')
print('aide/index.html', len(page), 'octets')
