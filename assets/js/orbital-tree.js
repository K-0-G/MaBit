'use strict';

// A projection of the homepage graph. Only primary edges determine ancestry.
// Örbit rotates around Má Bit, Pan inspects neighbours, Traverse follows a link.
window.createOrbitalTree = function createOrbitalTree({map, container, svg, nodes, edges, select}) {
  const root = 'mabit';
  const parent = new Map(edges.filter(([, , supporting]) => !supporting).map(([a, b]) => [b, a]));
  const children = id => [...parent.keys()].filter(child => parent.get(child) === id);
  const branches = children(root);
  const step = 2 * Math.PI / branches.length;
  const wrap = i => (i % branches.length + branches.length) % branches.length;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tiltButton = document.getElementById('tree-tilt');
  const fields = [
    ['goal', 'Goal'], ['display-name', 'Name'], ['alias', 'Alias'],
    ['context', 'Starting point'], ['security', 'Security'], ['visibility', 'Visibility']
  ];
  const ns = 'http://www.w3.org/2000/svg';
  let view, frame, drag;
  let turns = 0, angle = 0, tilt = 0, overhead = false;
  let buttons = new Map();
  let width, height;

  function path(id) {
    if (nodes[id].service) return 'KÖG · Proposed / ' + nodes[id].name;
    const route = [];
    for (let cursor = id; cursor; cursor = parent.get(cursor)) route.unshift(nodes[cursor].name);
    return '/ ' + route.join(' / ');
  }

  function hint(mode, id, services) {
    if (services) return 'These six KÖG services are proposals. Select one to read about its role.';
    if (mode === 'pan' && id === 'registry') return 'Choose a field to open it in the local Registry demo. Use fictional details. No account is created.';
    if (mode === 'pan') return 'Select a neighbour to follow the connection. Return to Örbit for the whole tree.';
    return 'Turn the tree with the arrows or a horizontal swipe. Select a branch, then Pan to inspect it or Traverse to open a page.';
  }

  function shape(tag, attributes) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    svg.append(node);
  }

  function thread(a, b, {lit = false, dashed = false, tint = '#89aacd', opacity = 1} = {}) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const bend = dashed ? Math.min(36, Math.abs(dx) * 0.13) : 0;
    const d = 'M ' + a.x + ' ' + a.y +
      ' C ' + (a.x + dx * 0.48) + ' ' + (a.y + dy * 0.05 - bend) +
      ', ' + (b.x - dx * 0.12) + ' ' + (b.y - dy * 0.38 - bend) +
      ', ' + b.x + ' ' + b.y;
    const stroke = dashed ? '#efd2a0' : lit ? '#82f4cc' : tint;
    if (lit && !dashed) shape('path', {d, stroke, opacity: 0.14 * opacity, 'stroke-width': 8});
    shape('path', {d, stroke, opacity: opacity * (lit ? 1 : dashed ? 0.7 : 0.57),
      'stroke-width': lit ? 2.4 : 1.5, 'stroke-dasharray': dashed ? '5 6' : 'none'});
  }

  function place(id, x, y, scale = 1, yaw = 0, opacity = 1) {
    const b = buttons.get(id);
    b.hidden = opacity <= 0.015;
    b.style.opacity = opacity;
    b.style.left = x + 'px';
    b.style.top = y + 'px';
    b.style.setProperty('--depth', scale);
    b.style.setProperty('--yaw', yaw + 'deg');
    return {x, y};
  }

  function drawOverview() {
    // Keep the far branch below the root label and leave room for the front leaves.
    const cy = height * (0.47 - 0.065 * tilt);
    // With six branches, the outer two sit at the full radius. Reserve half a node on both edges.
    const rx = Math.min(width * 0.375, 470) * (1 - 0.1 * tilt);
    const ry = height * (0.155 + 0.117 * tilt);
    const top = place(root, width / 2, height * (0.11 + 0.295 * tilt));
    const points = new Map([[root, top]]);
    const branch = parent.get(view.selected) === root ? view.selected : parent.get(view.selected);
    for (const factor of [1, 1.06]) {
      shape('ellipse', {cx: width / 2, cy, rx: rx * factor, ry: ry * factor, stroke: '#88bfe3',
        'stroke-width': 1, 'stroke-opacity': factor === 1 ? 0.28 : 0.19, 'stroke-dasharray': factor === 1 ? 'none' : '1 6'});
    }
    branches.forEach((id, i) => {
      const a = (i - 0.5 - angle) * step;
      const z = Math.cos(a);
      const x = width / 2 + rx * Math.sin(a);
      const y = cy + ry * z;
      const pos = place(id, x, y, 0.93 + z * 0.16 * (1 - tilt), -Math.sin(a) * 19, 0.91 + z * 0.09);
      points.set(id, pos);
      thread(top, pos, {lit: branch === id, tint: nodes[id].tint});
      // Unfold the next level only on the near half of the orbit.
      const leaves = children(id);
      const visible = Math.max(0, Math.min(1, (z - 0.14) * 2.5));
      const group = Math.min(Math.max(x, width * 0.25), width * 0.75);
      leaves.forEach((child, j) => {
        const spread = (j - (leaves.length - 1) / 2) * Math.min(width * 0.25, 238);
        const end = place(child, group + spread, height * 0.808, 1, -spread / 8, visible);
        if (!visible) return;
        points.set(child, end);
        thread(pos, end, {lit: child === view.selected, tint: nodes[child].tint, opacity: visible});
      });
    });
    for (const [a, b, supporting] of edges) {
      if (supporting && [a,b].includes(view.selected) && points.has(a) && points.has(b)) {
        thread(points.get(a), points.get(b), {dashed: true});
      }
    }
  }

  // Arrange six Registry field links or proposed services under their respective hub.
  function drawFan(hub, ids, services) {
    const wide = width > 865;
    const columns = wide ? 6 : 3;
    ids.forEach((id, i) => {
      const x = width * ((i % columns + 0.5) / columns);
      const y = height * (wide ? 0.704 : (services ? 0.445 : 0.555) + Math.floor(i / columns) * 0.242);
      const end = place(id, x, y);
      thread(hub, end, {dashed: services, lit: id === view.selected, tint: '#efd2a0'});
    });
  }

  function drawFocus() {
    if (view.serviceView) {
      const left = place('registry', width * 0.24, height * 0.16);
      const right = place('kog', width * 0.72, height * 0.16);
      thread(left, right, {dashed: true});
      drawFan(right, view.ids.filter(id => nodes[id].service), true);
    } else if (view.selected === 'registry') {
      const centre = place('registry', width / 2, height * 0.304);
      thread(place('kara', width * 0.202, height * 0.143), centre, {lit: true});
      thread(place('kog', width * 0.798, height * 0.143), centre, {dashed: true});
      drawFan(centre, fields.map(([field]) => field), false);
    } else {
      const ids = view.ids.filter(id => id !== view.selected);
      const centre = place(view.selected, width / 2, height * 0.44);
      ids.forEach((id, i) => {
        const a = Math.PI * 2 * i / ids.length + Math.PI / ids.length;
        const pos = place(id, width * (0.5 + 0.32 * Math.sin(a)), height * (0.445 - 0.297 * Math.cos(a)));
        const primary = parent.get(id) === view.selected || parent.get(view.selected) === id;
        thread(centre, pos, {dashed: !primary, lit: parent.get(view.selected) === id});
      });
    }
  }

  function paint() {
    svg.replaceChildren();
    if (view.mode === 'orbit') drawOverview();
    else drawFocus();
  }

  function measure() {
    width = map.clientWidth;
    height = map.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  }

  function settle() {
    cancelAnimationFrame(frame);
    const from = angle, startTilt = tilt, target = Number(overhead);
    tiltButton.textContent = overhead ? 'View from side' : 'View from above';
    tiltButton.setAttribute('aria-pressed', String(overhead));
    if (reduced.matches || view.mode !== 'orbit' || (from === turns && startTilt === target)) {
      angle = turns;
      tilt = target;
      paint();
      return;
    }
    const start = performance.now();
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 470));
      const eased = t * t * (3 - 2 * t);
      angle = from + (turns - from) * eased;
      tilt = startTilt + (target - startTilt) * eased;
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    paint();
    frame = requestAnimationFrame(tick);
  }

  function turn(direction) {
    turns += direction;
    select(branches[wrap(turns + (direction > 0 ? 1 : 0))]);
  }

  function fieldLink([id, label], index) {
    const link = document.createElement('a');
    link.className = 'node field-link';
    link.dataset.id = id;
    link.dataset.figure = 'page';
    link.href = nodes.registry.href + '#' + id;
    link.setAttribute('aria-label', 'Traverse to Registry field ' + (index + 1) + ', ' + label);
    const page = document.createElement('span');
    page.className = 'sphere';
    page.setAttribute('aria-hidden','true');
    page.textContent = '0' + (index + 1);
    const title = document.createElement('span');
    title.className = 'name';
    title.textContent = label;
    link.append(page, title);
    container.append(link);
    buttons.set(id, link);
  }

  function render(state) {
    view = state;
    buttons = new Map([...container.children].map(b => [b.dataset.id, b]));
    for (const [id, b] of buttons) {
      const folder = children(id).length || id === 'registry';
      b.dataset.figure = id === root ? 'root' : folder ? 'folder' : 'page';
      if (id === root) b.querySelector('.sphere').textContent = '/';
    }
    if (view.mode === 'orbit') {
      const branch = parent.get(view.selected) === root ? view.selected : parent.get(view.selected);
      // A selection from another model can be on the far side. Turn it into view.
      if (branch) {
        const slot = wrap(branches.indexOf(branch) - turns);
        if (slot > 1) turns += slot === branches.length - 1 ? -1 : slot - 1;
      }
    } else if (!view.serviceView && view.selected === 'registry') {
      fields.forEach(fieldLink);
    }
    measure();
    settle();
  }

  function stop() {
    cancelAnimationFrame(frame);
    drag = null;
    view = null;
    buttons.clear();
  }

  document.getElementById('tree-left').onclick = () => turn(-1);
  document.getElementById('tree-right').onclick = () => turn(1);
  tiltButton.onclick = () => { overhead = !overhead; settle(); };

  // Keep vertical page scrolling, pinch zoom and ordinary node activation native.
  map.addEventListener('pointerdown', event => {
    if (view?.mode !== 'orbit' || !event.isPrimary || event.button !== 0 || event.target.closest('.node')) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, active: false};
    map.setPointerCapture(event.pointerId);
  });
  map.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
    if (!drag.active && (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy))) return;
    drag.active = true;
    if (reduced.matches) return;
    cancelAnimationFrame(frame);
    angle = turns + Math.max(-1, Math.min(1, dx / (width * 0.47)));
    paint();
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    const rotate = event.type === 'pointerup' && drag.active && Math.abs(dx) > 37;
    drag = null;
    if (rotate) turn(Math.sign(dx));
    else settle();
  }
  map.addEventListener('pointerup', release);
  map.addEventListener('pointercancel', release);
  map.addEventListener('lostpointercapture', release);

  return {
    render, stop, hint, path,
    resize() { if (view) { measure(); paint(); } },
    reset() { turns = angle = tilt = 0; overhead = false; }
  };
};
