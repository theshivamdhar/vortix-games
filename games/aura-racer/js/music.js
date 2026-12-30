// The radio, and a DJ that follows the race. Three stations:
//   trending = the original songs, played by YouTube's official player (its picture has to stay visible, that is their rule)
//   aura     = songs that come with the game; also takes over by itself when YouTube cannot be reached
//   mine     = MP3s the player adds; they stay in this browser and are never uploaded
// One song carries the race. When its main part is over the next song takes over: nothing is heard twice in a race. The first
// Aura Mode may bring in a harder song. Drifts, jumps and takedowns never touch the song. Two songs never play together, and the old one goes on until
// the new one is really running, so slow internet gives no silence.
// After the finish the edit brings its own song (EDITS in songs.js): it is put in shortly before the line, starts at the line,
// and beats() tells the edit which beat is sounding right now, so that every cut lies on the music.
const Music = (() => {
  const STATIONS = ['trending', 'aura', 'mine'];
  const SETTLE = 40; // seconds a song gets before Aura Mode may replace it
  const LEAD = 3.4, MAIN = 64; // a race song begins quietly this long before its best part, so the drop lands on GO; and how long that part is
  const read = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) ?? other; } catch { return other; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  // phones start on Aura FM, because YouTube's picture would cover a small screen
  let station = read('auraRacerStation', matchMedia('(pointer: coarse)').matches ? 'aura' : 'trending');
  if (!STATIONS.includes(station)) station = 'trending';
  let ac, filter, master, wanted = false, history = [], failures = 0, mine = [], dim = 0, volume = 1;
  let live = null, waiting = null, picks = {}, cued = null, waitTimer, dropped = false, raced = false, loops = 0;
  const decks = {}; // race = the main song, aura = the one that waits for Aura Mode
  const box = () => document.getElementById('tubeBox');

  // Browsers only allow sound after a click, so the mixer is built on the first play().
  function mixer() {
    if (ac) return ac.resume();
    ac = new AudioContext();
    filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 20000;
    master = ac.createGain();
    master.gain.value = 0.75 * volume;
    filter.connect(master).connect(ac.destination);
  }

  // ---------- two kinds of decks: both know load, play, stop, title ----------
  function fileDeck() {
    const sound = new Audio(), deck = { song: null, playing: false }, gain = ac.createGain(), cut = ac.createBiquadFilter();
    let link, timer;
    sound.preload = 'auto';
    sound.preservesPitch = true;
    cut.type = 'highpass';
    cut.frequency.value = 10;
    ac.createMediaElementSource(sound).connect(cut).connect(gain).connect(filter);
    const bar = () => (deck.song?.bpm ? 240 / deck.song.bpm : 0);
    // go round exactly on a bar, so that you do not hear the seam
    const watch = () => { if (!bar() || !Number.isFinite(sound.duration)) return; const last = deck.song.beat + Math.floor((sound.duration - 0.6 - deck.song.beat) / bar()) * bar(); if (sound.currentTime >= last - 0.03) { sound.currentTime = deck.song.beat + (sound.currentTime - last); deck.turns = (deck.turns || 0) + 1; } else if (deck === live && !waiting && !cued && !deck.song.for && !deck.turns && !deck.over && sound.currentTime > last - 2.6) { deck.over = true; advance(); } };
    Object.assign(deck, {
      load(song) {
        deck.song = song;
        deck.turns = 0;
        deck.over = false;
        sound.playbackRate = 1;
        gain.gain.cancelScheduledValues(0); gain.gain.value = 1;
        cut.frequency.cancelScheduledValues(0); cut.frequency.value = 10;
        if (link) URL.revokeObjectURL(link);
        link = null;
        sound.pause();
        deck.here = false;
        // the whole song is fetched first: only then can it be started and turned round on any beat
        (song.blob ? Promise.resolve(song.blob) : fetch(`music/${encodeURIComponent(song.file)}`).then((answer) => { if (!answer.ok) throw new Error(answer.status); return answer.blob(); }))
          .then((blob) => { if (deck.song !== song || deck.closed) return; sound.src = link = URL.createObjectURL(blob); sound.currentTime = song.at || 0; deck.here = true; if (deck.asked) deck.play(); })
          .catch(() => { if (deck.song === song && !deck.closed) broken(deck); });
      },
      play() { deck.asked = true; if (!deck.here) return; clearInterval(timer); timer = setInterval(watch, 20); sound.play().catch(() => {}); },
      stop() { deck.asked = false; clearInterval(timer); sound.pause(); },
      again() { sound.currentTime = deck.song.beat || 0; deck.play(); },
      time: () => sound.currentTime,
      used: () => sound.currentTime + (deck.turns || 0) * 60,
      // seconds until the next bar of this song begins
      toBar() { const b = bar(); if (!b) return 0; const left = b - ((((sound.currentTime - deck.song.beat) % b) + b) % b); return (left < 0.5 ? left + b : left) / sound.playbackRate; },
      // begin on the first beat, at the tempo of the other song
      mixIn(other) {
        const own = deck.song.bpm, theirs = other.song.bpm * other.rate();
        const fit = [0.5, 1, 2].map((k) => (theirs * k) / own).find((x) => x > 0.92 && x < 1.09);
        sound.playbackRate = fit || 1;
        sound.currentTime = deck.song.beat;
        deck.play();
      },
      rate: () => sound.playbackRate,
      // the old song leaves like at a club: first the bass, then the rest
      mixOut(seconds = 2.4) {
        const t = ac.currentTime;
        cut.frequency.setValueAtTime(60, t);
        cut.frequency.exponentialRampToValueAtTime(3200, t + seconds);
        gain.gain.setValueAtTime(1, t);
        gain.gain.linearRampToValueAtTime(0, t + seconds);
        const song = deck.song;
        setTimeout(() => { if (deck !== live && deck.song === song) deck.stop(); }, seconds * 1000);
      },
      close() { deck.closed = true; deck.asked = false; clearInterval(timer); sound.pause(); sound.removeAttribute('src'); if (link) URL.revokeObjectURL(link); },
    });
    sound.addEventListener('playing', () => { deck.playing = true; started(deck); });
    sound.addEventListener('pause', () => { deck.playing = false; api.onchange?.(); });
    sound.addEventListener('ended', () => ended(deck));
    sound.addEventListener('error', () => { if (deck.song && deck.here && !deck.closed) broken(deck); });
    return deck;
  }

  let tubeReady = null;
  const loadTube = () => (tubeReady ||= new Promise((done, fail) => {
    const late = setTimeout(() => fail(new Error('YouTube did not answer')), 9000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(late); done(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { clearTimeout(late); fail(new Error('YouTube is blocked')); };
    document.head.append(s);
  }).catch((e) => { tubeReady = null; throw e; }));
  function tubeDeck() {
    const deck = { song: null, playing: false, tube: true }, frame = document.createElement('div'), place = document.createElement('div');
    let player = null, ready = false, asked = false, since = 0, watch, begun = 0, turning = false;
    // the stretch of the song that is played: only its main part, and never a piece with talking
    const end = () => { const x = deck.song, stop = x.end || (/phonk/i.test(x.style || '') ? 1e9 : x.at + MAIN), talk = (x.skip || []).find(([from]) => from > x.at + 20); const all = player?.getDuration?.() || 0; return Math.min(stop, talk ? talk[0] : 1e9, all > 5 ? all - 0.6 : 1e9); };
    const guard = setInterval(() => {
      if (!deck.playing || deck.closed || !asked || deck !== live) return;
      const t = player.getCurrentTime(), talk = (deck.song.skip || []).find(([from, to]) => t > from + 0.2 && t < to - 0.4 && to > deck.song.at);
      // a second and a half before the end the next song is started, so there is no hole between them
      if (!deck.song.for && !waiting && !cued && t > end() - 1.6) { if (performance.now() - begun < 3000) return; begun = performance.now(); advance(); }
      else if (t > end() + (waiting ? 8 : 0)) { if (performance.now() - begun < 3000) return; begun = performance.now(); if (loops++ < 2) { api.onrewind?.(); turning = true; player.seekTo(deck.song.at, true); } else api.next(); } else if (talk) player.seekTo(talk[1], true);
    }, 200);
    frame.className = 'deck';
    frame.append(place);
    box().append(frame);
    const go = () => {
      for (const f of box().children) f.style.zIndex = f === frame ? 1 : 0; // the one that plays lies on top (never move it: that reloads the player)
      deck.loud();
      // a song that is waiting or paused starts at once; anything else has to be loaded first
      if (!deck.fresh && [2, 5].includes(player.getPlayerState())) player.playVideo();
      else { deck.fresh = false; since = 0; player.loadVideoById(clip()); }
    };
    const make = () => loadTube().then(() => {
      if (deck.closed || player) return;
      player = new YT.Player(place, {
        width: 200, height: 200, videoId: deck.song.id, playerVars: { playsinline: 1, rel: 0, disablekb: 1, fs: 0, start: Math.floor(from()) },
        events: {
          onReady: () => { if (deck.closed) return; ready = true; if (asked) go(); else cue(); },
          onStateChange: ({ data }) => {
            if (deck.closed) return;
            deck.playing = data === 1;
            if (data === 1) { clearTimeout(watch); if (!asked) { player.pauseVideo(); return; } since ||= player.getCurrentTime(); if (turning) { turning = false; api.ondrop?.(); } started(deck); }
            if (data === 5 && asked) player.playVideo(); // it was asked to play while the song was still being put in
            if (data === 0 && !waiting) ended(deck);
            api.onchange?.();
          },
          onError: () => broken(deck),
        },
      });
    }).catch(() => { if (!deck.closed && station === 'trending') giveUp(); });
    const from = () => { const x = deck.song, early = x.at - deck.early; return deck.early && early >= 0 && !(x.skip || []).some(([a, b]) => early < b && x.at > a) ? early : x.at; };
    const clip = () => ({ videoId: deck.song.id, startSeconds: from() });
    const cue = () => { deck.fresh = false; since = 0; player.cueVideoById(clip()); };
    return Object.assign(deck, {
      // soon = play() follows at once: YouTube ignores a play that comes right after putting a song in, so go() loads it instead
      load(song, soon) { deck.song = song; deck.fresh = true; if (!ready) make(); else if (!asked && !soon) cue(); },
      play() {
        asked = true;
        if (ready) go();
        clearTimeout(watch);
        watch = setTimeout(() => { if (asked && !deck.playing && !deck.closed && live === deck && wanted) broken(deck); }, 6000); // YouTube reports a stuck song very late, so do not wait for that
      },
      stop() { asked = false; clearTimeout(watch); if (ready) player.pauseVideo(); },
      again() { player.loadVideoById(clip()); },
      back() { player.seekTo(deck.song.at, true); },
      time: () => player.getCurrentTime(),
      skip(seconds) { if (deck.early && player.getCurrentTime() + seconds <= deck.song.at + 1) player.seekTo(player.getCurrentTime() + seconds, true); },
      used: () => (since && ready ? player.getCurrentTime() - since : 0),
      loud() { if (ready) player.setVolume(Math.round(88 * (1 - dim * 0.75) * volume)); },
      close() { deck.closed = true; asked = false; clearTimeout(watch); clearInterval(guard); try { player?.destroy(); } catch {} frame.remove(); },
    });
  }

  // ---------- the player's own songs ----------
  const shelf = () => new Promise((done, fail) => {
    const open = indexedDB.open('auraRacerSongs', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('songs', { keyPath: 'file' });
    open.onsuccess = () => done(open.result);
    open.onerror = () => fail(open.error);
  });
  shelf().then((db) => { const all = db.transaction('songs').objectStore('songs').getAll(); all.onsuccess = () => { mine = all.result; api.onchange?.(); }; }).catch(() => {});

  // ---------- choosing a song ----------
  const keyOf = (x) => x.id || x.file, plain = (x) => x?.name.replace(/ \(.*/, '');
  // Aura Mode gets the hardest songs (wreck and aura in songs.js), a race starts with any of the others
  const list = (role) => (role === 'win' || role === 'lose' ? EDITS.filter((s) => s.for === role && !!s.id === (station === 'trending')) : station === 'mine' ? (role === 'race' ? mine : []) : (station === 'trending' ? TRENDING : SONGS).filter((s) => (s.on === 'aura' || s.on === 'wreck') === (role === 'aura')));
  // an order that never repeats until every song has been heard
  function draw(role) {
    const all = list(role), key = `auraRacerBag-${station}-${role}`, heard = [live, decks[role]].map((d) => plain(d?.song));
    if (!all.length) return null;
    let bag = read(key, []).filter((k) => all.some((s) => keyOf(s) === k));
    if (!bag.length) {
      bag = all.map(keyOf).sort(() => Math.random() - 0.5);
      if (bag.length > 1 && heard.includes(plain(all.find((s) => keyOf(s) === bag[bag.length - 1])))) bag.reverse();
    }
    // two versions of one song should not follow each other
    let at = bag.length - 1;
    while (at > 0 && heard.includes(plain(all.find((s) => keyOf(s) === bag[at])))) at--;
    const [k] = bag.splice(at, 1);
    write(key, bag);
    return all.find((s) => keyOf(s) === k);
  }
  function deck(role, song, soon) {
    let d = decks[role];
    if (d && !song && d.song && !d.song.for) return d;
    song ||= draw(role);
    if (!song) return null;
    d ||= decks[role] = station === 'trending' ? tubeDeck() : fileDeck();
    d.role = song.for || role;
    d.load(song, soon);
    return d;
  }

  // ---------- the DJ ----------
  function started(d) {
    failures = 0;
    if (d === live) { api.onchange?.(); return; }
    if (d !== waiting || !wanted) { d.stop(); return; }
    clearTimeout(waitTimer);
    waiting = null;
    const old = live;
    live = d;
    dropped = true;
    loops = 0;
    if (old?.mixOut && d.mixOut) old.mixOut(d.song.for ? 0.5 : 2.4); else old?.stop();
    if (!d.song.for) api.ondrop?.();
    api.onchange?.();
  }
  // Aura Mode: the only thing that changes the song during a race, and only once
  function drop() {
    if (!wanted || !live?.playing || waiting || dropped || live.used() < SETTLE) return false;
    const mix = !live.tube && live.song.bpm;
    if (mix && decks.aura?.song) { // the hard song whose tempo fits best
      const fit = (x) => Math.min(...[0.5, 1, 2].map((k) => Math.abs(Math.log2((live.song.bpm * k) / x.bpm))));
      const best = list('aura').filter((x) => x.bpm && plain(x) !== plain(live.song)).sort((x, y) => fit(x) - fit(y))[0];
      if (best && fit(best) < fit(decks.aura.song) - 0.05) decks.aura.load(best);
    }
    const d = deck('aura', null, true);
    if (!d) return false;
    waiting = d;
    if (mix && d.song.bpm) { const wait = live.toBar(); api.onbuild?.(wait); setTimeout(() => { if (waiting === d && wanted) d.mixIn(live); }, wait * 1000 - 25); } else d.play();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => { // it did not start in time: stay with the song we have
      if (waiting !== d) return;
      waiting = null;
      d.stop();
      const next = draw('aura');
      if (next) d.load(next);
      if (wanted && live && !live.playing) live.again();
    }, 6500);
    return true;
  }
  // ---------- the song of the edit ----------
  // kind = win or lose; called again when the places change shortly before the line
  function prepare(kind, now) {
    if (!wanted || waiting || cued?.kind === kind) return;
    picks[kind] ||= draw(kind);
    if (!picks[kind]) return;
    dropped = true; // from here on Aura Mode leaves the songs alone
    cued = { kind, deck: deck(live === decks.race ? 'aura' : 'race', picks[kind], now) };
  }
  // It is started a moment before the line, so that its first beat comes right after it. How long a player needs from "play" to
  // the first sound differs per computer, so that is measured every time.
  let lag = Math.min(1.2, Math.max(0.05, read('auraRacerLag', 0.55))), askedAt = 0;
  // the song of the edit already runs: still right for this ending? late = seconds after its first beat that are too many
  function running(kind, late) {
    const d = waiting?.song.for ? waiting : live?.song?.for ? live : null;
    if (!d || d.song.for !== kind || !wanted) return null;
    const b = d === live ? beats() : null;
    if (b !== null && (b * 60) / d.song.bpm > late) { d.back?.(); seen = -1; } // you crashed on the last metres: once more from its start
    return d.song;
  }
  function toEdit(kind) {
    askedAt = performance.now();
    if (waiting && (!waiting.song.for || waiting.song.for !== kind)) { waiting.stop(); waiting = null; clearTimeout(waitTimer); }
    prepare(kind, true);
    if (!wanted || cued?.kind !== kind) return null;
    const d = waiting = cued.deck, song = d.song;
    delete picks[kind];
    cued = null;
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => { if (waiting === d) { waiting = null; d.stop(); } }, 7000);
    d.play();
    return song;
  }
  // which beat of the edit is sounding now (0 = its first cut); null while the song is not running
  let seen = -1, seenAt = 0;
  function beats() {
    const x = live?.song;
    if (!x?.for || !live.playing) return null;
    const t = live.time(), now = performance.now();
    if (askedAt && t > x.at + 0.05) { // the first sign of life
      const took = (now - askedAt) / 1000 - (t - x.at);
      askedAt = 0;
      if (took > 0 && took < 3) write('auraRacerLag', (lag = Math.min(1.2, lag * 0.5 + took * 0.5)));
    }
    if (t !== seen) { seen = t; seenAt = now; } else if (now - seenAt > 200) return null; // it is stuck
    return (t - x.from) / (60 / x.bpm);
  }
  // the main part is over: the next song takes over while this one runs out
  function advance() {
    if (!wanted || waiting || cued) return;
    const role = live === decks.race ? 'aura' : 'race', song = draw('race');
    if (!song || keyOf(song) === keyOf(live.song)) return live.again();
    history.push(live.song);
    dropped = true;
    const d = waiting = deck(role, song, true);
    d.early = 0;
    if (d.mixIn && d.song.bpm && live.song.bpm) d.mixIn(live); else d.play();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => { if (waiting !== d) return; waiting = null; d.stop(); if (wanted) live.again(); }, 7000);
  }
  function ended(d) {
    if (d !== live || !wanted || waiting) return;
    if (d.song.for || cued) d.again(); else advance();
  }
  function broken(d) {
    if (d.closed) return;
    if (++failures >= 4) { failures = 0; return station === 'trending' ? giveUp() : undefined; }
    const next = draw(d.role);
    if (!next) return;
    const on = (d === live || d === waiting) && wanted;
    d.load(next, on);
    if (on) d.play();
  }
  const giveUp = () => { if (station !== 'trending') return; api.onnotice?.('YouTube is not available, switched to Aura FM'); setStation('aura'); if (wanted) begin(); };
  function setStation(name) {
    for (const key of Object.keys(decks)) { decks[key].close(); delete decks[key]; }
    clearTimeout(waitTimer);
    station = name;
    live = waiting = null;
    history = [];
    picks = {};
    cued = null;
    failures = 0;
    write('auraRacerStation', name);
    box().hidden = name !== 'trending';
    api.onchange?.();
  }
  function begin(song, early) {
    mixer();
    wanted = true;
    box().hidden = station !== 'trending';
    dropped = raced = false;
    loops = 0;
    cued = null;
    if (live && live !== decks.race) live.stop();
    waiting?.stop();
    waiting = null;
    clearTimeout(waitTimer);
    if (decks.race) decks.race.early = early;
    live = deck('race', song);
    if (live) live.early = early;
    if (!live) { wanted = false; api.onchange?.(); return; }
    live.play();
    // the Aura Mode song is made ready a little later, or changed if it has been heard
    setTimeout(() => {
      const d = decks.aura;
      if (!wanted || waiting || live === d) return;
      if (!d) deck('aura'); else if (d.used() > 0 || d.song.for) { const next = draw('aura'); if (next) d.load(next); }
    }, station === 'trending' ? 5000 : 500);
    api.onchange?.();
  }

  const api = {
    onchange: null, onnotice: null, ondrop: null, onbuild: null, onrewind: null, drop,
    get station() { return station; },
    get playing() { return wanted && !!live?.playing; },
    get title() { return live?.song ? `${live.song.name}${live.song.artist ? ` · ${live.song.artist}` : ''}` : station === 'mine' && !mine.length ? 'Add your own MP3s' : 'Music'; },
    get file() { return live?.song && keyOf(live.song); },
    play() { mixer(); if (!live) return begin(); wanted = true; live.play(); },
    pause() { wanted = false; waiting?.stop(); waiting = null; live?.stop(); api.onchange?.(); },
    prepare, toEdit, beats, running,
    get lead() { return lag + 0.85; }, // seconds from asking for the edit's song to its first beat
    toggle() { api.playing ? api.pause() : api.play(); },
    next(early) { const song = decks.race?.song; if (song && !song.for) history.push(song); begin(draw('race'), early > 0 ? early : 0); },
    // every race gets a new song, except when the menu song has only just begun: that one simply goes on
    race(film = 0) { if (!(live?.playing && !raced && live.used() < 30)) api.next(LEAD + film); raced = true; },
    // the film before the start was skipped: jump ahead, so that the drop still lands on GO
    hurry(seconds) { if (wanted && !waiting && live?.playing && live.skip) live.skip(seconds); },
    prev() { begin(history.pop() || decks.race?.song); },
    change() { setStation(STATIONS[(STATIONS.indexOf(station) + 1) % 3]); begin(); },
    async add(files) {
      const songs = files.filter((f) => f.type.startsWith('audio/')).map((f) => ({ file: `${f.name}-${f.size}`, name: f.name.replace(/\.[^.]+$/, ''), blob: f }));
      if (!songs.length) return;
      mine = [...mine.filter((m) => !songs.some((s) => s.file === m.file)), ...songs];
      try { const db = await shelf(), store = db.transaction('songs', 'readwrite').objectStore('songs'); for (const s of songs) store.put(s); } catch {}
      if (station === 'mine') { setStation('mine'); begin(); }
    },
    setVolume(v) { volume = v; if (ac) master.gain.setTargetAtTime(0.75 * v, ac.currentTime, 0.03); for (const d of Object.values(decks)) d.loud?.(); },
    // muffled = 0..1, used for slow motion and flying
    muffle(amount) {
      if (ac) filter.frequency.setTargetAtTime(20000 * (0.03 ** amount), ac.currentTime, 0.08);
      if (Math.abs(amount - dim) > 0.05) { dim = amount; for (const d of Object.values(decks)) d.loud?.(); }
    },
  };
  return api;
})();
