"""Build index.html from src/ parts. Usage: python3 build.py [--check]
--check: fail if the committed index.html is out of date (used by CI)."""
import subprocess, sys, os, tempfile
ROOT = os.path.dirname(os.path.abspath(__file__))
PARTS = ['a_head.html', 'b_core.js', 'phys.js', 'd_draw.js', 'e_game.js', 'f_boot.js']
out = ''
for p in PARTS:
    s = open(os.path.join(ROOT, 'src', p), encoding='utf-8').read()
    if p == 'phys.js':
        s = s.replace("if(typeof module!=='undefined')", "if(false)")
    out += s + '\n'
js = out[out.index('<script>\n{') + 8:out.rindex('</script>')]
tmp = os.path.join(tempfile.gettempdir(), 'ccf_check.js')
open(tmp, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', '--check', tmp], capture_output=True, text=True)
if r.returncode != 0:
    print('SYNTAX ERROR\n' + r.stderr[:2000]); sys.exit(1)
target = os.path.join(ROOT, 'index.html')
if '--check' in sys.argv:
    cur = open(target, encoding='utf-8').read() if os.path.exists(target) else ''
    if cur != out:
        print('index.html is out of date: run python3 build.py and commit it'); sys.exit(1)
    print('index.html up to date'); sys.exit(0)
open(target, 'w', encoding='utf-8').write(out)
print('syntax OK', len(out.encode()), 'bytes')
