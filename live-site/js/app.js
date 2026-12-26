(function () {
  'use strict';

  var TZ        = 'Africa/Lagos';
  var SPOTIFY    = '/api/now-playing';
  var usePreviews = false;
  function artworkSource(img, file) {
    img.dataset.original = '/' + file;
    img.src = usePreviews ? '/preview/' + file + '.webp' : img.dataset.original;
  }
  var ASSET_BASE = '/media/gallery/';
  var root = document.documentElement;
  // Set by each page's head script from the second page of a visit on: the
  // entrance has been seen once, so nothing replays it.
  var entered = root.classList.contains('no-enter');
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Leave the initial viewport and restored scroll position alone. Only animate
  // an item on its first entry, without hiding content while waiting for JS.
  var revealMotion = matchMedia('(prefers-reduced-motion: reduce)');
  var revealObserver;
  function watchSections(selector) {
    if (revealMotion.matches || !window.IntersectionObserver) return;
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var node = entry.target;
          observer.unobserve(node);
          if (revealMotion.matches || node.matches(':focus-within,:target,.grabbed')) return;
          node.dataset.entering = '';
          setTimeout(function () { delete node.dataset.entering; }, 700);
        });
      });
      revealMotion.addEventListener('change', function () {
        if (revealMotion.matches) revealObserver.disconnect();
      });
    }
    $$(selector).forEach(function (node) {
      if (node.getBoundingClientRect().top >= innerHeight) revealObserver.observe(node);
    });
  }
  window.addEventListener('pageshow', function () {
    watchSections('main > section:not(.study-section,.cv-section), main > footer, .study-next, .study-label, .study-content > *, .cv-item, .cv-skills, .design-reel');
  }, {once:true});

  var statusBadge = $('.reading-status');
  if (statusBadge) {
    var setStatus = function (open) {
      statusBadge.setAttribute('aria-expanded', String(open));
    };
    var profile = statusBadge.parentElement;
    profile.addEventListener('pointerover', function (event) {
      if (event.pointerType === 'mouse' && event.target.matches('.profile-avatar, .reading-status')) setStatus(true);
    });
    profile.addEventListener('pointerleave', function (event) {
      if (event.pointerType === 'mouse') setStatus(false);
    });
    statusBadge.addEventListener('click', function (event) {
      setStatus(event.pointerType === 'mouse' || statusBadge.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('click', function (event) {
      if (!statusBadge.contains(event.target)) setStatus(false);
    });
    statusBadge.addEventListener('blur', function () { setStatus(false); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setStatus(false);
    });
  }

  /* ---- click sound ----------------------------------------------------- */
  // Cuelume (MIT), https://cuelume.dev. Synthesised Web Audio, no files.
  // Vendored so the sounds don't depend on a CDN staying up.
  var play = null;
  // Sound is opt-in: nobody should open a portfolio in an office and have it
  // click at them. The note below offers it once.
  var audioOn = false;
  try { audioOn = localStorage.getItem('audio') === 'on'; } catch (e) {}

  import('/vendor/cuelume.js').then(function (cuelume) {
    play = cuelume.play;
    cuelume.setEnabled(audioOn);
    cuelume.setVolume(0.5);
    window.__cuelume = cuelume;
  }).catch(function () { /* sounds simply don't load; everything else works */ });

  function click(kind) {
    if (!audioOn || !play) return;
    try { play(kind); } catch (e) {}
  }

  // Three pen contacts at 0, 640 and 900 ms, matching the SVG strokes.
  var penAudio = null;
  function silencePen() {
    if (penAudio) penAudio.pause();
  }
  function writeSound() {
    if (!audioOn || !penAudio) return;
    penAudio.currentTime = 0;
    // Browsers can block hover audio until the first click or tap.
    penAudio.play().catch(function () {});
  }

  // Play on arrival so navigation doesn't cut off the three-second clip.
  var aboutSound;
  var aboutCue = 'aboutSoundAt';
  if ($('.about-page')) {
    var requestedAt = 0;
    try {
      requestedAt = Number(sessionStorage.getItem(aboutCue));
      sessionStorage.removeItem(aboutCue);
    } catch (e) {}
    if (audioOn && Date.now() - requestedAt < 10000) {
      aboutSound = new Audio('/media/audio/alien-glitch.wav');
      aboutSound.play().catch(function () {});
      window.addEventListener('pagehide', function () { aboutSound.pause(); });
    }
  }
  // Low Orbit has its own gain so the speaker can mute everything without
  // changing the level of the short interaction sounds.
  var music, level, loop, loading, suspendTimer, startedAt;
  // A quiet fifth with a short detuned echo, independent of the music slider.
  var marsBus;
  function fadeMars() {
    if (!marsBus) return;
    marsBus.gain.setTargetAtTime(0, music.currentTime, 0.008);
    marsBus = null;
  }
  document.addEventListener('mars-open', function () {
    if (!audioOn || !music || document.hidden) return;
    fadeMars();
    if (music.state !== 'running') music.resume().catch(function () {});
    var bus = marsBus = music.createGain();
    bus.gain.value = 0.012;
    bus.connect(music.destination);
    var start = music.currentTime;
    [[293.66, 0, 1], [440, 0.13, 0.66], [439, 0.34, 0.22]].forEach(function (note, i) {
      var tone = music.createOscillator();
      var envelope = music.createGain();
      var at = start + note[1];
      tone.frequency.setValueAtTime(note[0] * 0.966, at);
      tone.frequency.exponentialRampToValueAtTime(note[0], at + 0.1);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(note[2], at + 0.045);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.05);
      tone.connect(envelope).connect(bus);
      if (i === 2) tone.onended = function () {
        bus.disconnect();
        if (marsBus === bus) marsBus = null;
      };
      tone.start(at);
      tone.stop(at + 1.06);
    });
  });
  document.addEventListener('mars-close', fadeMars);
  function readVolume() {
    try {
      var value = Number(localStorage.getItem('orbitVolume') ?? 5);
      if (Number.isFinite(value)) return Math.max(0, Math.min(value, 100));
    } catch (e) {}
    return 5;
  }
  var volume = readVolume();
  function syncMusic() {
    if (!audioOn || document.hidden) {
      fadeMars();
      if (!music) return;
      level.gain.setTargetAtTime(0, music.currentTime, 0.04);
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(function () {
        if (!audioOn || document.hidden) music.suspend().catch(function () {});
      }, 250);
      return;
    }
    if (!window.AudioContext) return;
    clearTimeout(suspendTimer);
    if (!music) {
      music = new AudioContext();
      level = music.createGain();
      level.gain.value = 0;
      level.connect(music.destination);
    }
    if (music.state !== 'running') music.resume().catch(function () {});
    if (loop) level.gain.setTargetAtTime(volume / 100, music.currentTime, 0.35);
    if (loading || loop) return;
    loading = true;
    fetch('/media/audio/low-orbit.mp3').then(function (response) {
      if (!response.ok) throw new Error('Music unavailable');
      return response.arrayBuffer();
    }).then(function (bytes) {
      return music.decodeAudioData(bytes);
    }).then(function (buffer) {
      var offset = 0;
      try { offset = Number(sessionStorage.getItem('orbitPosition')) || 0; } catch (e) {}
      loop = music.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(level);
      startedAt = music.currentTime - offset;
      loop.start(0, offset);
      if (audioOn && !document.hidden) level.gain.setTargetAtTime(volume / 100, music.currentTime, 0.35);
    }).catch(function () { loading = false; });
  }
  function unlockMusic(event) {
    if (!audioOn || event.target.closest('.audio-toggle')) return;
    if (!music || music.state !== 'running' || (!loading && !loop)) syncMusic();
  }
  document.addEventListener('click', unlockMusic, true);
  document.addEventListener('keydown', unlockMusic, true);
  document.addEventListener('visibilitychange', syncMusic);
  window.addEventListener('pagehide', function () {
    if (!loop) return;
    try {
      sessionStorage.setItem('orbitPosition', (music.currentTime - startedAt) % loop.buffer.duration);
    } catch (e) {}
  });
  var audioBtn = $('.audio-toggle');
  if (audioBtn) {
    var mixer = document.createElement('details');
    mixer.className = 'music-volume';
    mixer.innerHTML = '<summary aria-label="Music volume" title="Music volume">♫</summary>' +
      '<label>Low Orbit <output></output><input aria-label="Music volume" type="range" min="0" max="100"></label>';
    audioBtn.before(mixer);
    var slider = mixer.querySelector('input');
    function setVolume(value) {
      volume = value;
      slider.value = value;
      slider.setAttribute('aria-valuetext', value + '%');
      mixer.querySelector('output').textContent = value + '%';
      if (level && audioOn && !document.hidden) level.gain.setTargetAtTime(volume / 100, music.currentTime, 0.06);
    }
    setVolume(volume);
    slider.addEventListener('input', function () {
      setVolume(slider.valueAsNumber);
      try { localStorage.setItem('orbitVolume', String(volume)); } catch (e) {}
    });
    document.addEventListener('pointerdown', function (e) {
      if (!mixer.contains(e.target)) mixer.open = false;
    });
    mixer.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        mixer.open = false;
        mixer.querySelector('summary').focus();
      }
    });
    var paintAudio = function () {
      mixer.hidden = !audioOn;
      if (!audioOn) mixer.open = false;
      audioBtn.setAttribute('aria-pressed', String(audioOn));
      audioBtn.setAttribute('aria-label', audioOn ? 'Disable audio' : 'Enable audio');
      audioBtn.title = audioOn ? 'Disable audio' : 'Enable audio';
    };
    paintAudio();
    syncMusic();
    function setAudio(enabled) {
      if (enabled === audioOn) return;
      audioOn = enabled;
      syncMusic();
      if (!audioOn) silencePen();
      if (!audioOn && aboutSound) aboutSound.pause();
      if (window.__cuelume) window.__cuelume.setEnabled(audioOn);
      paintAudio();
    }
    audioBtn.addEventListener('click', function () {
      setAudio(!audioOn);
      try { localStorage.setItem('audio', audioOn ? 'on' : 'off'); } catch (e) {}
    });
    function restoreAudio() {
      try { setAudio(localStorage.getItem('audio') === 'on'); } catch (e) {}
    }
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) { restoreAudio(); setVolume(readVolume()); }
    });
    window.addEventListener('storage', function (event) {
      if (event.key === 'audio' || event.key === null) restoreAudio();
      if (event.key === 'orbitVolume' || event.key === null) setVolume(readVolume());
    });
  }

  // Sound is for the things that behave like objects: the cards, which lift
  // under the pointer, and the highlighted links in the prose, whose
  // underline fills in as you reach them. Pills, crumbs, nav links and the
  // writing and playground rows stay silent — a tick on every word the
  // pointer crosses stops meaning anything.
  if (window.matchMedia('(hover: hover)').matches) {
    var lastHover = null;
    document.addEventListener('mouseover', function (e) {
      // the same pair the stylesheet highlights
      var el = e.target.closest('.card, .intro a[href], .connect a[href]');
      if (el === lastHover) return;
      lastHover = el;
      if (el) click('tick');
    }, { passive: true });
  }

  // One place decides what a click sounds like, so per-control handlers never
  // double up. It runs after their own listeners, so switching audio back on
  // is itself audible. Anything not named here makes no sound at all.
  document.addEventListener('click', function (e) {
    if (e.target.closest('.nav-links a[href="/about"]')) {
      if (audioOn && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        try { sessionStorage.setItem(aboutCue, String(Date.now())); } catch (err) {}
      }
      return;
    }
    if (e.target.closest('.art-grid')) return;
    if (e.target.closest('.audio-toggle, .sticker-reset')) return click('toggle');
    // Only the real buttons: about's greeting is a heading, and away from the
    // homepage the avatar is a link home, which sounds like one below
    if (e.target.closest('#greeting, button.avatar-wrap')) return click('press');
    if (e.target.closest('.link-row'))                    return;   // writing and playground, quiet either way
    if (e.target.closest('a[href]:not([href^="#"])'))     return click('page');
  }, { passive: true });

  /* ---- sound note ------------------------------------------------------ */
  // A site that makes noise should say so before it makes any. Injected here
  // rather than written into all seven pages, and gone for good once closed.
  (function () {
    if (!root.classList.contains('note')) return;
    var preview = new URLSearchParams(location.search).has('note');
    var closed = false;
    var note = document.createElement('div');
    note.className = 'sound-note';
    note.setAttribute('role', 'status');
    note.innerHTML =
      '<span>This site has ambient music and sound effects. ' +
      '<button type="button" class="sound-note-off">Turn them on</button>' +
      '<span class="sound-note-where">, or use the speaker up top whenever</span>.</span>' +
      '<button type="button" class="sound-note-x" aria-label="Dismiss">' +
      '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" ' +
      'stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>';
    document.body.appendChild(note);

    // Two frames: one to get it laid out off-screen, one to slide it down
    // into the space already held for it
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (closed) return;
        document.body.classList.add('has-note');
        if (!preview) {
          try { localStorage.setItem('soundNote3', 'seen'); } catch {}
        }
      });
    });

    // Closing it is the visitor's own doing, so the page closing up after it
    // is expected
    var close = function () {
      if (closed) return;
      closed = true;
      note.inert = true;
      document.body.classList.remove('has-note');
      root.classList.remove('note');
      if (!preview) { try { localStorage.setItem('soundNote3', 'seen'); } catch {} }
      setTimeout(function () { note.remove(); }, 600);
    };
    note.querySelector('.sound-note-x').addEventListener('click', close);
    if (audioBtn) audioBtn.addEventListener('click', close, {once:true});
    window.addEventListener('storage', function (event) {
      if (!preview && (event.key === 'audio' || event.key === 'soundNote3')) close();
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted && !preview) close(); });
    note.querySelector('.sound-note-off').addEventListener('click', function () {
      // Through the real toggle, so there is one path that switches sound on
      if (!audioOn && audioBtn) audioBtn.click();
      close();
    });
  })();

  /* ---- greeting + clock ------------------------------------------------ */
  // Use Lagos time for the greeting and clock.
  var clockEl    = $('#clock');
  var timeFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true
  });
  var hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false });
  var dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  var hijriFmt = null;
  try {
    hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: TZ, month: 'numeric', day: 'numeric' });
  } catch (e) {}

  var GREETINGS = {
    morning:   [['en', 'good morning'],   ['yo', 'Ẹ káàárọ̀'],  ['tiv', 'U nder vee'],  ['de', 'Guten Morgen']],
    afternoon: [['en', 'good afternoon'], ['yo', 'Ẹ káàsán'],   ['tiv', 'U pande vee'], ['de', 'Guten Tag']],
    evening:   [['en', 'good evening'],   ['yo', 'Ẹ káalẹ́'],   ['de', 'Guten Abend']],
    night:     [['en', 'good night'],     ['yo', 'Ẹ sùn dáadáa'], ['de', 'Gute Nacht']]
  };

  var FIXED_HOLIDAYS = {
    '01-01': { en: 'Happy New Year',        yo: 'Ẹ kú ọdún tuntun', de: 'frohes neues Jahr' },
    '05-01': { en: "Happy Workers' Day",    yo: 'Ẹ kú ọjọ́ àwọn òṣìṣẹ́', de: 'schönen Tag der Arbeit' },
    '06-12': { en: 'Happy Democracy Day',   yo: 'Ẹ kú ọjọ́ ìjọba tiwa-n-tiwa', de: 'alles Gute zum Tag der Demokratie' },
    '10-01': { en: 'Happy Independence Day', yo: 'Ẹ kú ọjọ́ òmìnira', de: 'alles Gute zum Unabhängigkeitstag' },
    '12-24': { en: 'Happy Christmas Eve',   yo: 'Ẹ kú ìmúrasílẹ̀ fún Kérésìmesì', de: 'frohen Heiligabend' },
    '12-25': { en: 'Merry Christmas',       yo: 'Ẹ kú ọdún Kérésìmesì', de: 'frohe Weihnachten' },
    '12-26': { en: 'Happy Boxing Day',      yo: 'Ẹ kú ọjọ́ kejì Kérésìmesì', de: 'schönen zweiten Weihnachtstag' },
    '12-31': { en: "Happy New Year's Eve",  yo: 'Ẹ kú àṣekágbá ọdún', de: 'guten Rutsch ins neue Jahr' }
  };

  var HIJRI_HOLIDAYS = {
    '10-1':  { en: 'Eid Mubarak',           yo: 'Ẹ kú ọdún Ìtúnú Ààwẹ̀', de: 'Eid Mubarak' },
    '12-10': { en: 'Eid Mubarak',           yo: 'Ẹ kú ọdún Iléyá', de: 'Eid Mubarak' },
    '3-12':  { en: 'Eid-el-Mawlid Mubarak', yo: 'Ẹ kú ayẹyẹ ọjọ́ ìbí Ànábì', de: 'Eid-el-Mawlid Mubarak' }
  };

  var SPECIAL_DATES = {
    '2027-02-19': { en: 'Mars is at opposition tonight', yo: 'Ayé yóò wà láàárín oòrùn àti pílánẹ́ẹ̀tì Máàsì lálẹ́ yìí', de: 'Mars steht heute Nacht in Opposition' }
  };

  function easterYmd(y, offsetDays) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mo = Math.floor((h + l - 7 * m + 114) / 31);
    var dy = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(y, mo - 1, dy + offsetDays)).toISOString().slice(0, 10);
  }

  function getHoliday(now) {
    var ymd = dateFmt.format(now);
    var md = ymd.slice(5);
    if (FIXED_HOLIDAYS[md]) return { id: ymd, wish: FIXED_HOLIDAYS[md] };
    var yr = parseInt(ymd.slice(0, 4), 10);
    if (ymd === easterYmd(yr, -2)) return { id: ymd, wish: { en: 'Blessed Good Friday', yo: 'Ẹ kú ọjọ́ Ẹtì Rere', de: 'ruhigen Karfreitag' } };
    if (ymd === easterYmd(yr, 0))  return { id: ymd, wish: { en: 'Happy Easter', yo: 'Ẹ kú ọdún Àjíǹde', de: 'frohe Ostern' } };
    if (ymd === easterYmd(yr, 1))  return { id: ymd, wish: { en: 'Happy Easter Monday', yo: 'Ẹ kú ọjọ́ Ajé Àjíǹde', de: 'frohen Ostermontag' } };
    if (hijriFmt) {
      var parts = hijriFmt.formatToParts(now);
      var hm, hd;
      for (var p = 0; p < parts.length; p++) {
        if (parts[p].type === 'month') hm = parts[p].value;
        else if (parts[p].type === 'day') hd = parts[p].value;
      }
      var hk = hm + '-' + hd;
      if (HIJRI_HOLIDAYS[hk]) return { id: ymd, wish: HIJRI_HOLIDAYS[hk] };
    }
    if (SPECIAL_DATES[ymd]) return { id: ymd, wish: SPECIAL_DATES[ymd] };
    return null;
  }

  function bucket(h) {
    if (h >= 5  && h < 12) return 'morning';
    if (h >= 12 && h < 17) return 'afternoon';
    if (h >= 17 && h < 22) return 'evening';
    return 'night';
  }

  var greetBtn  = $('#greeting');
  var greetText = $('#greetingText');
  var greetIdx  = 0;
  var greetKey  = null;
  var holidayId = null;
  var greetingLines = [];
  var greetingTimer;
  var greetingSwap;
  var greetingMotion = matchMedia('(prefers-reduced-motion: reduce)');
  var greetingHovered = false;

  function paintGreeting(animate) {
    if (!greetText) return;
    clearTimeout(greetingSwap);
    var pair = greetingLines[greetIdx];
    var write = function () {
      greetText.textContent = pair[1];
      greetText.setAttribute('lang', pair[0]);
      greetText.classList.remove('is-out');
    };
    if (!animate || greetingMotion.matches) { write(); return; }
    greetText.classList.add('is-out');
    greetingSwap = setTimeout(write, 210);
  }

  function scheduleGreeting() {
    clearTimeout(greetingTimer);
    if (document.hidden || greetingMotion.matches || greetingHovered || greetBtn.matches(':focus-visible')) return;
    greetingTimer = setTimeout(nextGreeting, 5000);
  }
  function nextGreeting() {
    greetIdx = (greetIdx + 1) % greetingLines.length;
    paintGreeting(true);
    scheduleGreeting();
  }
  if (greetBtn) {
    greetBtn.addEventListener('click', nextGreeting);
    greetBtn.addEventListener('pointerenter', function (event) {
      greetingHovered = event.pointerType === 'mouse';
      scheduleGreeting();
    });
    greetBtn.addEventListener('pointerleave', function () {
      greetingHovered = false;
      scheduleGreeting();
    });
    greetBtn.addEventListener('focus', scheduleGreeting);
    greetBtn.addEventListener('blur', scheduleGreeting);
    greetingMotion.addEventListener('change', scheduleGreeting);
    document.addEventListener('visibilitychange', scheduleGreeting);
  }

  function tick() {
    var now = new Date();
    if (clockEl) {
      clockEl.textContent = timeFmt.format(now).toLowerCase();
      clockEl.setAttribute('datetime', now.toISOString());
    }
    if (greetText) {
      var key = bucket(parseInt(hourFmt.format(now), 10) % 24);
      var holiday = getHoliday(now);
      var nextHolidayId = holiday ? holiday.id : null;
      if (key !== greetKey || nextHolidayId !== holidayId) {     // crossed into a new part of the day or holiday
        greetKey = key;
        holidayId = nextHolidayId;
        greetingLines = GREETINGS[key].map(function (pair) {
          var wish = holiday && holiday.wish[pair[0]];
          return [pair[0], wish ? pair[1] + ', ' + wish : pair[1]];
        });
        // Reserve the tallest translation so wrapped holiday wishes never move the intro.
        $$('.greeting-size', greetBtn).forEach(function (el) { el.remove(); });
        greetingLines.forEach(function (pair) {
          var size = document.createElement('span');
          size.className = 'greeting-size';
          size.setAttribute('aria-hidden','true');
          size.lang = pair[0];
          size.textContent = pair[1];
          greetBtn.appendChild(size);
        });
        greetIdx = 0;
        paintGreeting(false);
        scheduleGreeting();
      }
    }
  }
  if (clockEl || greetText) { tick(); setInterval(tick, 1000); }

  /* ---- signature ------------------------------------------------------- */
  var signature = $('.sig');
  if (signature) {
    penAudio = new Audio('/media/audio/signature.wav?v=2');
    penAudio.preload = 'auto';
    var penStrokes = [[0,540],[640,175],[900,190]];
    var penMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var lastReplay = -Infinity;
    function drawSignature() {
      if (penMotion.matches) return;
      $$('path', signature).forEach(function (path, i) {
        if (!path.animate) return;
        path.getAnimations().forEach(function (animation) { animation.cancel(); });
        path.animate([{strokeDashoffset:'1'}, {strokeDashoffset:'0'}], {
          delay:penStrokes[i][0], duration:penStrokes[i][1], fill:'backwards',
          easing:'cubic-bezier(.35,0,.45,1)'
        });
      });
    }
    function replaySignature() {
      var now = performance.now();
      if (now-lastReplay < 350 && (!audioOn || !penAudio.paused)) return;
      lastReplay = now;
      drawSignature();
      writeSound();
    }
    if (!entered) drawSignature();
    signature.addEventListener('pointerenter', function (event) {
      if (event.pointerType === 'mouse') replaySignature();
    });
    signature.addEventListener('click', replaySignature);
    if (audioBtn) audioBtn.addEventListener('click', function () {
      if (audioOn) replaySignature();
    });
  }

  /* ---- project rail ---------------------------------------------------- */
  // On a project page the rail lists its sections, from the h2s, so the
  // page can be read as a document: where you are, what's left, jump to
  // any part. The one you're reading is marked as you scroll.
  (function () {
    var toc = $('.rail-toc');
    if (!toc) return;
    var sections = $$('.study-section').filter(function (s) { return $('.study-label', s); });
    if (!sections.length) return;
    var slug = function (t) {
      return t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    };
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var link = function (target, name, cls) {
      if (!target.id) {
        var id = slug(name);
        while (document.getElementById(id)) id += '-part';
        target.id = id;
      }
      var a = document.createElement('a');
      a.href = '#' + target.id;
      a.textContent = name;
      if (cls) a.className = cls;
      a.addEventListener('click', function (e) {
        e.preventDefault();
        target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
        history.replaceState(null, '', '#' + target.id);
      });
      toc.appendChild(a);
      return a;
    };
    // A page can ask for its parts as well (data-parts on the rail): each
    // section's sub-headings, listed under it, so the rail maps the page
    var withParts = toc.hasAttribute('data-parts');
    var parts = [];
    var links = sections.map(function (s, i) {
      var a = link(s, $('.study-label', s).textContent.trim(), withParts && i ? 'rail-section' : '');
      parts[i] = withParts ? $$('.study-subhead', s).map(function (h) {
        return { head: h, a: link(h, h.textContent.trim(), 'rail-part') };
      }) : [];
      return a;
    });

    // The current section: the last one whose top has passed a line a third
    // of the way down the window. At the very bottom, the last one, even if
    // it's too short to ever reach that line. Within it, the part being read
    // the same way.
    var current = '', ticking = false;
    var spy = function () {
      ticking = false;
      var line = window.innerHeight / 3, at = -1, part = -1;
      sections.forEach(function (s, i) { if (s.getBoundingClientRect().top <= line) at = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) at = sections.length - 1;
      if (at >= 0) parts[at].forEach(function (p, j) { if (p.head.getBoundingClientRect().top <= line) part = j; });
      var key = at + ':' + part;
      if (key === current) return;
      current = key;
      links.forEach(function (a, i) {
        if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      parts.forEach(function (list, i) {
        list.forEach(function (p, j) {
          if (i === at && j === part) p.a.setAttribute('aria-current', 'true'); else p.a.removeAttribute('aria-current');
        });
      });
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(spy); }
    }, { passive: true });
    window.addEventListener('resize', spy);
    spy();
  })();

  /* ---- gallery --------------------------------------------------------- */
  // Clicking the avatar opens an inline strip under the nav, pushing the page
  // down. Clicking a photo in the strip opens it larger.
  var PHOTOS = [
    'selfie-hoodie.webp', 'mirror-selfie-arsenal-kit.webp', 'selfie-green-shirt.webp', 'mirror-selfie-black-tee.webp',
    'playing-bass.webp', 'portrait-bw-armchair.webp', 'portrait-studio-chair.webp'
  ].map(function (f) { return ASSET_BASE + f; });

  // Only the homepage's avatar is a button; everywhere else it links home
  var avatarBtn = $('button.avatar-wrap');
  var gallery   = $('#gallery');
  var track     = $('#galleryTrack');

  if (avatarBtn && gallery && track) {
    var built = false, open = false, staggerTimers = [];

    var build = function () {
      PHOTOS.forEach(function (src, i) {
        var card = document.createElement('button');
        card.className = 'gallery-card';
        card.type = 'button';
        card.setAttribute('aria-label', 'View photo ' + (i + 1));
        var img = document.createElement('img');
        img.src = src;
        img.alt = '';
        card.appendChild(img);
        card.addEventListener('click', function () { lightbox(i); });
        track.appendChild(card);
      });
      built = true;
    };

    var stagger = function (on) {
      staggerTimers.forEach(clearTimeout);
      staggerTimers = [];
      var cards = $$('.gallery-card', track);
      if (!on) { cards.forEach(function (c) { c.classList.remove('is-in'); }); return; }
      cards.forEach(function (c, i) {
        staggerTimers.push(setTimeout(function () { c.classList.add('is-in'); }, 60 + i * 80));
      });
    };

    avatarBtn.addEventListener('click', function () {
      if (!built) build();
      open = !open;
      gallery.classList.toggle('is-open', open);
      gallery.setAttribute('aria-hidden', String(!open));
      avatarBtn.classList.toggle('is-active', open);
      avatarBtn.setAttribute('aria-expanded', String(open));
      stagger(open);
    });
  }

  /* ---- "tap me" -------------------------------------------------------- */
  // Nothing says the photo opens a gallery, so once, a comic speech bubble
  // says so: it pops up a moment after the page has settled, stays about
  // eight seconds, and pops away. Once per browser, and never again after
  // the photo has been tapped. ?tap brings it back, for looking at it.
  (function () {
    if (!avatarBtn) return;
    var KEY = 'tapMe1';
    var forced = /[?&]tap(=|&|$)/.test(location.search);
    var seen = false;
    try { seen = localStorage.getItem(KEY) === 'seen'; } catch (e) {}
    if (seen && !forced) return;
    var mark = function () { try { localStorage.setItem(KEY, 'seen'); } catch (e) {} };

    var bubble = document.createElement('span');
    bubble.className = 'tap-bubble';
    bubble.setAttribute('aria-hidden', 'true');   // the button already says what it does
    bubble.textContent = 'tap me!';

    var stay = 0, gone = false;
    var hide = function () {
      if (gone) return;
      gone = true;
      clearTimeout(stay);
      if (!bubble.parentNode) return;
      bubble.classList.add('is-out');
      setTimeout(function () { if (bubble.parentNode) bubble.parentNode.removeChild(bubble); }, 240);
    };
    // after the entrance on a first page; sooner on a later one
    var wait = setTimeout(function () {
      if (gone) return;
      mark();
      avatarBtn.insertAdjacentElement('afterend', bubble);
      stay = setTimeout(hide, 8000);
    }, entered ? 700 : 1500);

    avatarBtn.addEventListener('click', function () {
      clearTimeout(wait);
      mark();
      hide();
    });
  })();

  /* ---- lightbox -------------------------------------------------------- */
  function lightbox(startAt) {
    var idx = startAt, box = null;
    var lastFocus = document.activeElement;

    var show = function (i) {
      idx = (i + PHOTOS.length) % PHOTOS.length;
      $('.lb-img', box).src = PHOTOS[idx];
      $$('.lb-dot', box).forEach(function (d, n) {
        d.classList.toggle('is-on', n === idx);
      });
    };

    var onKey = function (e) {
      if (e.key === 'Escape')     close();
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft')  show(idx - 1);
    };

    var close = function () {
      box.classList.remove('is-open');
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      setTimeout(function () { box.remove(); }, 200);
      if (lastFocus) lastFocus.focus();
    };

    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo');
    box.innerHTML =
      '<div class="lb-inner">' +
        '<button class="lb-close" type="button" aria-label="Close">&#10005;</button>' +
        '<button class="lb-nav lb-prev" type="button" aria-label="Previous">&#8249;</button>' +
        '<img class="lb-img" alt="" />' +
        '<button class="lb-nav lb-next" type="button" aria-label="Next">&#8250;</button>' +
        '<div class="lb-dots">' +
          PHOTOS.map(function () { return '<button class="lb-dot" type="button"></button>'; }).join('') +
        '</div>' +
      '</div>';
    document.body.appendChild(box);
    show(startAt);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { box.classList.add('is-open'); });

    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    $('.lb-close', box).addEventListener('click', close);
    $('.lb-prev',  box).addEventListener('click', function () { show(idx - 1); });
    $('.lb-next',  box).addEventListener('click', function () { show(idx + 1); });
    $$('.lb-dot',  box).forEach(function (d, n) {
      d.addEventListener('click', function () { show(n); });
    });
    document.addEventListener('keydown', onKey);
    $('.lb-close', box).focus();
  }

  /* ---- videos ---------------------------------------------------------- */
  // Case-study clips ship with preload="none" and a poster, so nothing loads
  // until a clip is on screen. They play while mostly visible and pause once
  // scrolled away. With reduced motion they stay on the poster and get
  // controls, so playing one is a choice.
  (function () {
    var vids = $$('video[preload="none"]');
    if (!vids.length) return;

    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !('IntersectionObserver' in window)) {
      vids.forEach(function (v) { v.setAttribute('controls', ''); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          var p = v.play();
          if (p && p.catch) p.catch(function () { /* blocked: poster stays */ });
        } else if (!v.paused) {
          v.pause();
        }
      });
    }, { threshold: 0.4 });

    vids.forEach(function (v) { io.observe(v); });
  })();

  /* ---- work row -------------------------------------------------------- */
  // The row scrolls sideways with its scrollbar hidden, which a trackpad or
  // a finger finds and a mouse wheel doesn't, so step buttons are there
  // whenever a card is cut off, and move one card at a time.
  (function () {
    var row = $('.cards');
    var nav = $('.cards-nav');
    if (!row || !nav) return;
    var steps = $$('.cards-step', nav);
    function update() {
      var max = row.scrollWidth - row.clientWidth;
      // The scroll extent runs on until the last card lines up with the
      // column, so on a wide screen the row still scrolls with every card
      // already in view. "More" means a card past the edge, not scroll left.
      var edge = Math.min(row.getBoundingClientRect().right, root.clientWidth);
      var allIn = row.lastElementChild.getBoundingClientRect().right <= edge + 1;
      steps[0].disabled = row.scrollLeft <= 2;
      steps[1].disabled = row.scrollLeft >= max - 2 || allIn;
      nav.hidden = steps[0].disabled && allIn;
    }
    steps.forEach(function (b) {
      b.addEventListener('click', function () {
        var card = $('.card', row);
        var by = card ? card.getBoundingClientRect().width + 14 : 222;
        row.scrollBy({ left: by * Number(b.dataset.dir), behavior: 'smooth' });
      });
    });
    row.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* ---- card lights ----------------------------------------------------- */
  // The drifting lights repaint every frame they run, so they only run while
  // the row is on screen. (On touch screens the stylesheet holds them still.)
  (function () {
    var rows = $$('.cards');
    if (!rows.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    });
    rows.forEach(function (r) { io.observe(r); });
  })();

  /* ---- card to case study ---------------------------------------------- */
  // Every card and its hero share a view-transition-name, so the card grows
  // into the hero. Left to the stylesheet, all five cards are captured on
  // every page change, and the four nobody followed hang over the next page
  // as fading ghosts. So only the pair that actually meets keeps its name:
  // the card being followed on the way in, the card being returned to on the
  // way back, and a hero only when the homepage is on the other side.
  (function () {
    var named = $$('.cards .card, .study-hero');
    if (!named.length) return;
    // compared as paths, so /work/luotain, /work/luotain/ and
    // /work/luotain.html are one page, and / and /index.html another
    var path = function (u) {
      try {
        return new URL(u, location.href).pathname.replace(/\.html$/, '').replace(/\/(index)?$/, '');
      } catch (e) { return null; }
    };
    var home = '';
    // other: the URL on the far side of the transition, or null to put every
    // name back as the stylesheet has it
    var keep = function (other) {
      var to = other == null ? null : path(other);
      named.forEach(function (el) {
        var mine = el.classList.contains('study-hero') ? home : path(el.href);
        el.style.viewTransitionName = to === null || to === mine ? '' : 'none';
      });
    };
    // On the way out: the page is still here, and this runs just before it
    // is captured
    addEventListener('pageswap', function (e) {
      if (!e.viewTransition || !e.activation || !e.activation.entry) return;
      keep(e.activation.entry.url);
    });
    // On the way in, including coming back from the cache with Back, where
    // the cards still carry whatever the way out left on them
    addEventListener('pagereveal', function (e) {
      var a = window.navigation && navigation.activation;
      keep(e.viewTransition && a && a.from ? a.from.url : null);
    });
  })();

  /* ---- now playing ----------------------------------------------------- */
  var vinyl = $('#vinyl');
  if (vinyl) {
    var art    = $('#vinylArt');
    var state  = $('#playerState');
    var title  = $('#trackTitle');
    var artist = $('#trackArtist');
    var trackLine = $('.player-track');
    var tag    = $('#player');
    var ring = import('/js/record.js').then(function (module) {
      return module.makeRing(vinyl.parentElement);
    }).catch(function () { return null; });

    function paint(d) {
      var named = !!d.title;
      tag.parentNode.hidden = !named && !(d.status === 'unlinked' && location.origin === 'http://127.0.0.1:4173');
      state.textContent = named ? (d.isPlaying ? 'Now playing' : 'Last played') + ' on Spotify' : 'Spotify';
      title.textContent = d.title || '';
      artist.textContent = d.artist || '';
      trackLine.hidden = !named;
      ring.then(function (render) {
        if (render) render(d);
        else vinyl.classList.toggle('spinning', !!d.isPlaying);
      });
      art.hidden = !d.albumArt;
      if (d.albumArt && art.src !== d.albumArt) art.src = d.albumArt;
      if (!d.albumArt) art.removeAttribute('src');
      if (named) tag.href = d.songUrl;
      else tag.removeAttribute('href');
      if (d.status === 'unlinked' && location.origin === 'http://127.0.0.1:4173') {
        state.textContent = 'Connect Spotify';
        tag.href = '/spotify/setup';
      }
    }
      var fetching = false, pollTimer;
    async function poll() {
      if (document.hidden || fetching) return;
      fetching = true;
        clearTimeout(pollTimer);
        var delay = 15000;
      try {
          var sent = performance.now();
        var response = await fetch(SPOTIFY, {cache:'no-store'});
        if (!response.ok) throw new Error();
          var data = await response.json();
          if (data.isPlaying && Number.isFinite(data.progressMs) && Number.isFinite(data.durationMs)) {
            // Account for transit time without counting server-side API calls twice.
            var timing = /player;dur=(\d+)/.exec(response.headers.get('Server-Timing') || '');
            var transit = timing ? Math.max(0, performance.now() - sent - Number(timing[1])) / 2 : 0;
            data.progressMs = Math.min(data.durationMs, data.progressMs + Math.min(transit, 500));
            delay = Math.min(delay, Math.max(1500, data.durationMs - data.progressMs + 300));
          }
          paint(data);
      } catch (e) { paint({status:'unavailable'}); }
        finally {
          fetching = false;
          pollTimer = setTimeout(poll, delay);
        }
    }
    poll();
    document.addEventListener('visibilitychange', poll);
  }

  // Touch and trackpads scroll natively. A mouse can pull either row.
  $$('.movie-strip, .album-grid').forEach(function (row) {
    var start, moved;
    row.addEventListener('dragstart', function (e) { e.preventDefault(); });
    row.addEventListener('pointerdown', function (e) {
      moved = false;
      if (e.pointerType !== 'mouse' || e.button !== 0 || row.scrollWidth <= row.clientWidth) return;
      start = { x: e.clientX, left: row.scrollLeft };
    });
    row.addEventListener('pointermove', function (e) {
      if (!start || !(e.buttons & 1)) return;
      var dx = e.clientX - start.x;
      if (!moved && Math.abs(dx) < 5) return;
      if (!moved) row.setPointerCapture(e.pointerId);
      moved = true;
      row.scrollLeft = start.left - dx;
    });
    function finish() { start = null; }
    row.addEventListener('pointerup', finish);
    row.addEventListener('pointercancel', finish);
    row.addEventListener('pointerleave', finish);
    row.addEventListener('click', function (e) {
      if (moved && e.detail) e.preventDefault();
    }, true);
  });

  /* ---- collage --------------------------------------------------------- */
  function stickerMotion(stickers, reduce, clamp, render, loose) {
    var raf = 0, last = 0;
    function frame(now) {
      var dt = Math.min(34, now - last || 16);
      last = now;
      var busy = false;
      var ease = function (tau) { return 1 - Math.exp(-dt / tau); };
      function advance(s) {
        if (s.el.hidden || !s.ready) return;
        // picked up it grows a touch; hovered, less so
        var tSc = s.held ? (s.cfg.read ? 1.2 : 1.07) : (s.hover ? 1.03 : 1);
        s.sc += (tSc - s.sc) * ease(70);
        // it swings with the drag, the way a held piece of paper does
        var tTilt = 0;
        if (s.held && !reduce) {
          while (s.samples.length > 2 && now - s.samples[0].t > 90) s.samples.shift();
          tTilt = clampN(velocity(s, now).x * 9, -10, 10);
        }
        s.tilt += (tTilt - s.tilt) * ease(110);
        // let go mid-flick, it carries on and slows to a stop
        if (!s.held && (Math.abs(s.vx) > 0.004 || Math.abs(s.vy) > 0.004)) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          var decay = Math.exp(-dt / 190);
          s.vx *= decay; s.vy *= decay;
          var px = s.x, py = s.y;
          clamp(s);
          if (s.x !== px) s.vx = 0;
          if (s.y !== py) s.vy = 0;
          busy = true;
        }
        if (s.held || Math.abs(tSc - s.sc) > 0.0005 || Math.abs(tTilt - s.tilt) > 0.02) busy = true;
        render(s);
      }
      stickers.forEach(advance);
      if (loose) loose.forEach(advance);
      raf = busy ? requestAnimationFrame(frame) : 0;
    }
    function wake() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    return wake;
  }

  var canvas = $('.collage-canvas');
  if (canvas) {
    var items = $$('.collage-item', canvas);
    var z = items.length;

    // Fade each piece in once its image has decoded
    items.forEach(function (item, i) {
      var img = $('img', item);
      var reveal = function () {
        setTimeout(function () { img.classList.add('is-in'); }, 40 * i);
      };
      if (img.complete) reveal(); else img.addEventListener('load', reveal);
      img.addEventListener('error', function () { item.remove(); });
    });

    // A mouse drags a piece straight away. A finger has to rest on one for a
    // moment first: on a phone the collage fills most of the screen, and a
    // swipe across it is someone scrolling the page, not rearranging it.
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var HOLD = 300, SLOP = 10;
    var drag = null, hold = null;

    var pieces = items.map(function (el) {
      return { el:el, cfg:{}, ready:true, x:0, y:0, sc:1, tilt:0, vx:0, vy:0, samples:[] };
    });
    function bounds(s) {
      var rect = s.el.getBoundingClientRect();
      var x = rect.left - s.x, y = rect.top + window.scrollY - s.y;
      s.minX = -x;
      s.maxX = document.documentElement.clientWidth - rect.width - x;
      s.minY = -y;
      s.maxY = document.body.scrollHeight - rect.height - y;
    }
    function constrain(s) {
      s.x = clampN(s.x, s.minX, s.maxX);
      s.y = clampN(s.y, s.minY, s.maxY);
    }
    function paint(s) {
      // Translate in page coordinates, independent of each sticker's initial rotation.
      s.el.style.translate = s.x + 'px ' + s.y + 'px';
      s.el.style.transform = 'rotate(' + s.tilt + 'deg) scale(' + s.sc + ')';
    }
    var animatePieces = stickerMotion(pieces, still, constrain, paint);
    var start = function (s, x, y) {
      if (drag) return;
      bounds(s);
      drag = s;
      s.held = true;
      s.vx = s.vy = 0;
      s.offX = x - s.x;
      s.offY = y - s.y;
      s.samples = [{ t:performance.now(), x:x, y:y }];
      s.el.style.zIndex = ++z;
      s.el.classList.add('is-dragging');
      s.marsTap = !!s.el.dataset.mars;
      if (!s.marsTap) click('press');
      animatePieces();
    };

    var move = function (x, y) {
      if (drag.marsTap && Math.hypot(x - drag.samples[0].x, y - drag.samples[0].y) >= 6) {
        drag.marsTap = false;
        click('press');
      }
      drag.x = x - drag.offX;
      drag.y = y - drag.offY;
      constrain(drag);
      sampleDrag(drag, { timeStamp:performance.now(), clientX:x, clientY:y });
      animatePieces();
    };

    var end = function (e) {
      if (hold) { clearTimeout(hold.timer); hold = null; }
      if (!drag) return;
      drag.el.classList.remove('is-dragging');
      drag.held = false;
      var v = velocity(drag, performance.now());
      if (!still && e && (e.type === 'mouseup' || e.type === 'touchend') && Math.hypot(v.x,v.y) > .35) {
        drag.vx = v.x;
        drag.vy = v.y;
      }
      if (!drag.marsTap) click('release');
      drag = null;
      animatePieces();
    };

    window.addEventListener('blur', end);
    window.addEventListener('resize', function () {
      pieces.forEach(function (s) {
        if (!s.x && !s.y) return;
        bounds(s);
        constrain(s);
        paint(s);
      });
    });
    pieces.forEach(function (s) {
      var item = s.el;
      item.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        s.hover = true;
        animatePieces();
      });
      item.addEventListener('pointerleave', function () {
        s.hover = false;
        animatePieces();
      });
      item.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        e.preventDefault();                  // no text selection or image drag
        start(s, e.pageX, e.pageY);
      });

      item.addEventListener('touchstart', function (e) {
        end();
        if (e.touches.length > 1) return;    // a pinch is the page's
        var t = e.touches[0];
        hold = { x: t.pageX, y: t.pageY, cx: t.pageX, cy: t.pageY };
        hold.timer = setTimeout(function () {
          var h = hold;
          hold = null;
          start(s, h.cx, h.cy);
        }, HOLD);
      }, { passive: true });

      // Touch events keep going to the piece the finger started on, wherever
      // it goes, so this one listener sees the whole gesture. It can't be
      // passive, since a drag has to stop the page scrolling, but it only
      // does that once a hold has become a drag; until then every swipe
      // scrolls as normal.
      item.addEventListener('touchmove', function (e) {
        var t = e.touches[0];
        if (drag) {
          if (e.cancelable) e.preventDefault();
          move(t.pageX, t.pageY);
        } else if (hold) {
          hold.cx = t.pageX; hold.cy = t.pageY;
          if (Math.hypot(hold.cx - hold.x, hold.cy - hold.y) > SLOP) end();   // it's a scroll
        }
      }, { passive: false });
      item.addEventListener('touchend', end);
      item.addEventListener('touchcancel', end);
      // a long press would otherwise bring up the menu mid-drag
      item.addEventListener('contextmenu', function (e) { if (drag) e.preventDefault(); });
    });
    window.addEventListener('mousemove', function (e) { if (drag) move(e.pageX, e.pageY); });
    window.addEventListener('mouseup', end);
  }
  var viewer = document.createElement('dialog');
  viewer.className = 'design-viewer';
  viewer.innerHTML = '<button type="button" aria-label="Close image"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><img alt="">';
  document.body.appendChild(viewer);
  var full = viewer.querySelector('img');
  var slides = [], slide = 0, swipe;
  var count = document.createElement('span');
  count.className = 'slide-count';
  count.setAttribute('aria-live', 'polite');
  viewer.appendChild(count);
  function showSlide(index) {
    slide = (index + slides.length) % slides.length;
    var item = slides[slide];
    viewer.classList.remove('actual-size');
    // Keep the cached print visible while its full-resolution file loads.
    full.src = item.preview || item.src;
    if (item.preview && item.preview !== item.src) {
      var original = new Image();
      original.onload = function () {
        if (slides[slide] === item) full.src = original.src;
      };
      original.src = item.src;
    }
    full.alt = item.alt;
    viewer.setAttribute('aria-label', item.alt);
    count.textContent = slides.length > 1 ? (slide + 1) + ' / ' + slides.length : '';
  }
  viewer.addEventListener('keydown', function (e) {
    if (slides.length < 2 || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    showSlide(slide + (e.key === 'ArrowRight' ? 1 : -1));
  });
  viewer.addEventListener('touchstart', function (e) {
    swipe = e.touches.length === 1 && !viewer.classList.contains('actual-size') ? e.touches[0] : null;
  }, {passive:true});
  viewer.addEventListener('touchcancel', function () { swipe = null; });
  viewer.addEventListener('touchend', function (e) {
    if (!swipe || slides.length < 2) return;
    var dx = e.changedTouches[0].clientX - swipe.clientX;
    var dy = e.changedTouches[0].clientY - swipe.clientY;
    swipe = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) {
      if (e.cancelable) e.preventDefault();
      showSlide(slide + (dx < 0 ? 1 : -1));
    }
  }, {passive:false});
  // A touch that opens the dialog on pointerup can send its click to the new backdrop.
  var viewerPressed = false;
  viewer.addEventListener('pointerdown', function () { viewerPressed = true; });
  viewer.addEventListener('click', function (e) {
    if (e.detail && !viewerPressed) return;
    if (e.target !== full) viewer.close();
    else {
      if (matchMedia('(max-width: 767px), (max-height: 500px) and (max-width: 960px), (pointer: coarse)').matches) return;
      var rect = full.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width;
      var y = (e.clientY - rect.top) / rect.height;
      if (viewer.classList.toggle('actual-size')) {
        viewer.scrollLeft = full.offsetWidth * x - viewer.clientWidth / 2;
        viewer.scrollTop = full.offsetHeight * y - viewer.clientHeight / 2;
      }
    }
  });
  viewer.addEventListener('close', function () {
    slides = [];
    swipe = null;
    viewer.classList.remove('actual-size');
    full.removeAttribute('src');
  });
  function openDesign(button, original) {
    if (viewer.open) return;
    var image = original || button.querySelector('img');
    function entry(el, img) {
      return {
        preview: img && img.dataset.original ? img.currentSrc || img.src : null,
        src: img ? img.dataset.original || img.currentSrc || img.src : el.href,
        alt: (img && img.alt) || el.getAttribute('aria-label') || 'Artwork'
      };
    }
    var selected = entry(button, image);
    var group = button.closest('.art-grid, .about-art');
    var links = group ? $$('a', group) : button.matches('.design-piece') ?
      $$('.design-piece') : button.closest('.project-capture') ? $$('.project-capture a') : [];
    var unique = new Map();
    links.forEach(function (link) {
      var item = entry(link, link.querySelector('img'));
      if (item.src) unique.set(item.src, item);
    });
    unique.set(selected.src, selected);
    slides = Array.from(unique.values());
    showSlide(slides.indexOf(selected));
    viewerPressed = false;
    viewer.showModal();
  }


  $$('.project-capture a, .about-art a, .yeat-art').forEach(function (link) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openDesign(link);
    });
  });

  function sampleDrag(state,e) {
    state.samples.push({t:e.timeStamp,x:e.clientX,y:e.clientY});
    while (state.samples.length>2 && (state.samples.length>12 || e.timeStamp-state.samples[0].t>90)) state.samples.shift();
  }
  // Pointer velocity over the last few samples, in px/ms. A pointer that
  // stopped before letting go throws nothing.
  function velocity(s, now) {
    var pts = s.samples, n = pts.length;
    if (n < 2 || now - pts[n - 1].t > 60) return { x: 0, y: 0 };
    var a = pts[0], b = pts[n - 1], dt = Math.max(8, b.t - a.t);
    return { x: clampN((b.x - a.x) / dt, -2, 2), y: clampN((b.y - a.y) / dt, -2, 2) };
  }

  var clampN = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };

  // The gallery and homepage share the same folder inventory.
  (async function () {
    var grids = $$('.art-grid');
    if (!grids.length) return;
    var paths;
    try {
      var response = await fetch('/designs.json');
      if (!response.ok) throw new Error('Gallery unavailable');
      paths = await response.json();
    } catch (err) {
      grids.forEach(function (grid) { grid.textContent = 'Couldn’t load the gallery. Please refresh.'; });
      return;
    }
    var galleryZ = 2;
    var reset = $('.art-reset');
    var reduced = matchMedia('(prefers-reduced-motion: reduce)');
    var lastTap = null;
    function resetArt() {
      $$('.art-grid a').forEach(function (link) {
        link.getAnimations().forEach(function (animation) { animation.cancel(); });
        link.style.translate = link.style.zIndex = '';
        link.classList.remove('grabbed');
      });
      lastTap = null;
      reset.hidden = true;
    }
    reset.addEventListener('click', function () { resetArt(); click('release'); });
    var layoutWidth = document.documentElement.clientWidth;
    window.addEventListener('resize', function () {
      if (layoutWidth !== document.documentElement.clientWidth) {
        layoutWidth = document.documentElement.clientWidth;
        resetArt();
      }
    });

    function enableArtworkDrag(link) {
      var drag, timer, settle;
      link.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse' && !e.buttons) click('tick');
      });
      function lift() {
        if (!drag) return;
        drag.moving = true;
        lastTap = null;
        link.style.zIndex = ++galleryZ;
        link.classList.add('grabbed');
        reset.hidden = false;
        click('press');
      }
      function position(x,y) {
        var left = Math.max(-drag.left, Math.min(x, drag.maxX));
        var top = Math.max(-drag.top, Math.min(y, drag.maxY));
        return left + 'px ' + top + 'px';
      }
      link.addEventListener('pointerdown', function (e) {
        if (!e.isPrimary || e.button !== 0) return;
        var box = link.getBoundingClientRect();
        link.getAnimations().forEach(function (animation) { animation.cancel(); });
        link.style.translate = '';
        var home = link.getBoundingClientRect();
        var left = home.left, top = home.top + scrollY;
        drag = {id:e.pointerId, x:e.pageX, y:e.pageY, dx:box.left-left, dy:box.top-home.top,
          left:left, top:top, maxX:document.documentElement.clientWidth-left-home.width,
          maxY:document.documentElement.scrollHeight-top-home.height,
          samples:[], touch:e.pointerType === 'touch'};
        link.style.translate = position(drag.dx,drag.dy);
        sampleDrag(drag,e);
        drag.original = link.style.translate;
        link.setPointerCapture(e.pointerId);
        timer = setTimeout(lift,260);
      });
      link.addEventListener('touchmove',function (e) {
        if (drag && drag.moving && e.cancelable) e.preventDefault();
      },{passive:false});
      link.addEventListener('pointermove',function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        var dx = e.pageX-drag.x, dy = e.pageY-drag.y;
        if (!drag.moving) {
          if (Math.hypot(dx,dy) < (drag.touch ? 10 : 6)) return;
          clearTimeout(timer);
          if (drag.touch) { drag.scrolling = true; return; }
          lift();
        }
        sampleDrag(drag,e);
        if (!reduced.matches) {
          var tilt = clampN(velocity(drag,e.timeStamp).x * 9,-10,10);
          link.style.setProperty('--swing',tilt+'deg');
          clearTimeout(settle);
          settle = setTimeout(function () { link.style.removeProperty('--swing'); },85);
        }
        drag.dx += dx;
        drag.dy += dy;
        drag.x = e.pageX;
        drag.y = e.pageY;
        link.style.translate = position(drag.dx,drag.dy);
      });
      function finish(e) {
        if (!drag || drag.id !== e.pointerId) return;
        clearTimeout(timer);
        clearTimeout(settle);
        link.style.removeProperty('--swing');
        link.classList.remove('grabbed');
        if (e.type !== 'pointerup' || drag.scrolling) {
          link.style.translate = drag.original;
          lastTap = null;
        } else if (drag.moving) {
          var v = velocity(drag,e.timeStamp);
          if (!reduced.matches && Math.hypot(v.x,v.y) > 0.35) {
            var from = link.style.translate;
            var to = position(drag.dx+v.x*190,drag.dy+v.y*190);
            link.style.translate = to;
            link.animate([{translate:from},{translate:to}],{duration:850,easing:'cubic-bezier(.17,.8,.32,1)'});
          }
          click('release');
        } else if (lastTap && lastTap.link === link && e.timeStamp-lastTap.time < 420) {
          lastTap = null;
          click('press');
          openDesign(link);
        } else lastTap = {link:link,time:e.timeStamp};
        drag = null;
      }
      ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) {
        link.addEventListener(type,finish);
      });
      link.addEventListener('contextmenu',function (e) { if (drag) e.preventDefault(); });
      link.addEventListener('click',function (e) {
        e.preventDefault();
        if (e.detail === 0 && !e.pointerType) openDesign(link);
      });
    }
    grids.forEach(function (grid) {
      var folder = 'media/design/' + grid.dataset.category + '/';
      var files = paths.filter(function (file) { return file.startsWith(folder); });
      if (!files.length) {
        grid.textContent = grid.dataset.category === 'photography' ? 'I’m putting together a few of my photos.' : 'More work coming soon.';
        return;
      }
      files.forEach(function (file, index) {
        var link = document.createElement('a');
        var image = new Image();
        image.alt = decodeURIComponent(file.slice(folder.length)).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        image.loading = 'lazy';
        image.decoding = 'async';
        link.href = '/' + file;
        artworkSource(image, file);
        link.setAttribute('aria-haspopup', 'dialog');
        link.style.setProperty('--angle', [-6,4,-3,6,-5,2][index % 6] + 'deg');
        image.draggable = link.draggable = false;
        link.setAttribute('aria-describedby', 'art-hint');
        enableArtworkDrag(link);
        link.appendChild(image);
        grid.appendChild(link);
      });
    });
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    watchSections('.art-grid a');
    window.dispatchEvent(new Event('resize'));
  })();

  /* ---- stickers -------------------------------------------------------- */
  // Float a small selection around the homepage, separate from the design reel.
  (async function () {
    var layer = $('.stickers');
    var pile = $('.sticker-pile');
    if (!layer || !pile) return;

    var BASE = '/';
    // File, intrinsic aspect ratio, board position, width and rotation.
    var files = await fetch('/designs.json').then(function (r) {
      return r.ok ? r.json() : [];
    }).catch(function () { return []; });
    files = files.filter(function (path) { return !path.startsWith('media/design/photography/'); });
    var bottom = 140;
    var panelText = {
      'media/stickers/ninja-way.png': "I don't go back on my word. Because that's my ninja way.",
      'media/stickers/ninja-faith.png': "I need to have faith in myself. Have faith that I am the man they all believe in."
    };
    var pool = [
      ['media/stickers/mars.svg',220,220,72,12,96,-14],
      ['media/stickers/yeat.webp',1,1,0,0,106,-12],
      ['media/stickers/earth.svg',200,200,0,0,96,12],
      ['media/stickers/alien.webp',1,1,0,0,93,16],
      ['media/stickers/music.svg',200,200,0,0,93,-12],
      ['media/stickers/yeat-eye.webp',1,1,0,0,96,10],
      ['media/stickers/atlas.svg',2048,1872,263,0,120,12],
      ['icons/atlas-library.svg',32,32,168,bottom+8,105,-9],
      ['media/stickers/bolt.svg',670,940,410,bottom-16,94,10],
      ['icons/yoink-favicon.png',240,160,464,9,194,-11],
      ['media/about/flag-nigeria.webp',506,506,608,bottom-22,156,5],
      ['media/stickers/shield.svg',92,100,315,bottom+3,91,-17],
      ['media/stickers/ninja-way.png',532,384,209,23,202,-6],
      ['media/stickers/ninja-faith.png',500,323,385,75,212,6],
      ['media/stickers/redline.svg',340,146,455,36,216,-12],
      ['media/stickers/finish.svg',156,144,610,45,96,9],
      // Sprite masks use the uploaded sheet's 675 × 1200 coordinate space.
      ['ninja',318,318,230,178,94,13,332,43,'M649 202A158 158 0 1 1 333 202A158 158 0 1 1 649 202Z'],
      ['ninja',168,428,495,172,56,52,9,433,'M82 433H107C139 444 136 490 104 498L109 513H115V657H106V669Q151 679 176 730Q144 716 120 716L92 860 69 715Q38 713 10 731Q36 680 81 669V655H72V515L83 512 84 498C53 489 53 446 82 433ZM114 464A20 20 0 1 1 74 464A20 20 0 1 1 114 464Z'],
      ['ninja',278,370,160,64,86,-10,11,38,'M19 214C-13 114 68 39 150 39C239 39 308 119 281 214Q150 112 19 214ZM27 234Q150 118 273 234Q238 295 174 306V406H127V306Q62 294 27 234Z'],
      ['ninja',278,428,350,54,86,12,173,431,'M243 472L243 451C243 431 312 424 318 446L319 465C409 486 421 572 380 619L386 639C503 709 448 854 315 857C197 859 160 742 222 667L217 645C143 590 173 499 243 472Z'],
      ['ninja',264,264,575,165,97,-12,405,523,'M580 525L584 632L667 698L559 702L493 785L490 678L406 612L514 608ZM561 655A24 24 0 1 1 513 655A24 24 0 1 1 561 655Z'],
      ['ninja',618,282,295,210,146,-10,30,890,'M64 899Q220 882 601 898Q634 899 640 940Q654 1040 636 1136Q631 1164 605 1166Q326 1178 73 1167Q43 1164 38 1132Q21 1007 43 918Q49 903 64 899Z']
    ].map(function (v) {
      var sprite = v[0] === 'ninja';
      return { f:sprite ? 'media/stickers/ninja-sheet.jpg' : v[0], nw:v[1], nh:v[2], x:v[3], y:v[4], w:v[5], r:v[6],
               read:panelText[v[0]], mask:sprite ? new Path2D(v[9]) : null, sx:v[7], sy:v[8] };
    });
    // Keep Mars, the flag and both readable panels. Rotate six others per visit.
    var SET = pool.filter(function (s) { return s.read || /\/(mars\.svg|flag-nigeria\.webp)$/.test(s.f); });
    var extras = pool.filter(function (s) { return !SET.includes(s); });
    while (SET.length < 10 && extras.length) {
      SET.push(extras.splice(Math.floor(Math.random() * extras.length), 1)[0]);
    }
    // The die-cut, drawn once per sticker on a canvas at the screen's real
    // pixel density rather than through an SVG filter, which some browsers
    // run at 1x and threshold into a stair-stepped edge. The border is the
    // art's own outline stamped around a circle, so it follows every shape,
    // comes out round at the corners, and keeps its anti-aliasing. Then a
    // soft shade just inside the cut, so the edge reads as having a
    // thickness.
    // 4px reads as a die-cut without turning into a frame. Art marked own
    // already has its white edge baked in, so it skips the stamp rather than
    // wearing two.
    var BORDER = 4, PAD = BORDER + 3;
    function cut(s) {
      var d = Math.min(2, window.devicePixelRatio || 1);
      var w = s.w, h = s.h;
      var cw = Math.ceil((w + PAD * 2) * d), ch = Math.ceil((h + PAD * 2) * d);
      var sheet = function () {
        var c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        return c;
      };

      var art = sheet(), ac = art.getContext('2d');
      ac.imageSmoothingQuality = 'high';
      if (s.cfg.mask) {
        ac.save();
        ac.translate(PAD*d,PAD*d);
        ac.scale(w*d/s.cfg.nw,h*d/s.cfg.nh);
        ac.translate(-s.cfg.sx,-s.cfg.sy);
        ac.clip(s.cfg.mask,'evenodd');
        ac.drawImage(s.img,0,0,675,1200);
        ac.restore();
      } else {
        var fit = Math.min(w / s.img.naturalWidth, h / s.img.naturalHeight);
        var iw = s.img.naturalWidth * fit, ih = s.img.naturalHeight * fit;
        ac.drawImage(s.img, (PAD + (w-iw)/2) * d, (PAD + (h-ih)/2) * d, iw * d, ih * d);
      }
      // Several of these were exported with a soft drop shadow baked in.
      // Left in, the stamping below grows that faint halo into a white blob
      // and the grey lands on top of the border, so anything that faint
      // goes first. Solid pixels keep their alpha; the band just above the
      // cutoff fades in so real edges stay anti-aliased.
      try {
        var px = ac.getImageData(0, 0, cw, ch), dt = px.data;
        for (var i = 3; i < dt.length; i += 4) {
          var al = dt[i];
          if (al < 160) dt[i] = al <= 100 ? 0 : Math.round((al - 100) * 160 / 60);
        }
        ac.putImageData(px, 0, 0);
      } catch (err) { /* unreadable image: cut it as it is */ }

      var sil = sheet(), sc = sil.getContext('2d');
      (s.cfg.own ? [] : [BORDER, BORDER / 2]).forEach(function (r) {
        var rr = r * d, n = Math.max(16, Math.ceil(2 * Math.PI * rr / 1.2));
        for (var i = 0; i < n; i++) {
          var t = i / n * 2 * Math.PI;
          sc.drawImage(art, Math.cos(t) * rr, Math.sin(t) * rr);
        }
      });
      sc.drawImage(art, 0, 0);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = '#fff';
      sc.fillRect(0, 0, cw, ch);

      // everything but the sticker, to cast the inner shade from
      var outside = sheet(), oc = outside.getContext('2d');
      oc.fillRect(0, 0, cw, ch);
      oc.globalCompositeOperation = 'destination-out';
      oc.drawImage(sil, 0, 0);

      var cv = s.cv;
      cv.width = cw; cv.height = ch;
      cv.style.width = (w + PAD * 2) + 'px';
      cv.style.height = (h + PAD * 2) + 'px';
      cv.style.margin = -PAD + 'px';
      var o = cv.getContext('2d');
      o.drawImage(sil, 0, 0);
      o.drawImage(art, 0, 0);
      // Only the shadow lands: the shape itself is drawn a long way off the
      // canvas and its shadow offset back, so no hard line forms at the cut.
      o.globalCompositeOperation = 'source-atop';
      o.shadowColor = 'rgba(0, 0, 0, 0.12)';
      o.shadowBlur = 2.5 * d;
      o.shadowOffsetX = cw * 2;
      o.shadowOffsetY = 1 * d;
      o.drawImage(outside, -cw * 2, 0);
      s.cutAt = w + 'x' + d;
    }

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, k = 1, z = SET.length;

    var tf = function (x, y, r, sc) {
      return 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' +
             r.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
    };
    // A moved sticker can hang off a side or the bottom, but never so far
    // that there's nothing left to pick it back up by
    var clamp = function (s) {
      s.x = s.cfg.read ? clampN(s.x, 0, Math.max(0,W-s.w)) : clampN(s.x, -s.w * 0.7, W - s.w * 0.3);
      s.y = clampN(s.y, 0, Math.max(0, H - s.h));
    };

    // Detached pieces live outside the animated strips. Keep one per original.
    var loose = new Map();
    function releaseMotion(state,e) {
      state.held=false;
      var v=velocity(state,e.timeStamp);
      if (!reduce && Math.hypot(v.x,v.y)>0.35) {
        state.vx=v.x;
        state.vy=v.y;
      }
      wake();
    }
    function pinPiece(piece, x, y, drag, e) {
      var key = piece.querySelector('img').src;
      if (loose.has(key)) loose.get(key).el.remove();
      piece.classList.replace('design-held','design-loose');
      piece.style.translate = '';
      piece.style.rotate = '';
      piece.style.left = piece.style.top = '0px';
      piece.style.zIndex = ++z;
      piece.title = 'Drag to move, double-click to view';
      piece.removeAttribute('aria-hidden');
      piece.tabIndex = 0;
      layer.removeAttribute('aria-hidden');
      layer.appendChild(piece);
      var bounds=layer.getBoundingClientRect();
      var state = {el:piece, cfg:{read:true}, ready:true, hover:false, held:false,
        x:x-bounds.left, y:y-bounds.top, w:piece.offsetWidth, h:piece.offsetHeight,
        vx:0,vy:0,rot:parseFloat(piece.style.getPropertyValue('--angle')) || 0,
        tilt:drag.tilt || 0, sc:reduce ? 1 : 1.12, samples:drag.samples};
      loose.set(key,state);
      clamp(state);
      render(state);
      releaseMotion(state,e);
      markMoved();
      var grab, lastTap = -Infinity;
      piece.addEventListener('pointerdown',function(e) {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        piece.setPointerCapture(e.pointerId);
        state.vx = state.vy = 0;
        state.samples = [];
        sampleDrag(state,e);
        grab = {id:e.pointerId, x:e.clientX, y:e.clientY, left:state.x, top:state.y};
        piece.style.zIndex = ++z;
      });
      piece.addEventListener('pointermove',function(e) {
        if (!grab || grab.id !== e.pointerId) return;
        var dx = e.clientX-grab.x, dy = e.clientY-grab.y;
        if (!grab.moved && Math.hypot(dx,dy)<5) return;
        if (!grab.moved) click('press');
        grab.moved = true;
        lastTap = -Infinity;
        state.held = true;
        state.x = grab.left+dx;
        state.y = grab.top+dy;
        clamp(state);
        sampleDrag(state,e);
        wake();
      });
      piece.addEventListener('pointerup',function(e) {
        if (!grab || grab.id !== e.pointerId) return;
        if (grab.moved) {
          releaseMotion(state,e);
          click('release');
        }
        else {
          if (e.timeStamp-lastTap<420) { openDesign(piece); lastTap=-Infinity; }
          else lastTap=e.timeStamp;
        }
        grab=null;
      });
      piece.addEventListener('lostpointercapture',function(){ grab=null; state.held=false; wake(); });
      piece.addEventListener('click',function(e){ if (e.detail===0) openDesign(piece); });
    }

    // Each strip has two identical halves. Dragging changes only its phase.
    function addStrip(items, reverse) {
      var strip = document.createElement('div');
      strip.className = 'design-strip';
      var track = document.createElement('div');
      track.className = 'design-track';
      track.style.animationDirection = reverse ? 'reverse' : 'normal';
      var half = items.slice();
      while (half.length < 8) half = half.concat(items);
      var duration = half.length * 5300;
      track.style.animationDuration = duration + 'ms';
      half.concat(half).forEach(function (file, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'design-piece';
        button.setAttribute('aria-label',decodeURIComponent(file.split('/').pop()).replace(/\.[^.]+$/,''));
        button.title = 'Double-click to view full size';
        button.style.setProperty('--angle', [-6,4,-3,6,-5,2][(index % half.length + (reverse ? 2 : 0)) % 6] + 'deg');
        if (index >= items.length) {
          button.tabIndex = -1;
          button.setAttribute('aria-hidden','true');
        }
        var img = new Image();
        img.alt = '';
        img.draggable = false;
        img.decoding = 'async';
        artworkSource(img, file);
        button.appendChild(img);
        track.appendChild(button);
      });
      strip.appendChild(track);
      pile.appendChild(strip);
      var drag, tap;
      function shift(dx) {
        var motion = track.getAnimations()[0];
        if (!motion) return;
        var delta = dx * duration / (track.offsetWidth / 2) * (reverse ? 1 : -1);
        motion.currentTime = ((motion.currentTime + delta) % duration + duration) % duration;
      }
      strip.addEventListener('pointerdown', function (e) {
        if (drag || e.button !== 0 || !e.isPrimary) return;
        var button = e.target.closest('button');
        // The print can move under a stationary finger between taps.
        var touch = e.pointerType === 'touch';
        var previous = tap;
        tap = null;
        var repeat = previous && previous.type === e.pointerType && e.timeStamp - previous.time < 420 &&
          (previous.button === button || (touch && Math.hypot(e.clientX-previous.x, e.clientY-previous.y) <= 28));
        strip.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId, x:e.clientX, y:e.clientY, last:e.clientX, button:button, samples:[],
          threshold:touch ? 12 : 6, repeat:repeat ? previous.button : null};
        sampleDrag(drag,e);
        if (!button) return;
        var rect = button.getBoundingClientRect();
        drag.lift = function () {
          var copy = button.cloneNode(true);
          copy.classList.add('design-held');
          copy.setAttribute('aria-hidden','true');
          copy.tabIndex = -1;
          copy.style.width = button.offsetWidth + 'px';
          copy.style.height = button.offsetHeight + 'px';
          drag.left = rect.left + (rect.width-button.offsetWidth)/2;
          drag.top = rect.top + (rect.height-button.offsetHeight)/2;
          copy.style.left = drag.left + 'px';
          copy.style.top = drag.top + 'px';
          document.body.appendChild(copy);
          drag.copy = copy;
          click('press');
          tap = null;
        };
        drag.timer = setTimeout(drag.lift,260);
      });
      strip.addEventListener('touchmove', function (e) {
        if (drag && drag.copy && e.cancelable) e.preventDefault();
      }, {passive:false});
      strip.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        // Pull across the strip to scrub it, or away from it to lift one print.
        if (!drag.copy && !drag.sliding && drag.button && Math.abs(dy)>drag.threshold && Math.abs(dy)>Math.abs(dx)) {
          clearTimeout(drag.timer);
          drag.lift();
        }
        if (drag.copy) {
          sampleDrag(drag,e);
          drag.tilt = reduce ? 0 : clampN(velocity(drag,e.timeStamp).x*9,-10,10);
          drag.copy.style.rotate = drag.tilt + 'deg';
          drag.copy.style.translate = dx + 'px ' + dy + 'px';
          return;
        }
        if (!drag.sliding && Math.hypot(dx,dy)<drag.threshold) return;
        clearTimeout(drag.timer);
        drag.sliding = true;
        tap = null;
        shift(e.clientX - drag.last);
        drag.last = e.clientX;
      });
      function finish(e) {
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag;
        drag = null;
        clearTimeout(d.timer);
        if (d.copy) {
          var dx=e.clientX-d.x, dy=e.clientY-d.y;
          if (e.type==='pointerup' && Math.hypot(dx,dy)>6) {
            pinPiece(d.copy,d.left+dx,d.top+dy,d,e);
          } else d.copy.remove();
          if (e.type === 'pointerup') click('release');
        } else if (!d.sliding && e.type === 'pointerup' &&
                   Math.hypot(e.clientX-d.x, e.clientY-d.y) <= d.threshold) {
          if (d.repeat) openDesign(d.repeat);
          else if (d.button) tap = {button:d.button,time:e.timeStamp,x:d.x,y:d.y,type:e.pointerType};
        }
      }
      ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) { strip.addEventListener(type,finish); });
      strip.addEventListener('click',function (e) {
        if (e.detail === 0 && e.target.closest('button')) openDesign(e.target.closest('button'));
      });
      strip.addEventListener('focusin',function (e) {
        var r = e.target.getBoundingClientRect(), box = strip.getBoundingClientRect();
        if (r.left < box.left || r.right > box.right) shift(box.left + box.width/2 - r.left - r.width/2);
      });
    }
    if (files.length) {
      pile.removeAttribute('aria-hidden');
      pile.classList.add('design-reel');
      var hint = document.createElement('p');
      hint.className = 'design-hint';
      hint.innerHTML = '<span>Double-click</span><span>Double-tap</span> to see the full design';
      pile.appendChild(hint);
      var split = Math.ceil(files.length/2);
      addStrip(files.slice(0,split), false);
      if (files.length > 1) addStrip(files.slice(split), true);
    }

    var stickers = SET.map(function (cfg, i) {
      var el = document.createElement('div');
      el.className = 'sticker';
      if (cfg.f.endsWith('/mars.svg')) el.dataset.mars = 'true';
      if (cfg.f.includes('/yeat')) el.classList.add('glow-yellow');
      if (cfg.f.endsWith('/alien.webp')) el.classList.add('glow-green');
      el.style.zIndex = i + 1;
      var cv = document.createElement('canvas');
      el.appendChild(cv);
      layer.appendChild(el);
      var img = new Image();
      if (cfg.read) {
        img.alt = cfg.read;
        el.title = 'Tap to read or drag to move';
      }
      img.crossOrigin = 'anonymous';       // the host allows it; needed to read pixels
      img.decoding = 'async';
      return { el: el, cv: cv, img: img, cfg: cfg, i: i, w: 0, h: 0, x: 0, y: 0, rot: cfg.r, tilt: 0, sc: 1,
               vx: 0, vy: 0, down: null, held: false, hover: false, moved: false, ready: false, samples: [], tf: '', cutAt: '' };
    });

    // Keep the stickers in the margins on wide screens. On narrow screens
    // use the spaces between sections, so the text and cards stay accessible.
    var main = pile.closest('main');
    var sections = Array.from(main.children).filter(function(el) {
      return el.matches('.nav,.intro,.cards-section,.link-section,.sticker-pile,footer');
    });
    // Shuffle once per document. Resizes and reset reuse the same arrangement.
    var slots = SET.map(function (_, i) { return i; });
    for (var n = slots.length - 1; n > 0; n--) {
      var pick = Math.floor(Math.random() * (n + 1));
      var tmp = slots[n];
      slots[n] = slots[pick];
      slots[pick] = tmp;
    }
    var offsets = SET.map(function () { return Math.random() * 2 - 1; });
    var places;
    function measure() {
      W = layer.clientWidth;
      H = layer.clientHeight;
      var origin = layer.getBoundingClientRect().top;
      var boxes = sections.map(function (el) { return el.getBoundingClientRect(); });
      var compact = W < 840;
      k = compact ? clampN(W/1200,.31,.39) : clampN((W-540)/540,.5,.79);
      // A gap is indexed by the section following it.
      function gap(n, x, dy) {
        var low = n ? boxes[n-1].bottom : origin + parseFloat(getComputedStyle(document.body).paddingTop);
        return [W*x, (low+boxes[n].top)/2-origin+(dy||0), W*.26, boxes[n].top-low-2*Math.abs(dy||0)];
      }
      function side(n, right, depth, height) {
        var margin = Math.min(350,(W-540)/2);
        var x = 270 + margin*depth;
        return [W/2+(right ? x : -x), boxes[n].top-origin+boxes[n].height*height, 2*margin*Math.min(depth,1-depth), 132];
      }
      // Place stickers around the reel and footer even when sections change.
      var footerIndex = boxes.length - 1, reel = footerIndex - 1;
      places = compact ? [
        gap(0,.18),gap(1,.81),gap(2,.19,-2),gap(2,.81,3),gap(3,.2),
        gap(4,.77),gap(5,.18),gap(reel,.27),gap(reel,.85),gap(footerIndex,.55)
      ] : [
        side(0,false,.65,.1),side(1,true,.58,.32),side(1,false,.42,.8),
        side(3,true,.4,.35),side(3,false,.35,.64),side(4,false,.66,.55),
        side(5,true,.7,.42),gap(reel,.27),gap(reel,.73),gap(footerIndex,.55)
      ];
    }

    function anchor(s) {
      var point = places[slots[s.i]];
      s.x = Math.round(clampN(point[0]+offsets[s.i]*Math.min(20,point[2]*.06)-s.w/2,8,W-s.w-8));
      s.y = Math.round(clampN(point[1]-s.h/2,6,H-s.h-6));
    }

    function render(s) {
      var t = tf(s.x, s.y, s.rot + s.tilt, s.sc);
      if (t !== s.tf) { s.el.style.transform = t; s.tf = t; }
    }

    function layout() {
      measure();
      loose.forEach(function(state) { clamp(state); render(state); });
      markMoved();
      stickers.forEach(function (s) {
        if (!s.img.src) s.img.src = BASE + s.cfg.f;
        var slot = places[slots[s.i]];
        var angle = s.cfg.r * Math.PI / 180;
        var cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
        var ratio = s.cfg.nh / s.cfg.nw;
        // Fit the rotated bounds, including the white sticker edge.
        var maxW = (slot[2]*.86-12)/(cos + sin*ratio);
        var maxH = (slot[3]-16)/(sin + cos*ratio);
        s.w = Math.max(16, Math.floor(Math.min(s.cfg.w*k,maxW,maxH)));
        s.h = Math.round(s.w * s.cfg.nh / s.cfg.nw);
        s.el.style.width = s.w + 'px';
        s.el.style.height = s.h + 'px';
        if (s.ready && s.cutAt !== s.w + 'x' + Math.min(2, window.devicePixelRatio || 1)) cut(s);
        if (s.moved) clamp(s); else anchor(s);
      });
      stickers.forEach(render);
    }

    var wake = stickerMotion(stickers, reduce, clamp, render, loose);

    stickers.forEach(function (s) {
      var el = s.el;

      // Picking one up. A mouse lifts it on press. A finger has to pull it
      // first: on a touch screen the stickers let vertical swipes through to
      // the page (touch-action: pan-y), so a scroll that happens to start on
      // one must leave it where it was. It lifts once the finger has gone
      // 8px sideways, and if the page takes the gesture after all, it goes
      // back.
      var lift = function (e) {
        var d = s.down;
        s.held = true;
        s.moved = true;
        s.vx = s.vy = 0;
        s.offX = d.x - d.fromX;              // held by the point first touched
        s.offY = d.y - d.fromY;
        s.samples = [{ t: e.timeStamp, x: e.pageX, y: e.pageY }];
        el.style.zIndex = ++z;
        el.classList.add('is-held');
        markMoved();
        click('press');
        wake();
      };

      el.addEventListener('pointerdown', function (e) {
        if (!s.ready || e.button !== 0 || s.down) return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        s.down = {
          id: e.pointerId, x: e.pageX, y: e.pageY, fromX: s.x, fromY: s.y, moved: s.moved,
          // whether the page still gets vertical swipes that start here
          sideways: getComputedStyle(el).touchAction !== 'none'
        };
        if (e.pointerType === 'mouse' && !s.cfg.read && !el.dataset.mars) lift(e);
      });
      el.addEventListener('pointermove', function (e) {
        var d = s.down;
        if (!d || e.pointerId !== d.id) return;
        if (!s.held) {
          var dx = Math.abs(e.pageX - d.x), dy = Math.abs(e.pageY - d.y);
          if (d.sideways ? dx < 8 || dx < dy : Math.hypot(dx, dy) < 8) return;
          lift(e);
        }
        s.x = e.pageX - s.offX;
        s.y = e.pageY - s.offY;
        clamp(s);
        s.samples.push({ t: e.timeStamp, x: e.pageX, y: e.pageY });
        if (s.samples.length > 12) s.samples.shift();
        wake();
      });
      var drop = function (e) {
        var d = s.down;
        if (!d || e.pointerId !== d.id) return;
        s.down = null;
        if (!s.held) {
          if (s.cfg.read && e.type === 'pointerup' && Math.hypot(e.pageX-d.x, e.pageY-d.y) < 8) {
            openDesign(el, s.img);
          }
          return;
        }
        s.held = false;
        el.classList.remove('is-held');
        // The browser took the gesture over (a scroll after all, or the
        // system's own): put the sticker back as if it was never touched
        if (e.type === 'pointercancel') {
          s.x = d.fromX;
          s.y = d.fromY;
          s.moved = d.moved;
          s.vx = s.vy = 0;
          markMoved();
          wake();
          return;
        }
        // Only a flick carries on. Setting one down while still drifting a
        // little shouldn't send it anywhere.
        if (!reduce && e.type === 'pointerup') {
          var v = velocity(s, e.timeStamp);
          if (Math.hypot(v.x, v.y) > 0.35) { s.vx = v.x; s.vy = v.y; }
        }
        click('release');
        wake();
      };
      el.addEventListener('pointerup', drop);
      el.addEventListener('pointercancel', drop);
      el.addEventListener('lostpointercapture', drop);   // never left holding one
      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') { s.hover = true; wake(); }
      });
      el.addEventListener('pointerleave', function () { s.hover = false; wake(); });

      var img = s.img;
      img.addEventListener('error', function () { el.remove(); s.el.hidden = true; });
      img.addEventListener('load', function () {
        if (!img.naturalWidth) return;
        s.ready = true;
        cut(s);
        render(s);
        if (reveal) {
          el.classList.add('waiting');
          reveal.observe(el);
        }
      });
    });

    // Animate the inner canvas only. The outer transform belongs to dragging.
    var reveal = !reduce && window.IntersectionObserver && new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        reveal.unobserve(el);
        el.classList.remove('waiting');
        el.querySelector('canvas').animate([
          {opacity:0, transform:'translateY(10px) scale(.96)'},
          {opacity:1, transform:'none'}
        ], {duration:420, easing:'cubic-bezier(.2,.65,.35,1)'});
      });
    }, {threshold:.12, rootMargin:'0px 0px -16px 0px'});

    // Reset lives with the other page controls, and only while there's
    // something to put back: it joins them the first time a sticker moves,
    // and leaves once they're all home again. A control that does nothing
    // until you've played shouldn't sit there greyed out on every visit.
    var chrome = $('.chrome');
    var resetBtn = null, homing = false;
    var markMoved = function () {
      if (homing || !chrome) return;           // reset() hides it once the spin is done
      var any = loose.size > 0 || stickers.some(function (s) { return s.moved; });
      if (!resetBtn) {
        if (!any) return;
        resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'sticker-reset';
        resetBtn.setAttribute('aria-label', 'Put the stickers back');
        resetBtn.title = 'Put the stickers back';
        resetBtn.hidden = true;
        resetBtn.innerHTML =
          '<svg viewBox="0 0 18 18" aria-hidden="true"><g fill="none" stroke="currentColor" ' +
          'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M2.6 9a6.4 6.4 0 1 0 6.4-6.4 6.9 6.9 0 0 0-4.8 1.95L2.6 6.1"/>' +
          '<path d="M2.6 2.6v3.5h3.5"/></g></svg>';
        chrome.insertBefore(resetBtn, chrome.firstChild);
        resetBtn.addEventListener('click', reset);
      }
      if (resetBtn.hidden !== any) return;     // already showing what it should
      // focus that was on it moves to its neighbour rather than to nowhere
      if (!any && document.activeElement === resetBtn && resetBtn.nextElementSibling) {
        resetBtn.nextElementSibling.focus();
      }
      resetBtn.hidden = !any;
      if (any && !reduce) {
        resetBtn.animate([{ opacity: 0, transform: 'scale(0.8)', offset: 0 }],
                         { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
    };

    function reset() {
      loose.forEach(function (state) { state.el.remove(); });
      loose.clear();
      var from = stickers.map(function (s) { return s.tf; });
      stickers.forEach(function (s) {
        s.moved = false; s.held = false; s.down = null; s.vx = s.vy = 0; s.tilt = 0; s.sc = 1;
        s.el.classList.remove('is-held');
        s.el.style.zIndex = s.i + 1;
      });
      z = SET.length;
      // The button stays put through its spin, then goes
      homing = true;
      layout();
      var gone = function () { homing = false; markMoved(); };
      if (reduce) return gone();
      var svg = $('svg', resetBtn);
      if (svg) svg.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)' }],
                           { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
        .finished.then(gone, gone);
      else gone();
      // each one floats home from wherever it was left
      stickers.forEach(function (s, i) {
        if (s.el.hidden || !s.ready || from[i] === s.tf) return;
        s.el.style.pointerEvents = 'none';
        var done = function () { s.el.style.pointerEvents = ''; };
        s.el.animate([{ transform: from[i] }, { transform: s.tf }],
                     { duration: 700, delay: i * 22, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' })
          .finished.then(done, done);
      });
    }

    layout();
    // The page changes height as fonts and images land, and width with the
    // window; re-pin whatever hasn't been moved
    if (window.ResizeObserver) {
      var pending = 0;
      new ResizeObserver(function () {
        if (pending) return;
        pending = requestAnimationFrame(function () { pending = 0; layout(); });
      }).observe(layer);
    } else {
      window.addEventListener('resize', layout);
    }
  })();
})();
import('/js/shortcuts.js').catch(() => {});
if (document.querySelector('.stickers,.collage-canvas')) import('/js/mars.js').catch(() => {});
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.port === '4174')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
