# Vortix Games

| Folder | What is in it |
|---|---|
| `website/` | The library website. Preview: `start.bat`. |
| `games/` | One folder per game. |
| `backups/` | One folder per project, with dated zip files. Never uploaded. |

- Back up before a big change: `python backup.py` (or `python backup.py aura-racer` for one game).
- Make the upload folder: `python website/build.py` creates `website/dist/`. Only that folder goes online.
- Backups on this laptop do not survive a broken or lost laptop: copy `backups/` to a drive or cloud now and then.
