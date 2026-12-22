'use strict';

(() => {
  const {
    CHAMBERS,
    PLAYERS,
    scene,
    other,
    ready,
    onTerminal,
    missing,
    createWorld,
    pathTo,
    applyCommand,
    cell,
    validSave,
  } = Awakening;
  const $ = id => document.getElementById(id);
  const sceneCanvas = $('world'),
    dialog = $('panel');
  const art = createScenery(sceneCanvas, $('pine'));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const views = [...document.querySelectorAll('[data-view]')];
  const pads = [...document.querySelectorAll('[data-player]')];
  const names = { zero: 'Zero', one: 'One' };
  const directions = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
  const controls = {
    w: ['zero', 'up'],
    a: ['zero', 'left'],
    s: ['zero', 'down'],
    d: ['zero', 'right'],
    arrowup: ['one', 'up'],
    arrowleft: ['one', 'left'],
    arrowdown: ['one', 'down'],
    arrowright: ['one', 'right'],
    i: ['one', 'up'],
    j: ['one', 'left'],
    k: ['one', 'down'],
    l: ['one', 'right'],
  };
  const saveKey = 'mabit.awakening.2';
  let world = createWorld(),
    view = 'pan',
    playing = false,
    progressed = false;
  let unlocked = 0,
    finished = false,
    muted = false,
    audio,
    output;
  let held = {},
    routes = {},
    toastTimer,
    lastFrame = 0;
  let panel = '',
    origin;
  const active = () => playing && !dialog.open && !document.hidden;

  // Audio cues are synthesised on this device after a user gesture.
  function enableAudio() {
    if (muted || !window.AudioContext) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        output = audio.createGain();
        output.connect(audio.destination);
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {
      $('sound').hidden = true;
    }
  }
  function tone(frequency, delay, duration, volume) {
    if (muted || !output || audio.state === 'closed') return;
    const t = audio.currentTime + delay,
      osc = audio.createOscillator(),
      envelope = audio.createGain();
    osc.frequency.value = frequency;
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(volume, t + 0.014);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(envelope);
    envelope.connect(output);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
  function playCue(event, player) {
    const low = player === 'one';
    if (event === 'step') {
      tone(low ? 196 : 293.66, 0, 0.135, 0.045);
      return;
    }
    const notes = {
      start: [293.66, 440, 587.33],
      link: low ? [293.66, 440, 659.26] : [392, 587.33, 880],
      bridge: [220, 329.63, 440, 659.26],
      spark: [659.26, 987.77, 1318.51],
      restored: [196, 293.66, 392, 493.88, 587.33, 783.99, 987.77, 1174.66],
    }[event];
    notes?.forEach((n, i) => {
      tone(n, i * (event === 'restored' ? 0.127 : 0.083), event === 'restored' ? 1.8 : 0.8, 0.082);
      tone(n * 2.002, i * 0.12, 0.7, 0.011);
    });
  }
  function labelTool(id, symbol, label) {
    const b = $(id);
    b.title = label;
    b.setAttribute('aria-label', label);
    b.querySelector('use').setAttribute('href', '#i-' + symbol);
  }
  function soundUI() {
    $('sound').hidden = !window.AudioContext;
    labelTool('sound', muted ? 'mute' : 'sound', muted ? 'Unmute sound (M)' : 'Mute sound (M)');
    if (output) output.gain.value = muted ? 0 : 1;
  }
  function save() {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ world, progressed, unlocked, finished, muted }));
    } catch {
      /* Play normally when the browser disallows persistent storage. */
    }
  }
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(saveKey));
      if (!data || !validSave(data.world)) return;
      if (
        Number.isInteger(data.unlocked) &&
        data.unlocked >= data.world.chapter &&
        data.unlocked < CHAMBERS.length
      ) {
        world = data.world;
        unlocked = data.unlocked;
        finished = !!data.finished;
        progressed = !!data.progressed;
        muted = !!data.muted;
      }
    } catch {
      /* Ignore incomplete or obsolete saves. */
    }
  }
  function cancel(player) {
    if (held[player]) held[player].button.classList.remove('active');
    delete held[player];
    delete routes[player];
  }
  function stopInputs() {
    PLAYERS.forEach(cancel);
  }
  function announce(text) {
    clearTimeout(toastTimer);
    $('toast').hidden = !text;
    if (!text) return;
    $('toast').textContent = text;
    toastTimer = setTimeout(() => {
      $('toast').hidden = true;
    }, 2200);
  }
  function setView(next) {
    view = next;
    for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    art.frame(world, view, performance.now());
  }
  function hint() {
    if (world.restored)
      return [
        'The loch is awake. Four homes have light again.',
        'Both bridges will stay open. The village is just ahead.',
        'All four homes are alight. They’ll stay lit when you leave.',
      ][world.chapter];
    if (world.chapter === 1) {
      if (!world.raised.one) return 'Move Zero to the sun on the left to raise One’s bridge.';
      if (!world.raised.zero) return 'Cross with One. The sun on the right raises Zero’s bridge.';
    }
    if (world.chapter === 2) {
      if (!world.raised.one && !world.raised.zero)
        return 'Step on both suns to raise the bridges. Gather three sparks each.';
      if (!world.raised.one) return 'Zero, step on the left sun to raise One’s bridge.';
      if (!world.raised.zero) return 'One, step on the right sun to raise Zero’s bridge.';
      if (missing(world).length) {
        const p = PLAYERS.find(id => onTerminal(world, id) && missing(world, id).length);
        if (p) return names[p] + ', collect your remaining sparks and return to your terminal.';
        return 'Collect all six sparks, then stand on the ring and diamond.';
      }
    }
    if (ready(world, 'zero')) return 'Keep Zero on the ring. Guide One to the red diamond.';
    if (ready(world, 'one')) return 'Keep One on the diamond. Guide Zero to the blue ring.';
    return 'Guide Zero to the blue ring and One to the red diamond.';
  }
  const position = p => 'column ' + (p.x + 1) + ', row ' + (p.y + 1);
  function refresh() {
    const map = scene(world);
    const lit = world.restored;
    $('game').classList.toggle('complete', lit);
    $('game').dataset.chapter = world.chapter;
    $('chapter-number').textContent = 'Chamber 0' + (world.chapter + 1) + ' / 03';
    $('chapter').textContent = CHAMBERS[world.chapter].name;
    $('status').textContent = lit
      ? world.chapter === 2
        ? 'Going green together'
        : 'Node restored'
      : 'Diá';
    $('message').textContent = hint();
    $('next').hidden = !lit;
    $('next').textContent = world.chapter === 2 ? 'Play again' : 'Next chamber →';
    const details = [];
    for (const id of PLAYERS) {
      const linked = ready(world, id);
      const el = $(id + '-status');
      el.closest('.player').classList.toggle('linked', linked || lit);
      el.textContent = lit
        ? 'Restored'
        : linked
          ? 'Linked'
          : world.chapter === 2
            ? 3 - missing(world, id).length + ' / 3 sparks'
            : world.chapter === 1 && world.raised[other(id)]
              ? 'Sun lit'
              : id === 'zero'
                ? 'Navigator'
                : 'Sentinel';
      details.push(
        names[id] + ' at ' + position(world[id]) + '. Terminal at ' + position(map.terminals[id]) + '.'
      );
      if (map.switches[id] && !world.raised[other(id)])
        details.push('Sun at ' + position(map.switches[id]) + '.');
      for (const p of missing(world, id)) details.push('Spark at ' + position(p) + '.');
    }
    sceneCanvas.setAttribute('aria-label', details.join(' ') + (lit ? ' Four homes lit.' : ''));
  }
  function move(cmd) {
    const result = applyCommand(world, cmd);
    if (result === 'blocked') {
      const p = world[cmd.player],
        tile = cell(world, p.x + cmd.dx, p.y + cmd.dy);
      if (tile === 'A' || tile === 'B')
        announce(names[other(cmd.player)] + ' needs to step on the sun first.');
      cancel(cmd.player);
      return;
    }
    announce('');
    const now = performance.now();
    art.action(world, cmd, result, now);
    playCue(result, cmd.player);
    progressed = true;
    if (result === 'restored') {
      stopInputs();
      unlocked = Math.max(unlocked, Math.min(world.chapter + 1, CHAMBERS.length - 1));
      if (world.chapter === CHAMBERS.length - 1) finished = true;
    } else if (result !== 'step' && held[cmd.player]) cancel(cmd.player);
    save();
    refresh();
  }
  function press(id, dir, source) {
    if (!active()) return;
    enableAudio();
    cancel(id);
    const button = pads.find(b => b.dataset.player === id && b.dataset.dir === dir);
    button.classList.add('active');
    const [dx, dy] = directions[dir],
      cmd = { player: id, dx, dy };
    held[id] = { cmd, source, button, next: performance.now() + 335 };
    move(cmd);
  }
  function release(source) {
    for (const id of PLAYERS) if (held[id]?.source === source) cancel(id);
  }
  function advanceInputs(now) {
    for (const id of PLAYERS) {
      const h = held[id],
        r = routes[id];
      if (h && now >= h.next) {
        h.next = now + 151;
        move(h.cmd);
      }
      if (r && now >= r.next) {
        r.next = now + 139;
        move(r.moves.shift());
        if (!r.moves.length) delete routes[id];
      }
    }
  }
  sceneCanvas.addEventListener('pointermove', e => {
    if (!active() || e.pointerType !== 'mouse') return;
    const { x, y } = art.tileAt(e);
    const tile = cell(world, x, y);
    sceneCanvas.style.cursor = tile && tile !== '~' && tile !== 'h' ? 'pointer' : 'default';
  });
  sceneCanvas.addEventListener('click', e => {
    if (!active()) return;
    enableAudio();
    const tile = art.tileAt(e),
      ch = cell(world, tile.x, tile.y);
    if (!ch || ch === '~' || ch === 'h') return;
    const id = tile.x < 10 ? 'zero' : 'one';
    cancel(id);
    const moves = pathTo(world, id, tile);
    if (!moves) {
      announce(names[other(id)] + ' needs to step on the sun first.');
      return;
    }
    if (moves.length) routes[id] = { moves, next: 0 };
  });
  for (const b of pads) {
    const { player, dir } = b.dataset;
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(player, dir, e.pointerId);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(event, e => release(e.pointerId));
    b.addEventListener('contextmenu', e => e.preventDefault());
    // Assistive activation or keyboard click without a preceding pointer event.
    b.addEventListener('click', e => {
      if (!e.detail && !e.pointerType) {
        press(player, dir, 'button');
        release('button');
      }
    });
  }
  for (const b of views) b.onclick = () => setView(b.dataset.view);

  function closePanel() {
    if (dialog.open) dialog.close();
    panel = '';
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  }
  function openPanel(id) {
    stopInputs();
    announce('');
    if (!dialog.open) origin = document.activeElement;
    panel = id;
    for (const name of ['instructions', 'paused', 'chapters']) $(name).hidden = name !== id;
    $('panel-title').textContent = {
      instructions: 'How to play',
      paused: 'Paused',
      chapters: 'Choose chamber',
    }[id];
    if (id === 'chapters') {
      $('chapters').replaceChildren();
      CHAMBERS.forEach(({ name }, i) => {
        const b = document.createElement('button'),
          text = document.createElement('span'),
          tag = document.createElement('small');
        text.textContent = '0' + (i + 1) + '   ' + name;
        tag.textContent = i > unlocked ? 'Locked' : finished || i < unlocked ? 'Replay' : 'Start';
        b.disabled = i > unlocked;
        b.append(text, tag);
        b.onclick = () => start(i);
        $('chapters').append(b);
      });
    }
    if (!dialog.open) dialog.showModal();
    $(id).querySelector('button').focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  function dismiss() {
    if (playing && panel === 'chapters') openPanel('paused');
    else closePanel();
  }
  function screen(isGame) {
    playing = isGame;
    $('title-screen').hidden = isGame;
    $('game').hidden = !isGame;
    for (const id of ['help', 'reset', 'pause']) $(id).hidden = !isGame;
    $('select').hidden = unlocked === 0;
    $('begin').querySelector('span').textContent =
      world.restored && world.chapter === 2 ? 'Play again' : progressed ? 'Continue' : 'Begin journey';
  }
  function start(chapter, keepView = false) {
    enableAudio();
    closePanel();
    stopInputs();
    announce('');
    if (chapter !== undefined) world = createWorld(chapter);
    screen(true);
    art.clear();
    refresh();
    setView(keepView ? view : 'pan');
    // Keep focus out of menu buttons when using Enter to change chamber.
    document.activeElement?.blur();
    save();
    playCue('start');
  }
  function next() {
    start((world.chapter + 1) % CHAMBERS.length);
  }
  function begin() {
    world.restored ? next() : start();
  }
  function title() {
    stopInputs();
    closePanel();
    screen(false);
    announce('');
    save();
    lastFrame = 0;
    $('begin').focus({ preventScroll: true });
  }
  function toggleAudio() {
    muted = !muted;
    soundUI();
    save();
    if (!muted) {
      enableAudio();
      playCue('link', 'zero');
    }
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('fullscreen').hidden = true;
    }
  }
  $('fullscreen').hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement;
    labelTool('fullscreen', full ? 'shrink' : 'full', full ? 'Exit full screen (F)' : 'Full screen (F)');
    stopInputs();
  });
  $('begin').onclick = begin;
  $('guide').onclick = $('help').onclick = $('controls').onclick = () => openPanel('instructions');
  $('select').onclick = $('choose').onclick = () => openPanel('chapters');
  $('sound').onclick = toggleAudio;
  $('fullscreen').onclick = fullscreen;
  $('pause').onclick = () => openPanel('paused');
  $('reset').onclick = $('retry').onclick = () => start(world.chapter, true);
  $('leave').onclick = title;
  $('resume').onclick = $('understood').onclick = closePanel;
  $('next').onclick = next;
  $('close').onclick = dismiss;
  dialog.addEventListener('cancel', e => {
    e.preventDefault();
    dismiss();
  });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss();
  });

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || dialog.open) return;
    const key = e.key.toLowerCase(),
      button = e.target.closest('button,a');
    if ((key === 'enter' || key === ' ') && button && (button.matches(':focus-visible') || !playing))
      return;
    let action;
    if (key === 'm') action = toggleAudio;
    else if (key === 'f' && !$('fullscreen').hidden) action = fullscreen;
    else if (key === 'h') action = () => openPanel('instructions');
    else if (!playing) {
      if (key === 'enter' || key === ' ') action = begin;
    } else if (Object.hasOwn(controls, key))
      action = () => {
        if (button) button.blur();
        press(...controls[key], key);
      };
    else if (key === 'escape' || key === 'p') action = () => openPanel('paused');
    else if (key === 'r') action = () => start(world.chapter, true);
    else if (key === 'enter' && world.restored) action = next;
    else if (['1', '2', '3'].includes(key)) action = () => setView(views[Number(key) - 1].dataset.view);
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) action();
  });
  window.addEventListener('keyup', e => release(e.key.toLowerCase()));
  window.addEventListener('blur', stopInputs);
  document.addEventListener('visibilitychange', () => {
    stopInputs();
    if (playing && document.hidden && !dialog.open) openPanel('paused');
  });
  function tick(now) {
    if (!document.hidden && !dialog.open) {
      if (playing) {
        advanceInputs(now);
        if (now - lastFrame >= 1000 / 60 - 1) {
          art.frame(world, view, now);
          lastFrame = now;
        }
      } else if (!lastFrame || (!motion.matches && now - lastFrame >= 42)) {
        drawEmbers($('embers'), motion.matches ? 0 : now);
        lastFrame = now;
      }
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize', () => {
    lastFrame = 0;
  });
  load();
  soundUI();
  screen(false);
  requestAnimationFrame(tick);
})();
