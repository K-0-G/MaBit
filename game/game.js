'use strict';

// Pure simulation. A step is one input event, independent of the frame rate.
// Chapter data is JSON-compatible for importing into the C# version.
const Awakening = (() => {
  const CHAMBERS = [
    {
      name: 'Loch of Echoes',
      rows: [
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~h~~~~~~~~~~~~h~~~',
        '~~~~~..~~~~~~..~~~~~',
        '~~~...0~~~~~~1...~~~',
        '~~~..~.~~~~~~.~..~~~',
        '~~.....~~~~~~.....~~',
        '~~...~.~~~~~~.~...~~',
        '~~~.Z..~~~~~~..O.~~~',
        '~~~..~~~h~~h~~~..~~~',
        '~~~~~~~~~~~~~~~~~~~~',
      ],
    },
    {
      name: 'Star Wood',
      rows: [
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~h~~~~~~~~~~~~h~~~',
        '~~~~..0~~~~~~1..~~~~',
        '~~~...~~~~~~~~...b~~',
        '~~~.~~~~~~~~~~~..~~~',
        '~~aA~~~~~~~~~~~B~~~~',
        '~~.~~~~~~~~~~~~...~~',
        '~~..Z.~~~~~~~~.O..~~',
        '~~~~..~~h~~h~~..~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
      ],
    },
    {
      name: 'Kára Village',
      rows: [
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~h~~~~~~~~~~h~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~*...*~~~~~~+...+~~',
        '~~.~~~0~~~~~~1~~~.~~',
        '~~A~~~~~~~~~~~~~~B~~',
        '~~..~.a~~~~~~b.~..~~',
        '~~~.~.~~~~~~~~.~.~~~',
        '~~~.Z..*~~~~+..O.~~~',
        '~~~~..~~h~~h~~..~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
      ],
    },
  ];
  const COLS = 20,
    ROWS = 12;
  const PLAYERS = ['zero', 'one'];
  const STEPS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const owns = { zero: 'Z0a*', one: 'O1b+' };
  const other = id => (id === 'zero' ? 'one' : 'zero');
  const at = (p, q) => p.x === q.x && p.y === q.y;
  const cell = (world, x, y) => CHAMBERS[world.chapter].rows[y]?.[x];
  const maps = CHAMBERS.map(({ rows }) => {
    const map = { start: {}, terminals: {}, switches: {}, bridges: {}, sparks: [], homes: [], tiles: [] };
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '~') return;
        const p = { x, y };
        if (ch === 'h') {
          map.homes.push(p);
          return;
        }
        map.tiles.push(p);
        if (ch === '.') return;
        const id = owns.zero.includes(ch) || ch === 'A' ? 'zero' : 'one';
        if ('ZO'.includes(ch)) map.start[id] = p;
        if ('01'.includes(ch)) map.terminals[id] = p;
        if ('ab'.includes(ch)) map.switches[id] = p;
        if ('AB'.includes(ch)) map.bridges[id] = p;
        if ('*+'.includes(ch)) map.sparks.push({ ...p, id });
      })
    );
    return map;
  });
  const scene = world => maps[world.chapter];
  function createWorld(chapter = 0) {
    const { zero, one } = maps[chapter].start;
    return {
      chapter,
      zero: { ...zero },
      one: { ...one },
      raised: { zero: false, one: false },
      collected: [],
      restored: false,
    };
  }
  const onTerminal = (world, id) => at(world[id], scene(world).terminals[id]);
  const missing = (world, id) =>
    scene(world).sparks.filter((p, i) => (!id || id === p.id) && !world.collected.includes(i));
  const ready = (world, id) => onTerminal(world, id) && missing(world, id).length === 0;
  function walkable(world, x, y) {
    const ch = cell(world, x, y);
    if (!ch || ch === '~' || ch === 'h') return false;
    if (ch === 'A') return world.raised.zero;
    if (ch === 'B') return world.raised.one;
    return true;
  }
  // Returns an event for the renderer and sound. No command timing or camera here.
  function applyCommand(world, { player, dx, dy }) {
    if (
      !PLAYERS.includes(player) ||
      !Number.isInteger(dx) ||
      !Number.isInteger(dy) ||
      Math.abs(dx) + Math.abs(dy) !== 1
    )
      return 'blocked';
    const p = world[player],
      x = p.x + dx,
      y = p.y + dy;
    if (!walkable(world, x, y)) return 'blocked';
    p.x = x;
    p.y = y;
    const map = scene(world),
      partner = other(player);
    if (map.switches[player] && at(p, map.switches[player]) && !world.raised[partner]) {
      world.raised[partner] = true; // Latched, so a solo player can take turns.
      return 'bridge';
    }
    const i = map.sparks.findIndex(s => s.id === player && at(p, s));
    if (i !== -1 && !world.collected.includes(i)) {
      world.collected.push(i);
      return 'spark';
    }
    if (!world.restored && PLAYERS.every(id => ready(world, id))) {
      world.restored = true; // The four habitats stay lit after the pair leave.
      return 'restored';
    }
    return ready(world, player) ? 'link' : 'step';
  }
  // Tap navigation finds a route only across currently walkable terrain.
  // Return ordinary commands, never teleport or skip a switch.
  function pathTo(world, player, target) {
    const queue = [{ ...world[player], path: [] }],
      seen = new Set();
    for (const p of queue) {
      if (at(p, target)) return p.path;
      const key = p.y * COLS + p.x;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const [dx, dy] of STEPS) {
        const x = p.x + dx,
          y = p.y + dy;
        if (walkable(world, x, y) && !seen.has(y * COLS + x))
          queue.push({ x, y, path: [...p.path, { player, dx, dy }] });
      }
    }
    return null;
  }
  function validSave(w) {
    if (
      !w ||
      !Number.isInteger(w.chapter) ||
      !maps[w.chapter] ||
      !Array.isArray(w.collected) ||
      typeof w.restored !== 'boolean'
    )
      return false;
    if (!w.collected.every(i => Number.isInteger(i) && scene(w).sparks[i])) return false;
    if (
      !PLAYERS.every(
        id =>
          typeof w.raised?.[id] === 'boolean' &&
          Number.isInteger(w[id]?.x) &&
          Number.isInteger(w[id]?.y) &&
          walkable(w, w[id].x, w[id].y) &&
          (id === 'zero') === w[id].x < COLS / 2
      )
    )
      return false;
    return !w.restored || !missing(w).length;
  }
  return {
    CHAMBERS,
    COLS,
    ROWS,
    PLAYERS,
    TERMINALS: maps[0].terminals,
    createWorld,
    applyCommand,
    onTerminal,
    scene,
    cell,
    missing,
    ready,
    walkable,
    other,
    pathTo,
    validSave,
  };
})();
if (typeof module !== 'undefined') module.exports = Awakening;
