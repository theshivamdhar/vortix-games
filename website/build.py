# Puts the site and the games together in dist/, the only folder that ever gets uploaded.
import shutil
from pathlib import Path
here = Path(__file__).parent
dist = here / 'dist'
shutil.rmtree(dist, ignore_errors=True)
shutil.copytree(here, dist, ignore=shutil.ignore_patterns('dist', '*.py', 'serve.js', '*.bat'))
game = here.parent / 'games' / 'aura-racer'
if not (game / 'index.html').exists():
    game = here.parent / 'aura-racer'
shutil.copytree(game, dist / 'aura-racer', ignore=shutil.ignore_patterns('serve.js', '*.bat', '*.md'))
files = [f for f in dist.rglob('*') if f.is_file()]
print(len(files), 'files,', round(sum(f.stat().st_size for f in files) / 1e6), 'MB, biggest', round(max(f.stat().st_size for f in files) / 1e6, 1), 'MB')
