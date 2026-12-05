#!/usr/bin/env python3
"""Régénère sw.js : liste automatique de TOUS les fichiers du site + version calculée sur leur contenu.

À relancer après chaque modification du site :   python3 _outils/generer-sw.py
(Le dossier _outils/ n'est pas publié par GitHub Pages et n'est pas mis en cache.)
"""
import hashlib, json, os, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXCLUS_FICHIERS = {'sw.js', 'Thumbs.db', 'desktop.ini'}
PREFIXE_CACHE = 'usul-aqida-'   # propre à ce livre : ne touche pas les caches des autres livres du même domaine

# GitHub Pages (Jekyll) ne publie pas les fichiers ni dossiers commençant par « _ » ou « . » :
# on les exclut, sinon le téléchargement hors ligne ne pourrait jamais être complet.
fichiers = []
for dossier, sous, noms in os.walk(RACINE):
    sous[:] = sorted(d for d in sous if not d.startswith(('.', '_')) and d != 'node_modules')
    for n in sorted(noms):
        if n in EXCLUS_FICHIERS or n.startswith(('.', '_', '~', '#')):
            continue
        rel = os.path.relpath(os.path.join(dossier, n), RACINE).replace(os.sep, '/')
        fichiers.append(rel)
fichiers.sort()

liste = ['./'] + ['./' + f for f in fichiers]

SW = r"""/* Service worker — généré automatiquement par _outils/generer-sw.py (ne pas modifier à la main). */
'use strict';
const VERSION = '%(version)s';
const PREFIXE = '%(prefixe)s';
const CACHE = PREFIXE + VERSION;
const FICHIERS = %(liste)s;
const ACCUEIL = './index.html';
/* Marqueur déposé quand TOUT le livre est en cache : la page le lit pour afficher « ✓ » (sans message au service worker). */
const MARQUE = './.hors-ligne-complet';
/* Adresse « sonnette » : la page la demande au retour du réseau pour faire rattraper les fichiers manquants. */
const RATTRAPAGE = './.hors-ligne-rattrapage';
/* ignoreVary : GitHub Pages envoie « Vary: Accept-Encoding », qui peut faire rater la recherche en cache */
const CHERCHE = { ignoreSearch: true, ignoreVary: true };
let enCours = null;

const absolu = f => new URL(f, self.registration.scope).href;
const attendre = ms => new Promise(r => setTimeout(r, ms));

async function diffuser(msg) {
  const pages = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  pages.forEach(p => p.postMessage(msg));
}

/* Une réponse issue d'une redirection ne peut pas servir une page (erreur sur Safari et Chrome) : on la « nettoie ». */
async function propre(rep) {
  if (!rep.redirected) return rep;
  return new Response(await rep.blob(), { status: rep.status, statusText: rep.statusText, headers: rep.headers });
}

/* Télécharge un fichier en contournant tout cache périmé (navigateur, CDN de GitHub), avec 3 essais. */
async function telecharger(cache, f) {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const u = new URL(f, self.registration.scope);
      u.searchParams.set('v', VERSION);
      const rep = await fetch(u.href, { cache: 'no-store' });
      if (rep.ok) { await cache.put(absolu(f), await propre(rep)); return true; }
      if (rep.status === 404) return false;
    } catch (e) { /* coupure : on réessaie */ }
    if (!self.navigator.onLine) return false;
    await attendre(700 * (essai + 1));
  }
  return false;
}

async function compter(cache) {
  let n = 0;
  for (const f of FICHIERS) { if (await cache.match(absolu(f), { ignoreVary: true })) n++; }
  return n;
}

/* Télécharge tout ce qui manque (6 fichiers à la fois) ; sert à l'installation ET au rattrapage plus tard. */
function completer() {
  if (enCours) return enCours;
  enCours = (async () => {
    const cache = await caches.open(CACHE);
    if (await cache.match(absolu(MARQUE))) return true;
    const file = FICHIERS.slice();
    const ouvrier = async () => {
      while (file.length) {
        const f = file.shift();
        if (!(await cache.match(absolu(f), { ignoreVary: true }))) await telecharger(cache, f);
        diffuser({ type: 'progression', enCache: await compter(cache), total: FICHIERS.length });
      }
    };
    await Promise.all(Array.from({ length: 6 }, ouvrier));
    const n = await compter(cache);
    if (n === FICHIERS.length) {
      await cache.put(absolu(MARQUE), new Response(JSON.stringify({ version: VERSION, total: n, date: new Date().toISOString() }),
        { headers: { 'Content-Type': 'application/json' } }));
    }
    diffuser({ type: 'progression', enCache: n, total: FICHIERS.length, fini: true });
    return n === FICHIERS.length;
  })().finally(() => { enCours = null; });
  return enCours;
}

self.addEventListener('install', event => {
  /* un fichier en échec ne bloque pas l'installation : il sera rattrapé plus tard ;
     la nouvelle version prend la main dès que son téléchargement est terminé */
  event.waitUntil(completer().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const noms = await caches.keys();
    await Promise.all(noms.filter(n => n.startsWith(PREFIXE) && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
    diffuser({ type: 'actif' });
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'activer') self.skipWaiting();
});

/* Cache d'abord, puis réseau ; paramètres d'URL ignorés ; ce qui arrive du réseau est ajouté au cache. */
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const portee = new URL(self.registration.scope);
  if (url.origin !== portee.origin || !url.pathname.startsWith(portee.pathname)) return;

  if (url.pathname === new URL(RATTRAPAGE, portee).pathname) {        /* la page signale le retour du réseau */
    event.respondWith(new Response(null, { status: 204 }));
    /* si un téléchargement est déjà en cours, on attend sa fin puis on relance un passage complet */
    if (self.navigator.onLine) event.waitUntil((enCours || Promise.resolve()).catch(() => {}).then(() => completer()));
    return;
  }

  const accueil = new URL(ACCUEIL, portee);
  const estAccueil = url.pathname === accueil.pathname || url.pathname === portee.pathname;
  const navigation = req.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let trouve = await cache.match(req, CHERCHE);
    if (!trouve && navigation && estAccueil) trouve = (await cache.match(accueil.href, CHERCHE)) || (await cache.match(portee.href, CHERCHE));
    if (trouve) return trouve;
    try {
      const rep = await fetch(req);
      if (rep.ok && rep.type === 'basic') {
        propre(rep.clone()).then(c => cache.put(url.origin + url.pathname, c)).catch(() => {});
      } else if (navigation && !estAccueil && rep.status === 404) {
        return Response.redirect(accueil.href, 302);       /* page inconnue → accueil */
      }
      return rep;
    } catch (e) {
      if (navigation) {
        if (!estAccueil) return Response.redirect(accueil.href, 302);
        return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>Hors connexion</title><body style="font-family:Georgia,serif;background:#f7f3ea;color:#2b2622;padding:24px;line-height:1.6">' +
          '<h1 style="color:#7b5a2e;font-weight:normal">Hors connexion</h1><p>Ce livre n\'est pas encore enregistré sur cet appareil.</p>' +
          '<p>Ouvrez-le une fois avec une connexion internet et attendez le message « ✓ Site entier disponible hors connexion » : il sera ensuite lisible sans réseau.</p>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      return Response.error();
    }
  })());
});
"""

h = hashlib.sha256()
for f in fichiers:
    h.update(f.encode())
    with open(os.path.join(RACINE, f), 'rb') as fh:
        h.update(fh.read())
h.update(SW.encode())          # le code du service worker compte aussi dans la version
version = h.hexdigest()[:12]

contenu = SW % {'version': version, 'prefixe': PREFIXE_CACHE,
                'liste': json.dumps(liste, ensure_ascii=False, indent=2)}
with open(os.path.join(RACINE, 'sw.js'), 'w', encoding='utf-8') as fh:
    fh.write(contenu)
print(f'sw.js régénéré : {len(liste)} entrées en cache ({len(fichiers)} fichiers + « ./ »), version {version}')
if '-v' in sys.argv:
    print('\n'.join(liste))
