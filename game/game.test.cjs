'use strict';
// Run with node --test game/game.test.cjs from the repository root.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  CHAMBERS,
  PLAYERS,
  COLS,
  ROWS,
  createWorld,
  applyCommand,
  onTerminal,
  scene,
  ready,
  pathTo,
  missing,
  validSave,
} = require('./game.js');

const moves = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
function walk(world, player, keys) {
  for (const key of keys) {
    const [dx, dy] = moves[key];
    assert.notEqual(applyCommand(world, { player, dx, dy }), 'blocked', player + ' ' + key);
  }
}
function travel(world, id, target) {
  const commands = pathTo(world, id, target);
  assert.ok(commands);
  for (const cmd of commands) assert.notEqual(applyCommand(world, cmd), 'blocked');
}

test('the first chamber retains the original grid, spawns and terminals', () => {
  const w = createWorld();
  assert.deepEqual([COLS, ROWS], [20, 12]);
  assert.deepEqual(w.zero, { x: 4, y: 9 });
  assert.deepEqual(w.one, { x: 15, y: 9 });
  assert.deepEqual(scene(w).terminals, { zero: { x: 6, y: 5 }, one: { x: 13, y: 5 } });
  for (const [chapter, data] of CHAMBERS.entries()) {
    const current = createWorld(chapter);
    assert.equal(data.rows.length, ROWS);
    assert.ok(data.rows.every(row => row.length === COLS));
    assert.equal(scene(current).homes.length, 4);
    assert.ok(validSave(current));
    for (const id of PLAYERS) assert.ok(!onTerminal(current, id));
  }
});

test('one traveller cannot restore a node alone or in sequence', () => {
  const w = createWorld();
  walk(w, 'zero', 'UUUURR');
  assert.equal(ready(w, 'zero'), true);
  walk(w, 'zero', 'L');
  walk(w, 'one', 'UUUULL');
  assert.equal(w.restored, false);
  walk(w, 'zero', 'R');
  assert.equal(w.restored, true);
  walk(w, 'one', 'R');
  assert.ok(w.restored, 'power stays on even when someone leaves');
  assert.deepEqual(createWorld().one, { x: 15, y: 9 });
  assert.equal(createWorld().restored, false);
});

test('water and malformed commands cannot move a traveller', () => {
  const w = createWorld(),
    before = createWorld();
  for (const [player, dx, dy] of [
    ['zero', 1, 1],
    ['one', 0, 0],
    ['one', 0.2, 0.8],
    ['two', 1, 0],
    ['zero', 0, 2],
  ]) {
    assert.equal(applyCommand(w, { player, dx, dy }), 'blocked');
  }
  assert.deepEqual(w, before);
  assert.equal(pathTo(w, 'zero', scene(w).terminals.one), null);
  assert.equal(validSave({ ...w, one: { x: 99, y: 0 } }), false);
  assert.equal(validSave({ ...w, chapter: 34 }), false);
  assert.equal(validSave({ ...w, collected: [1.1] }), false);
  walk(w, 'zero', 'D');
  assert.equal(applyCommand(w, { player: 'zero', dx: 0, dy: 1 }), 'blocked');
  assert.deepEqual(w.zero, { x: 4, y: 10 });
});

test('Star Wood requires reciprocal switches and latched bridges', () => {
  const w = createWorld(1),
    map = scene(w);
  assert.equal(pathTo(w, 'one', map.switches.one), null);
  assert.equal(pathTo(w, 'zero', map.terminals.zero), null);
  walk(w, 'zero', 'LLUU');
  assert.deepEqual(w.raised, { zero: false, one: true });
  walk(w, 'zero', 'D');
  assert.ok(w.raised.one);
  walk(w, 'one', 'UUUURR');
  walk(w, 'zero', 'URUURURR');
  walk(w, 'one', 'LLULL');
  assert.equal(w.restored, true);
});

test('a short route through the village cannot skip a spark or count it twice', () => {
  const w = createWorld(2),
    map = scene(w);
  for (const id of PLAYERS) travel(w, id, map.switches[id]);
  for (const id of PLAYERS) travel(w, id, map.terminals[id]);
  assert.equal(w.restored, false);
  assert.equal(missing(w).length, 2);
  travel(w, 'zero', { x: 7, y: 9 });
  travel(w, 'zero', map.terminals.zero);
  assert.equal(w.collected.length, 5);
  assert.equal(w.restored, false);
  travel(w, 'one', { x: 12, y: 9 });
  travel(w, 'one', map.terminals.one);
  assert.equal(w.restored, true);
});

test('withholding the final Down input leaves One one tile short', () => {
  const w = createWorld(2);
  walk(w, 'zero', 'RRRL');
  walk(w, 'one', 'LLLR');
  walk(w, 'zero', 'LUUR');
  walk(w, 'one', 'RUUL');
  walk(w, 'zero', 'LDDLLUULUUURRRRD');
  walk(w, 'one', 'RDDRRUURUUULLLL');
  assert.deepEqual(w.one, { x: 13, y: 4 });
  assert.equal(w.collected.length, 6);
  assert.equal(w.restored, false);
  walk(w, 'one', 'D');
  assert.equal(w.restored, true);
});

// Exhaust the reachable state graph and check that every state can lead to a win.
test('no chamber has a reachable dead end', () => {
  const key = w =>
    [
      w.zero.x,
      w.zero.y,
      w.one.x,
      w.one.y,
      +w.raised.zero,
      +w.raised.one,
      w.collected.reduce((bits, i) => bits | (1 << i), 0),
      +w.restored,
    ].join('.');
  for (let i = 0; i < CHAMBERS.length; i++) {
    const start = createWorld(i),
      todo = [start],
      predecessors = new Map([[key(start), new Set()]]);
    const good = new Set();
    for (const w of todo) {
      const from = key(w);
      assert.ok(validSave(w));
      if (w.restored) {
        good.add(from);
        continue;
      }
      for (const player of PLAYERS)
        for (const [dx, dy] of Object.values(moves)) {
          const n = {
            ...w,
            [player]: { ...w[player] },
            raised: { ...w.raised },
            collected: w.collected.slice(),
          };
          if (applyCommand(n, { player, dx, dy }) === 'blocked') continue;
          const to = key(n);
          if (!predecessors.has(to)) {
            predecessors.set(to, new Set());
            todo.push(n);
          }
          predecessors.get(to).add(from);
        }
    }
    for (const k of good) for (const p of predecessors.get(k)) good.add(p);
    assert.equal(good.size, predecessors.size, CHAMBERS[i].name);
  }
});
