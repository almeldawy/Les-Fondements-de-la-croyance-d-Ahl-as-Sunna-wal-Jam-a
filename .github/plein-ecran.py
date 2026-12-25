#!/usr/bin/env python3
# Ajoute à l'application Android (Capacitor) :
#  - la lecture en plein écran (barres du téléphone masquées, réaffichées d'un glissement depuis le bord) ;
#  - l'écran maintenu allumé tant que le livre est ouvert.
# Modifie le MainActivity.java généré dans android/app/src/main/java/… juste avant la compilation.
import os, re, sys

racine = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('GITHUB_WORKSPACE', '.')
cibles = []
for d, sous, fichiers in os.walk(racine):
    sous[:] = [s for s in sous if s not in ('node_modules', '.git', 'build', '.gradle')]
    if 'MainActivity.java' in fichiers and '/android/app/src/main/java/' in d.replace(os.sep, '/') + '/':
        cibles.append(os.path.join(d, 'MainActivity.java'))
if not cibles:
    sys.exit("plein-ecran.py : aucun MainActivity.java trouvé dans android/app/src/main/java")

IMPORTS = ['android.os.Bundle', 'android.view.WindowManager', 'androidx.core.view.WindowCompat',
           'androidx.core.view.WindowInsetsCompat', 'androidx.core.view.WindowInsetsControllerCompat']
METHODE = '''
    // Plein écran : barres d'état et de navigation masquées (un glissement depuis le bord les réaffiche un instant)
    private void pleinEcran() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat pe = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        pe.hide(WindowInsetsCompat.Type.systemBars());
        pe.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
'''

def ajoute_dans(src, signature, super_appel, corps, nouvelle):
    m = re.search(signature, src)
    if m:
        s = re.compile(re.escape(super_appel) + r'[^;]*;').search(src, m.end())
        pos = s.end() if s else src.index('{', m.end()) + 1
        return src[:pos] + corps + src[pos:]
    fin = src.rstrip().rfind('}')
    return src[:fin] + nouvelle + src[fin:]

for f in cibles:
    src = open(f, encoding='utf-8').read()
    if 'pleinEcran()' in src:
        print('déjà fait :', f); continue
    # imports
    for imp in IMPORTS:
        if not re.search(r'import\s+' + re.escape(imp) + r'\s*;', src):
            src = re.sub(r'(package [^;]+;\s*\n)', r'\1import ' + imp + ';\n', src, count=1)
    # le corps de la classe sur plusieurs lignes (cas « class MainActivity extends BridgeActivity {} »)
    src = re.sub(r'(class\s+MainActivity\s+extends\s+\w+\s*)\{\s*\}', r'\1{\n}', src)
    src = ajoute_dans(src, r'void\s+onCreate\s*\(\s*Bundle\s+\w+\s*\)\s*\{', 'super.onCreate(',
        '\n        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);\n        pleinEcran();',
        '\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n'
        '        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);\n        pleinEcran();\n    }\n')
    src = ajoute_dans(src, r'void\s+onResume\s*\(\s*\)\s*\{', 'super.onResume(', '\n        pleinEcran();',
        '\n    @Override\n    public void onResume() {\n        super.onResume();\n        pleinEcran();\n    }\n')
    src = ajoute_dans(src, r'void\s+onWindowFocusChanged\s*\(\s*boolean\s+(\w+)\s*\)\s*\{', 'super.onWindowFocusChanged(',
        '\n        if (hasWindowFocus()) pleinEcran();',
        '\n    @Override\n    public void onWindowFocusChanged(boolean hasFocus) {\n        super.onWindowFocusChanged(hasFocus);\n        if (hasFocus) pleinEcran();\n    }\n')
    fin = src.rstrip().rfind('}')
    src = src[:fin] + METHODE + src[fin:]
    open(f, 'w', encoding='utf-8').write(src)
    print('plein écran + écran allumé ajoutés :', f)
