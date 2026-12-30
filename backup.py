# Makes a dated zip of every game and of the website, one folder per project, in backups/.
#   python backup.py            all of them
#   python backup.py aura-racer only that one
import sys, zipfile, datetime
from pathlib import Path
here = Path(__file__).parent

def backup(folder, name=None):
    name = name or folder.name
    out = here / 'backups' / name
    out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.date.today().isoformat()
    target, n = out / f'{name}-{stamp}.zip', 2
    while target.exists():
        target, n = out / f'{name}-{stamp}-{n}.zip', n + 1
    files = [f for f in folder.rglob('*') if f.is_file() and 'dist' not in f.relative_to(folder).parts]
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=3) as z:
        for f in files:
            z.write(f, f.relative_to(folder).as_posix())
    with zipfile.ZipFile(target) as z:  # read it back: a backup that was never opened is only a hope
        assert z.testzip() is None and sorted((i.filename, i.file_size) for i in z.infolist()) == sorted((f.relative_to(folder).as_posix(), f.stat().st_size) for f in files), f'bad backup: {target}'
    print(f'{name}: {len(files)} files, {target.stat().st_size / 1e6:.0f} MB, checked')

if __name__ == '__main__':
    projects = [d for d in (here / 'games').iterdir() if (d / 'index.html').exists()] + [here / 'website']
    if not (here / 'games' / 'aura-racer' / 'index.html').exists():
        projects.append(here / 'aura-racer')
    wanted = sys.argv[1:]
    for p in projects:
        if not wanted or p.name in wanted:
            backup(p)
