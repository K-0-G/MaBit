'use strict';

// The renderer owns every interpolated coordinate. The model stays on the integer grid.
function createScenery(canvas, tree) {
  const { PLAYERS, scene, cell, ready, walkable, other } = Awakening;
  const W = 720,
    H = 360,
    TW = 36,
    TH = 30;
  const centre = p => [(p.x + 0.5) * TW, (p.y + 0.5) * TH];
  const colours = { zero: '#57dfff', one: '#ff746d' };
  const gold = '#ffdb88',
    green = '#7bffb5',
    ink = '#060b21';
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const screen = canvas.getContext('2d'),
    terrain = base.getContext('2d');
  let ctx = screen,
    key = '',
    camera = { x: W / 2, y: H / 2, s: 1 };
  let steps = {},
    particles = [],
    wave = -10000;
  const { sin, cos, PI, round, floor } = Math,
    TAU = PI * 2;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, l, h) => Math.max(l, Math.min(n, h));

  function box(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(round(x), round(y), w, h);
  }
  function oval(x, y, rx, ry, c, stroke, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (c) {
      ctx.fillStyle = c;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function line(points, c, width = 1, fill) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (c) {
      ctx.strokeStyle = c;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function glow(x, y, r, c) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, c.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function diamond(x, y, r, c, w, fill) {
    line([x, y - r, x + r, y, x, y + r, x - r, y, x, y - r], c, w, fill);
  }
  function star(x, y, r, c) {
    const a = r * 0.27;
    line(
      [x, y - r, x + a, y - a, x + r, y, x + a, y + a, x, y + r, x - a, y + a, x - r, y, x - a, y - a],
      null,
      0,
      c
    );
  }
  function rng(n) {
    return () => {
      n = (Math.imul(1664525, n) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function slab(x, y, w, h, c) {
    box(x + 2, y, w - 4, h, c);
    box(x, y + 2, w, h - 4, c);
  }
  // Draw only the exposed stone faces, with small ripples at the waterline.
  function shore(world, p) {
    const x = p.x * TW,
      y = p.y * TH,
      r = rng(521 * x + 23 * y);
    const open = (dx, dy) => !walkable(world, p.x + dx, p.y + dy);
    if (open(0, 1)) {
      box(x, y + TH - 2, TW, 12, '#051228');
      for (let i = 0; i < TW; i += 4) {
        const h = 5 + floor(r() * 5);
        box(x + i, y + TH, 4, h, r() > 0.45 ? '#1e2c47' : '#101d36');
        box(x + i, y + TH, 2, h - 2, r() > 0.45 ? '#344566' : '#1c3551');
        box(x + i, y + TH + h, 3, 1, '#0e6475');
      }
      for (let i = 0; i < 9; i++)
        box(x - 4 + r() * TW, y + TH + 9 + r() * 7, 2 + floor(r() * 7), 1, '#62f2ff4a');
    }
    if (open(-1, 0)) box(x - 1, y + 1, 2, TH + 5, '#207086');
    if (open(1, 0)) box(x + TW - 1, y + 1, 2, TH + 5, '#174965');
    if (open(0, -1)) box(x + 1, y - 2, TW - 2, 2, '#439691');
  }
  function stone(world, p) {
    const x = p.x * TW,
      y = p.y * TH,
      r = rng(1241 * x + 137 * y + 33618);
    const colours = ['#45647b', '#41657a', '#4d697f', '#4b7083', '#436477', '#517187'];
    box(x, y, TW, TH, '#13283a');
    slab(x, y, TW - 1, TH - 1, '#233c54');
    slab(x, y, TW - 1, TH - 4, '#7596a0');
    slab(x + 1, y + 2, TW - 3, TH - 6, colours[floor(r() * colours.length)]);
    for (let i = 0; i < 26; i++) {
      box(
        x + 2 + r() * (TW - 9),
        y + 3 + r() * (TH - 10),
        1 + floor(5 * r()),
        1 + floor(r() * 2),
        r() > 0.5 ? '#b3d2c323' : '#132d482b'
      );
    }
    box(x + 3, y, 6 + floor(r() * 10), 1, '#bfdac9ad');
    if (r() > 0.45) {
      const px = x + 6 + floor(r() * 20);
      box(px, y + 1, 1, 3, '#29455c');
      box(px - 2, y + 4, 3, 1, '#29455c');
      box(px - 3, y + 5, 1, 2, '#29455c');
    }
    const grass = ['#1b4754', '#1d645a', '#287964', '#429568', '#94ba58', '#ced86d'];
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      if (walkable(world, p.x + dx, p.y + dy)) continue;
      for (let i = 0; i < 32; i++) {
        const a = dx ? x + (dx > 0 ? TW - 3 : 0) + dx * (r() - 0.5) * 5 : x + r() * (TW - 3);
        const b = dy ? y + (dy > 0 ? TH - 3 : 0) + dy * (r() - 0.5) * 5 : y + r() * (TH - 4);
        box(a, b, 3, 3, grass[floor(r() * 3)]);
        box(a, b - 1, 1 + floor(r() * 3), 2, grass[2 + floor(r() * 3)]);
        if (r() > 0.65) box(a + 1, b - 3, 1, 3, grass[4]);
        if (r() > 0.95) box(a + 1, b - 4, 2, 2, r() > 0.5 ? '#ffe481' : '#ffb5cd');
      }
    }
  }
  function bridge(x, y, raised) {
    if (!raised) {
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffdc90c9';
      ctx.strokeRect(x - 16, y - 13, 32, 26);
      ctx.setLineDash([]);
      box(x - 2, y - 2, 4, 4, gold);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const b = y - 15 + 6 * i;
      box(x - 16, b, 32, 6, '#513830');
      box(x - 16, b, 32, 4, '#a76a45');
      box(x - 16, b, 32, 1, '#f3c383');
      box(x - 12, b + 1, 2, 2, '#573426');
      box(x + 10, b + 1, 2, 2, '#573426');
    }
    for (const s of [-1, 1]) {
      box(x + 14 * s - 2, y - 16, 4, 30, '#432733');
      box(x + 14 * s - 2, y - 16, 3, 29, '#cca26f');
      box(x + 14 * s - 2, y - 16, 4, 3, '#ffe9a7');
      box(x + 14 * s - 2, y + 11, 4, 3, '#ffe9a7');
    }
  }

  function sprite(rows, palette, x, y, scale, flip = false) {
    ctx.save();
    ctx.translate(round(x), round(y));
    ctx.scale(flip ? -scale : scale, scale);
    const ox = -floor(rows[0].length / 2),
      oy = -rows.length;
    rows.forEach((s, j) => {
      for (let i = 0; i < s.length; i++) if (palette[s[i]]) box(i + ox, j + oy, 1, 1, palette[s[i]]);
    });
    ctx.restore();
  }
  const cottage = [
    '          dd     ff     ',
    '         dccd    hl     ',
    '        dcttcd   hl     ',
    '       dcttttcd  hl     ',
    '      dcttggttcdddld    ',
    '     dcttggggttctttcd   ',
    '    dcttggddggttctttcd  ',
    '   dcttggdwwdggttctttcd ',
    '  dcttgggdwwdgggttctttcd',
    ' dcccccccccccccccccccccd',
    '   lHHhmmmmmmmmhHHhmmhl ',
    '   lhmhmlmddlmmlhhhmmhl ',
    '   lwwhmlmwwlmmlwwhwmhl ',
    '   lwwhmlmwwlmmlwwhwmhl ',
    '   lhmhmlmwwlmmlhmhmmhl ',
    '  fffffhlmwwlmhhfffffff ',
    ' ffgggggghhhhgggggggfgf ',
    '  dmhdffghhhggfhdmhhhd  ',
    '    dddhdmhhmmhddddd    ',
  ];
  // The unlit crofts sit on little wooded islets outside the playable paths.
  function croftPine(x, y, size, chapter) {
    const r = rng(x + y),
      shade = chapter === 1 ? '#51408d' : '#105657';
    const mid = chapter === 1 ? '#9061be' : '#238283';
    box(x - 1, y - size, 3, size, '#191a31');
    for (let i = 0; i < 5; i++) {
      const b = y - size + (i * size) / 6;
      const spread = size * (0.1 + 0.035 * i);
      for (let j = 0; j < size * 0.33; j += 2) {
        const w = round((spread * j) / (size * 0.33) + 1),
          h = y - size + (b - y + size) + j;
        box(x - w, h, 2 * w, 3, shade);
        box(x - w, h, 1 + floor(w * 0.5), 2, mid);
        if (r() > 0.6) box(x + 1, h, Math.max(w - 1, 1), 2, '#0e293d');
      }
    }
  }
  function house(p, lit, chapter) {
    const [x, y] = centre(p);
    const r = rng(x + 19 * y);
    oval(x, y + 5, 32, 6, '#16738683');
    oval(x, y + 3, 28, 5, '#051229');
    for (let i = 0; i < 25; i++) {
      const a = (i / 25) * TAU,
        u = x + cos(a) * 25,
        v = y + sin(a) * 4;
      box(u - 4, v, 8, 6, '#10213b');
      box(u - 4, v, 7, 3, i % 2 ? '#305360' : '#334457');
      box(u - 5, v - 2, 8, 3, i % 2 ? '#25746d' : '#29485c');
      if (i % 3 === 0) box(u - 4, v - 3, 6, 2, '#73904d');
      if (i % 5 === 0) box(u - 1, v - 5, 2, 2, '#ffc076');
      if (i % 2 === 0) box(u - 2, y + 7 + 6 * r(), 3 + floor(8 * r()), 1, '#29799499');
    }
    const side = p.x < 10 ? -1 : 1;
    croftPine(x + side * 20, y - 3, chapter === 1 ? 45 : 33, chapter);
    croftPine(x + side * 27, y - 2, 22, chapter);
    if (chapter === 1) croftPine(x - side * 18, y - 2, 34, chapter);
    sprite(
      cottage,
      {
        d: '#050e23',
        h: '#39405c',
        H: '#6a6077',
        m: '#727788',
        l: '#a5a4a4',
        t: lit ? '#228371' : chapter === 2 ? '#8f454a' : '#414564',
        c: lit ? '#96ed91' : chapter === 2 ? '#d48864' : '#8887a7',
        g: '#1a3043',
        f: '#367c66',
        w: lit ? '#ffe89a' : '#122139',
      },
      x,
      y + 8,
      2
    );
    if (lit) {
      glow(x, y - 5, 24, '#fbba4159');
      glow(x, y - 24, 30, '#49ff9933');
      for (let i = 0; i < 4; i++) box(x - 6 + i * 3, y + 9 + i * 2, 9 - i * 2, 1, '#ffb73e77');
    }
  }

  function paintBase(world) {
    const map = scene(world);
    ctx = terrain;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const p of map.tiles) if (walkable(world, p.x, p.y)) shore(world, p);
    for (const p of map.tiles) {
      const ch = cell(world, p.x, p.y);
      if (ch === 'A' || ch === 'B') bridge(...centre(p), walkable(world, p.x, p.y));
      else stone(world, p);
    }
    for (const p of map.homes) house(p, world.restored, world.chapter);
    ctx = screen;
  }

  const robe = [
    '         ddddd     ',
    '       ddhhhbbdd   ',
    '      dhhbbbbgbbd  ',
    '     dhbbbbbgggbbd ',
    '     dbbbbggggghbd ',
    '    dbbbbggdddddgd ',
    '    dbbbggdkkkkkdd ',
    '    dbbggdkwwkkwkd ',
    '    dggggdkwwkkwkd ',
    '     dggggdkkkkkd  ',
    '    dhhbbbbhhhhhd  ',
    '   dbbbggbhhbbbdd  ',
    '  dbbbgggbrghggld  ',
    '  dbgggggbgggggld  ',
    ' dbgggghbgrrtrrld  ',
    'dbbbhhbbdggggggd   ',
    'dthhgggdjlldjllj   ',
    ' dddddddjjddjjjd   ',
  ];
  const palettes = {
    zero: { h: '#83edff', b: '#16aeff', g: '#1655ac', w: '#baffff' },
    one: { h: '#ffb38b', b: '#ff4549', g: '#991840', w: '#ffdda5' },
  };
  function traveller(world, id, x, y, t, facing, walk) {
    const s = facing,
      col = colours[id],
      pal = palettes[id];
    const bob = walk ? -Math.abs(sin(walk * PI)) * 3 : sin(t * 2.7 + (s > 0 ? 0 : 1)) * 0.9;
    oval(x, y + 3, 14, 4, '#02091cb0');
    glow(x, y - 14, 32, col + '38');
    // Two short fluttering tails behind the hood.
    for (let i = 0; i < 16; i++) {
      const b = y - 11 + sin(t * 3.6 - i * 0.32) * 2 - i * 0.23 + bob;
      box(x - (7 + i) * s, b, 2, 3, pal.b);
      box(x - (7 + i) * s, b, 2, 1, pal.h);
      if (i < 11) box(x - (7 + i) * s, b + 4 + 0.25 * i, 1, 1, pal.b);
    }
    sprite(
      robe,
      { ...pal, d: '#040d25', k: '#060b20', l: '#d0a474', t: '#ffdc80', r: '#603141', j: '#432938' },
      x,
      y + 4 + bob,
      2,
      s < 0
    );
    if (walk > 0.2 && walk < 0.9) box(x + 3 * s, y + 2 + bob, 5, 4, '#130e28');
    glow(x + 6 * s, y - 15 + bob, 9, col + '66');
    if (!world.restored) {
      const py = y - 41 + sin(t * 2.9) * 1.3 + bob;
      if (ready(world, id)) {
        glow(x, py, 14, '#5bf89a9c');
        line([x - 5, py, x - 1, py + 4, x + 6, py - 4], green, 2);
      } else {
        if (id === 'zero') oval(x, py, 4.4, 4.4, ink, col, 2);
        else diamond(x, py, 5, col, 2, ink);
      }
    }
  }
  function glyph(id, x, y, lit, t, isSwitch) {
    const c = lit ? green : colours[id];
    const r = sin(t * 3) * 1.1;
    glow(x, y, 27, c + 'a5');
    oval(x, y + 1, 16, 13, '#0a1531', '#192135', 2);
    oval(x, y - 1, 15, 12, '#102038', c, 1.5);
    oval(x, y - 1, 13, 10, c + '44');
    if (isSwitch) {
      oval(x, y - 1, 4, 4, null, lit ? green : gold, 2);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        line(
          [x + 6 * cos(a), y - 1 + 6 * sin(a), x + 9 * cos(a), y - 1 + 9 * sin(a)],
          lit ? green : gold,
          1.6
        );
      }
    } else {
      if (id === 'zero') oval(x, y - 1, 7, 7, null, c, 3);
      else diamond(x, y - 1, 8, c, 2.7);
      if (!lit) {
        const g = ctx.createLinearGradient(0, y - 27, 0, y);
        g.addColorStop(0, c + '00');
        g.addColorStop(1, c + '54');
        box(x - 11, y - 27, 22, 25, g);
        oval(x, y - 1, 16 + r, 13 + r, null, c + '9a');
      }
    }
  }

  function thread(a, b, c, t, lit) {
    const [x, y] = a,
      [u, v] = b;
    line([x, y, u, v], ink + 'bd', lit ? 2.5 : 1.75);
    if (!lit) ctx.setLineDash([2, 4]);
    line([x, y, u, v], lit ? c : c + '8c', 1.25);
    ctx.setLineDash([]);
    if (lit)
      for (let i = 0; i < 4; i++) {
        const s = (t * 0.35 + i / 4) % 1;
        const px = x + (u - x) * s,
          py = y + (v - y) * s;
        glow(px, py, 9, c + '92');
        star(px, py, 3, '#ffffe0');
      }
  }
  function node(world, t) {
    const lit = world.restored,
      c = lit ? green : gold;
    const link = PLAYERS.some(id => ready(world, id));
    glow(360, 125, 117, lit ? '#42ffad6e' : ['#1849908e', '#8d42dc9e', '#20978e87'][world.chapter]);
    for (const r of [89, 98]) oval(360, 122, r, r, null, c + '66', 0.7);
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16,
        x = 360 + 98 * cos(a),
        y = 122 + 98 * sin(a);
      if (i % 4 === 0) diamond(x, y, 4, c, 1, ink);
      else star(x, y, 2.4, c);
    }
    const map = scene(world);
    if (lit) for (const p of map.homes) thread([360, 107], centre(p), green, t, true);
    if (tree.naturalWidth) {
      // The tree is an independent sprite, not a blocking grid tile.
      ctx.drawImage(tree, 231, 28, 258, 172);
    } else {
      oval(360, 110, 56, 56, ink, c);
      diamond(360, 109, 33, c, 2, ink);
    }
    for (const id of PLAYERS) {
      const on = lit || ready(world, id);
      const start = centre(map.terminals[id]);
      thread(start, [358, 109], lit ? green : colours[id], t, on);
    }
    const power = lit ? green : link ? colours[ready(world, 'zero') ? 'zero' : 'one'] : gold;
    glow(358, 109, lit ? 61 : 27, power + 'ab');
    diamond(358, 109, 10 + sin(2 * t), power, 1.3, ink);
    star(358, 109, 7, power);
    if (lit) {
      glow(360, 73, 65, '#54ff9e7a');
      for (let i = 0; i < 28; i++) {
        const a = i * 13.38,
          x = 360 + cos(a) * (20 + i * 3),
          y = 63 + sin(a) * (7 + i * 0.65);
        glow(x, y, 7, '#59ffb9b0');
        star(x, y, 1.6 + sin(t * 3 + i), green);
      }
    }
  }
  function frame(world, view, now) {
    const t = reduced.matches ? 0 : now / 1000;
    const k = [world.chapter, world.raised.one, world.raised.zero, world.restored].join('.');
    if (key !== k) {
      paintBase(world);
      key = k;
    }
    const map = scene(world);
    const [x1, y1] = centre(world.zero),
      [x2, y2] = centre(world.one);
    // Always frame both travellers, including the space above their hoods.
    if (view === 'traverse') {
      const s = Math.min(1.85, W / (Math.abs(x1 - x2) + 151), H / (Math.abs(y1 - y2) + 160));
      camera = {
        x: clamp((x1 + x2) / 2, W / 2 / s, W - W / 2 / s),
        y: clamp((y1 + y2) / 2 - 18, H / 2 / s, H - H / 2 / s),
        s,
      };
    } else camera = { x: 360, y: 180, s: view === 'orbit' ? 0.84 : 1.04 };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.translate(W / 2, H / 2);
    ctx.scale(camera.s, camera.s);
    ctx.translate(-camera.x, -camera.y);
    if (view === 'orbit') {
      oval(360, 181, 386, 194, null, '#e1ba7373', 0.8);
      oval(360, 181, 373, 188, null, '#e1ba733b', 0.7);
      for (let i = 0; i < 44; i++)
        diamond(
          360 + 386 * cos((i * TAU) / 44),
          181 + 194 * sin((i * TAU) / 44),
          i % 11 ? 1.8 : 5,
          gold,
          0.7
        );
    }
    for (let i = 0; i < 80; i++) {
      const x = ((i * 313.27) % 694) + 12,
        y = 12 + ((i * 79.74) % 337);
      box(x + sin(i + t) * 3, y, 4 + floor(3 * cos(i + t)), 1, '#3774bd40');
    }
    node(world, t);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    for (const id of PLAYERS) {
      glyph(id, ...centre(map.terminals[id]), world.restored || ready(world, id), t, false);
      if (map.switches[id]) glyph(id, ...centre(map.switches[id]), world.raised[other(id)], t, true);
    }
    map.sparks.forEach((p, i) => {
      if (world.collected.includes(i)) return;
      const [x, y] = centre(p),
        b = y - 6 + 2 * sin(3 * t + i);
      oval(x, y + 3, 7, 2, '#0c182987');
      glow(x, b, 21, '#ffd262df');
      star(x, b, 12, '#fcab26');
      star(x, b, 8, '#ffffcc');
    });
    for (const id of PLAYERS) {
      const st = steps[id],
        [x, y] = centre(world[id]);
      const a = st && !reduced.matches ? clamp((now - st.time) / 119, 0, 1) : 1;
      const s = (1 - a) ** 2;
      traveller(
        world,
        id,
        x - (st?.dx || 0) * TW * s,
        y - (st?.dy || 0) * TH * s,
        t,
        st?.facing || (id === 'zero' ? 1 : -1),
        a
      );
    }
    for (let i = 0; i < 55; i++) {
      const x = 25 + ((i * 178.31) % 670) + 6 * sin(i + t / 2),
        y = 18 + ((i * 95.87) % 317) + 9 * cos(t * 0.7 + i);
      const a = sin(i * 12.23 + t);
      if (a > 0) {
        ctx.globalAlpha = a * 0.74;
        glow(x, y, 4, '#ffb62099');
        box(x, y, 1.3, 1.3, gold);
      }
    }
    ctx.globalAlpha = 1;
    if (!reduced.matches) {
      particles = particles.filter(p => now - p.at < 730);
      for (const p of particles) {
        const a = (now - p.at) / 730;
        ctx.globalAlpha = clamp(1 - a, 0, 1);
        star(p.x + p.dx * a, p.y + p.dy * a + 14 * a * a, 2.8 - a * 2, p.col);
      }
      const age = (now - wave) / 1250;
      if (age >= 0 && age < 1)
        oval(358, 109, age * 372, age * 281, null, 'rgba(127,255,190,' + (1 - age) + ')', 2);
      ctx.globalAlpha = 1;
    }
  }
  function burst(p, col, now) {
    const [x, y] = centre(p);
    for (let i = 0; i < 14; i++) {
      particles.push({
        x,
        y,
        dx: cos(i * 2.39) * (10 + i * 2),
        dy: sin(i * 2.39) * (12 + i) - 23,
        col,
        at: now,
      });
    }
  }
  function action(world, cmd, result, now) {
    const { player, dx, dy } = cmd;
    const facing = dx || steps[player]?.facing || (player === 'zero' ? 1 : -1);
    steps[player] = { dx, dy, time: now, facing };
    if (result === 'step' || reduced.matches) return;
    const place = world[player];
    burst(place, result === 'spark' ? gold : colours[player], now);
    if (result === 'bridge') burst(scene(world).bridges[other(player)], gold, now);
    if (result === 'restored') {
      wave = now;
      scene(world).homes.forEach(p => burst(p, green, now));
    }
  }
  function tileAt(e) {
    const r = canvas.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width - 0.5) * W) / camera.s + camera.x;
    const y = (((e.clientY - r.top) / r.height - 0.5) * H) / camera.s + camera.y;
    return { x: floor(x / TW), y: floor(y / TH) };
  }
  function clear() {
    steps = {};
    particles = [];
    wave = -10000;
  }
  return { frame, action, tileAt, clear };
}

// Points of light above the water and in the title sky, with no layout animation.
function drawEmbers(canvas, time) {
  const scale = Math.min(1.5, devicePixelRatio || 1);
  const W = innerWidth,
    H = innerHeight;
  if (canvas.width !== Math.round(W * scale) || canvas.height !== Math.round(H * scale)) {
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
  }
  const c = canvas.getContext('2d'),
    t = time * 0.001;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, W, H);
  for (let i = 0; i < 100; i++) {
    const sky = i < 52,
      x = ((i * 0.618033) % 1) * W;
    const y = sky ? ((i * 0.773) % 1) * H * 0.32 : H * (1 - ((i * 0.427 + t * 0.026) % 1) * 0.52);
    const a = 0.52 + 0.47 * Math.sin(i * 28 + t * (sky ? 0.95 : 1.9));
    const s = sky ? 1 : 1.7;
    c.globalAlpha = a;
    c.fillStyle = c.shadowColor = sky ? '#cdedff' : '#ffce68';
    c.shadowBlur = sky ? 3 : 6;
    const left = x + (sky ? 0 : Math.sin(i + t) * 8);
    c.fillRect(left, y, s, s);
    if (i % 7 === 1 && a > 0.72) {
      c.fillRect(left - 2, y, 5, 1);
      c.fillRect(left, y - 2, 1, 5);
    }
  }
  c.globalAlpha = 1;
  c.shadowBlur = 0;
}
