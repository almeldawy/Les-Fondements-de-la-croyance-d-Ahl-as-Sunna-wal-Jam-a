(function(){
  var KEY = 'usul-aqida-';
  function get(k, d){ try{ var v = localStorage.getItem(KEY+k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }
  function set(k, v){ try{ localStorage.setItem(KEY+k, JSON.stringify(v)); }catch(e){} }

  var root = document.documentElement;
  var chapters = Array.prototype.slice.call(document.querySelectorAll('.chapter'));
  var toc = document.getElementById('toc');
  var read = get('read', {});
  var bookmarks = get('bookmarks', []);

  /* ---------- Thème ---------- */
  var theme = get('theme', null);
  if (theme) root.setAttribute('data-theme', theme);
  function isDark(){
    var t = root.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function paintThemeBtn(){ document.getElementById('theme-ico').textContent = isDark() ? '☀' : '☾'; }
  document.getElementById('theme-btn').onclick = function(){
    var t = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', t); set('theme', t); paintThemeBtn();
  };
  paintThemeBtn();

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById('toast'), toastT;
  function toast(msg){ toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function(){ toastEl.classList.remove('show'); }, 1800); }

  /* ---------- Sommaire ---------- */
  chapters.forEach(function(ch){
    var a = document.createElement('a');
    a.href = '#' + ch.id;
    a.dataset.id = ch.id;
    a.innerHTML = '<span class="dot"></span><span>' + ch.dataset.toc + '</span>';
    a.onclick = function(){ document.body.classList.remove('side-open'); };
    toc.appendChild(a);

    /* bouton marque-page */
    var b = ch.querySelector('.bm-btn');
    b.onclick = function(){ toggleBookmark(ch); };
    /* bouton « marquer comme lu » */
    var m = document.createElement('button');
    m.className = 'btn mark-read';
    ch.appendChild(m);
    m.onclick = function(){ read[ch.id] = !read[ch.id]; set('read', read); refreshProgress(); };
  });

  /* ---------- Progression ---------- */
  function refreshProgress(){
    var n = 0;
    chapters.forEach(function(ch){
      var r = !!read[ch.id]; if (r) n++;
      toc.querySelector('[data-id="'+ch.id+'"]').classList.toggle('read', r);
      ch.querySelector('.mark-read').textContent = r ? '✓ Chapitre lu — annuler' : 'Marquer ce chapitre comme lu';
    });
    var pct = Math.round(n / chapters.length * 100);
    document.getElementById('prog-fill').style.width = pct + '%';
    document.getElementById('prog-txt').textContent = n + ' / ' + chapters.length + ' chapitres lus (' + pct + ' %)';
  }
  document.getElementById('reset-btn').onclick = function(){
    if (!confirm('Réinitialiser toute la progression de lecture ?')) return;
    read = {}; set('read', read); set('pos', 0); refreshProgress(); toast('Progression réinitialisée');
  };

  /* lecture automatique : chapitre marqué lu quand sa fin est atteinte */
  var current = null;
  function onScroll(){
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    document.getElementById('progress-bar').style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
    var cur = null;
    chapters.forEach(function(ch){
      var r = ch.getBoundingClientRect();
      if (r.top < 140) cur = ch;
      if (!read[ch.id] && r.bottom < h.clientHeight - 40 && r.bottom > 0 && r.top < 0) { read[ch.id] = true; set('read', read); refreshProgress(); }
    });
    if (cur !== current){
      current = cur;
      toc.querySelectorAll('a').forEach(function(a){ a.classList.toggle('current', cur && a.dataset.id === cur.id); });
    }
    set('pos', h.scrollTop);
  }
  var ticking = false;
  window.addEventListener('scroll', function(){ if (!ticking){ ticking = true; requestAnimationFrame(function(){ onScroll(); ticking = false; }); } });

  /* ---------- Marque-pages ---------- */
  function toggleBookmark(ch){
    var i = bookmarks.findIndex(function(b){ return b.id === ch.id; });
    if (i >= 0){ bookmarks.splice(i, 1); toast('Marque-page retiré'); }
    else { bookmarks.push({ id: ch.id, title: ch.dataset.toc, date: new Date().toLocaleDateString('fr-FR') }); toast('Marque-page ajouté'); }
    set('bookmarks', bookmarks); renderBookmarks();
  }
  function renderBookmarks(){
    var box = document.getElementById('bookmarks');
    box.innerHTML = bookmarks.length ? '' : '<p class="empty">Aucun marque-page. Cliquez sur 🔖 en haut d\'un chapitre pour en ajouter un.</p>';
    bookmarks.forEach(function(b, i){
      var d = document.createElement('div'); d.className = 'bm';
      d.innerHTML = '<a href="#'+b.id+'">'+b.title+'<small>Ajouté le '+b.date+'</small></a><button title="Supprimer">✕</button>';
      d.querySelector('a').onclick = function(){ document.body.classList.remove('side-open'); };
      d.querySelector('button').onclick = function(){ bookmarks.splice(i, 1); set('bookmarks', bookmarks); renderBookmarks(); };
      box.appendChild(d);
    });
    chapters.forEach(function(ch){
      var on = bookmarks.some(function(b){ return b.id === ch.id; });
      var btn = ch.querySelector('.bm-btn'); btn.classList.toggle('on', on);
      btn.title = on ? 'Retirer le marque-page' : 'Ajouter un marque-page';
    });
  }

  /* ---------- Onglets & menu ---------- */
  document.querySelectorAll('.tabs button').forEach(function(t){
    t.onclick = function(){
      document.querySelectorAll('.tabs button').forEach(function(x){ x.classList.toggle('active', x === t); });
      document.getElementById('toc').hidden = t.dataset.tab !== 'toc';
      document.getElementById('bookmarks').hidden = t.dataset.tab !== 'bm';
    };
  });
  document.getElementById('menu-btn').onclick = function(){ document.body.classList.toggle('side-open'); };
  document.querySelector('.overlay').onclick = function(){ document.body.classList.remove('side-open'); };

  /* ---------- Reprise de lecture ---------- */
  document.getElementById('resume-btn').onclick = function(){
    var p = get('pos', 0);
    if (p > 100) window.scrollTo({ top: p, behavior: 'smooth' });
    else toast('Aucune position enregistrée');
  };

  refreshProgress(); renderBookmarks(); onScroll();
})();

/* ================= Web app : hors connexion et installation ================= */
(function(){
  var root = document.documentElement;
  function estApplication(){
    return (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches))
      || window.navigator.standalone === true;
  }
  if (estApplication()) root.classList.add('pwa-standalone');

  /* Couleur de la barre du navigateur / de l'appli assortie au thème choisi (clair ou sombre) */
  function couleurTheme(){
    var c = getComputedStyle(root).getPropertyValue('--paper').trim();
    if (c) document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){ m.setAttribute('content', c); });
  }
  couleurTheme();
  new MutationObserver(couleurTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- Service worker et état du téléchargement ----------
     La page lit l'état directement dans le cache : elle n'envoie AUCUN message au service worker
     (un tel message pouvait bloquer une mise à jour et figer le chargement hors ligne). */
  var statut = document.getElementById('offline-status');
  var PREFIXE_CACHE = 'usul-aqida-';           /* identique à PREFIXE_CACHE dans _outils/generer-sw.py */
  var persistanceDemandee = false;
  var base = new URL('./', location.href).href;
  function ecrire(texte, fait){
    if (!statut) return;
    statut.hidden = false; statut.textContent = texte; statut.classList.toggle('done', !!fait);
    if (fait && !persistanceDemandee && navigator.storage && navigator.storage.persist){
      persistanceDemandee = true; navigator.storage.persist().catch(function(){});   /* le navigateur garde le livre */
    }
  }
  function pourcent(enCache, total){ return 'Téléchargement pour la lecture hors connexion… ' + Math.min(99, Math.floor(enCache / total * 100)) + ' %'; }
  var enregistrement = null;
  var essais = 0;
  function swActif(){ var r = enregistrement; return !!(r && r.active && r.active.state === 'activated'); }
  function verifier(){
    if (!window.caches) return Promise.resolve();
    return caches.keys().then(function(noms){
      noms = noms.filter(function(n){ return n.indexOf(PREFIXE_CACHE) === 0; });
      return Promise.all(noms.map(function(n){
        /* caches.match avec cacheName ne crée jamais de cache (caches.open recréerait un cache supprimé) */
        return caches.match(base + '.hors-ligne-complet', { cacheName: n }).catch(function(){ return null; });
      })).then(function(marques){
        var complet = marques.some(function(m){ return !!m; });
        if (complet && swActif()) ecrire('✓ Site entier disponible hors connexion', true);
        else if (complet){ ecrire('Téléchargement pour la lecture hors connexion… 100 % (finalisation)'); if (essais++ < 20) setTimeout(verifier, 800); }
        else if (!noms.length) ecrire('Téléchargement pour la lecture hors connexion… 0 %');
        return complet;
      });
    }).catch(function(){});
  }
  var dernierRattrapage = 0;
  function demanderRattrapage(){
    if (!navigator.onLine || !navigator.serviceWorker.controller || Date.now() - dernierRattrapage < 3000) return;
    dernierRattrapage = Date.now();
    fetch(base + '.hors-ligne-rattrapage', { cache: 'no-store' }).catch(function(){});
  }
  /* vérifie l'état et, s'il manque des fichiers, demande au service worker de les rattraper */
  function verifierEtRattraper(){ return verifier().then(function(complet){ if (complet === false) demanderRattrapage(); }); }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
    navigator.serviceWorker.addEventListener('message', function(e){
      var m = e.data || {};
      if (m.type === 'progression' && m.total){
        if (m.enCache >= m.total) verifier();
        else if (m.fini) ecrire('⚠ ' + (m.total - m.enCache) + ((m.total - m.enCache) > 1 ? ' fichiers n\'ont pas pu être téléchargés' : ' fichier n\'a pas pu être téléchargé') + ' : rouvrez le site avec une connexion pour terminer.');
        else ecrire(pourcent(m.enCache, m.total));
      } else if (m.type === 'actif') verifierEtRattraper();
    });
    navigator.serviceWorker.addEventListener('controllerchange', verifierEtRattraper);
    window.addEventListener('online', verifierEtRattraper);
    var enregistrer = function(){
      navigator.serviceWorker.register('sw.js').then(function(reg){
        enregistrement = reg;
        if (navigator.serviceWorker.controller && navigator.onLine && reg.update) reg.update().catch(function(){});  /* nouvelle version publiée ? */
        var suivre = function(sw){ if (sw) sw.addEventListener('statechange', function(){
          if (sw.state === 'installed' && reg.waiting === sw) sw.postMessage({ type: 'activer' });   /* nouvelle version prête : elle remplace l'ancienne */
          verifier();
        }); };
        suivre(reg.installing); suivre(reg.waiting); suivre(reg.active);
        reg.addEventListener('updatefound', function(){ suivre(reg.installing); });
        verifierEtRattraper();
      }).catch(function(){ /* pas de service worker : le site reste lisible en ligne */ });
    };
    if (document.readyState === 'complete') enregistrer(); else window.addEventListener('load', enregistrer);
  }

  /* ---------- Bouton « Installer l'application » ---------- */
  var boutons = Array.prototype.slice.call(document.querySelectorAll('.install-btn'));
  var confirmations = Array.prototype.slice.call(document.querySelectorAll('.install-ok'));
  var invite = null;
  var ua = navigator.userAgent || '';
  var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var chromium = 'onbeforeinstallprompt' in window;

  function montrerBoutons(v){ boutons.forEach(function(b){ b.hidden = !v; }); }
  function installee(){
    invite = null; montrerBoutons(false);
    confirmations.forEach(function(c){ c.hidden = false; });
  }

  if (estApplication()) montrerBoutons(false);
  else if (iOS || !chromium) montrerBoutons(true);     /* iPhone/iPad, Firefox, Safari… : aide manuelle */
  /* Chrome / Edge / Android : bouton affiché seulement quand le navigateur propose l'installation */

  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();            /* pas de bandeau automatique : l'utilisateur décide */
    invite = e;
    if (!estApplication()) montrerBoutons(true);
  });
  window.addEventListener('appinstalled', installee);
  if (window.matchMedia){
    var mq = matchMedia('(display-mode: standalone)');
    var surChangement = function(){ if (estApplication()){ root.classList.add('pwa-standalone'); montrerBoutons(false); } };
    if (mq.addEventListener) mq.addEventListener('change', surChangement); else if (mq.addListener) mq.addListener(surChangement);
  }

  /* Fenêtre d'aide (iPhone / autres navigateurs) */
  var SVG_PARTAGE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="icône Partager"><path d="M8 9H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-2"/><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/></svg>';
  var SVG_AJOUT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-label="icône Ajouter"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
  var SVG_MENU = '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-label="icône Menu"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

  function contenuAide(){
    if (iOS){
      return '<h3>Installer sur iPhone / iPad</h3>' +
        '<ol><li>' + SVG_PARTAGE + '<span>Touchez l\'icône <b>Partager</b> (carré avec une flèche vers le haut), en bas ou en haut de Safari.</span></li>' +
        '<li>' + SVG_AJOUT + '<span>Choisissez <b>« Sur l\'écran d\'accueil »</b> (faites défiler la liste si besoin).</span></li>' +
        '<li><span>Touchez <b>« Ajouter »</b> en haut à droite.</span></li></ol>' +
        '<p class="note">L\'icône du livre apparaîtra sur votre écran d\'accueil. <b>Important :</b> ouvrez-la une première fois avec internet et attendez « ✓ Site entier disponible hors connexion » (sur iPhone, l\'application garde sa propre copie du livre) ; ensuite, elle s\'ouvrira même sans réseau.</p>';
    }
    var ff = /Firefox|FxiOS/.test(ua), mobile = /Android|Mobile/.test(ua), safariMac = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
    var etapes;
    if (ff && mobile) etapes = '<li>' + SVG_MENU + '<span>Ouvrez le <b>menu</b> du navigateur (⋮).</span></li><li>' + SVG_AJOUT + '<span>Choisissez <b>« Installer »</b> ou <b>« Ajouter à l\'écran d\'accueil »</b>.</span></li><li><span>Confirmez avec <b>« Ajouter »</b>.</span></li>';
    else if (ff) etapes = '<li><span>Firefox sur ordinateur ne permet pas d\'installer un site comme application.</span></li><li><span>Ouvrez cette page dans <b>Chrome</b> ou <b>Edge</b> puis cliquez sur « Installer l\'application »,</span></li><li><span>ou ajoutez simplement la page à vos <b>marque-pages</b> (Ctrl + D).</span></li>';
    else if (safariMac) etapes = '<li><span>Dans la barre de menus de Safari, ouvrez <b>Fichier</b>.</span></li><li><span>Choisissez <b>« Ajouter au Dock… »</b>.</span></li><li><span>Confirmez avec <b>« Ajouter »</b>.</span></li>';
    else etapes = '<li>' + SVG_MENU + '<span>Ouvrez le <b>menu</b> du navigateur (⋮ ou ☰).</span></li><li>' + SVG_AJOUT + '<span>Choisissez <b>« Installer l\'application »</b> ou <b>« Ajouter à l\'écran d\'accueil »</b>.</span></li><li><span>Confirmez l\'installation.</span></li>';
    return '<h3>Installer l\'application</h3><ol>' + etapes + '</ol>';
  }
  var modale = null, dernierFocus = null;
  function ouvrirAide(){
    if (!modale){
      modale = document.createElement('div');
      modale.className = 'pwa-modal'; modale.hidden = true;
      modale.setAttribute('role', 'dialog'); modale.setAttribute('aria-modal', 'true'); modale.setAttribute('aria-label', 'Installer l\'application');
      document.body.appendChild(modale);
      modale.addEventListener('click', function(e){ if (e.target === modale || e.target.closest('.pwa-close, .pwa-ok')) fermerAide(); });
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && modale && !modale.hidden) fermerAide(); });
    }
    modale.innerHTML = '<div class="pwa-box"><button type="button" class="pwa-close" aria-label="Fermer">✕</button>' + contenuAide() + '<button type="button" class="pwa-ok">J\'ai compris</button></div>';
    dernierFocus = document.activeElement;
    modale.hidden = false;
    modale.querySelector('.pwa-ok').focus();
  }
  function fermerAide(){ if (modale){ modale.hidden = true; if (dernierFocus && dernierFocus.focus) dernierFocus.focus(); } }

  boutons.forEach(function(b){
    b.addEventListener('click', function(){
      document.body.classList.remove('side-open');
      if (invite){
        var e = invite;
        e.prompt();                               /* fenêtre officielle d'installation du navigateur */
        e.userChoice.then(function(choix){
          if (choix && choix.outcome === 'accepted') installee();
          else invite = null;                     /* refus : le bouton reste, rien ne s'ouvre tout seul */
        });
      } else {
        ouvrirAide();
      }
    });
  });
})();
