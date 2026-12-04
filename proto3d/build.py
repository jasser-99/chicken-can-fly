"""Build proto3d/index.html: one self-contained file (three.js + the game's real physics + the 3D view).
Run from the repo root: python3 proto3d/build.py"""
import os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(D)
rd = lambda p: open(p, encoding='utf-8').read()
html = rd(os.path.join(D, 'head.html'))
html += '<script>\n' + rd(os.path.join(D, 'vendor', 'three-0.149.0.min.js')) + '\n</script>\n'
html += '<script>\n/* game physics, unchanged: src/phys.js */\n' + rd(os.path.join(ROOT, 'src', 'phys.js')) + '\n</script>\n'
html += '<script>\n' + rd(os.path.join(D, 'main.js')) + '\n</script>\n</body></html>\n'
out = os.path.join(D, 'index.html'); open(out, 'w', encoding='utf-8').write(html)
for part in ('main.js',):
    r = subprocess.run(['node', '--check', os.path.join(D, part)], capture_output=True, text=True)
    if r.returncode: print(r.stderr); sys.exit(1)
print('built', out, len(html), 'bytes')
