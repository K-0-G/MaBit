'use strict';
const $ = id => document.getElementById(id);
const map = $('universe');
const svg = $('threads');
const form = $('join');
const fields = [...form.querySelectorAll('[data-field]')];
const nodes = [...map.querySelectorAll('[data-node]')];
const mobile = matchMedia('(max-width: 760px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ns = 'http://www.w3.org/2000/svg';
let active = fields[0];
let activeNodes = [];
let frame = 0;

// NFC preserves accents. An ASCII suggestion is deliberately separate.
function preferredName(value) { return value.trim().normalize('NFC'); }
function aliasSuggestion(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '');
}
function relatedNodes(field) {
  if (field.dataset.field === 'context') {
    const choice = $('context').value;
    if (choice === 'Kára') return ['kara'];
    if (choice === 'KÖG') return ['kog'];
  }
  return field.dataset.nodes.split(' ');
}
function activate(field, nodeOverride) {
  active = field;
  activeNodes = nodeOverride ? [nodeOverride] : relatedNodes(field);
  fields.forEach(row => row.classList.toggle('is-active', row === field));
  nodes.forEach(node => node.setAttribute('aria-pressed', String(activeNodes.includes(node.dataset.node))));
  const labels = activeNodes.map(id => nodes.find(n => n.dataset.node === id).querySelector('span:nth-child(2)').textContent);
  $('status').textContent = `Exploring: ${field.querySelector('label').textContent} → ${labels.join(' and ')}.`;
  scheduleDraw();
}
function scheduleDraw() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(drawThreads);
}
function drawThreads() {
  const mapRect = map.getBoundingClientRect();
  const fieldRect = active.getBoundingClientRect();
  const panelRect = $('registration').getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${mapRect.width} ${mapRect.height}`);
  svg.replaceChildren();
  activeNodes.forEach((id, index) => {
    const node = nodes.find(n => n.dataset.node === id);
    const r = node.getBoundingClientRect();
    const left = r.left + r.width / 2 < mapRect.left + mapRect.width / 2;
    const edge = left ? fieldRect.left : fieldRect.right;
    const x = edge - mapRect.left;
    const y = fieldRect.top + fieldRect.height / 2 - mapRect.top;
    const lane = (left ? panelRect.left - 5 - index * 3 : panelRect.right + 5 + index * 3) - mapRect.left;
    let d;
    if (mobile.matches) {
      // Route outside the form, then up into the node bank. Avoid field controls.
      const endX = r.left + r.width / 2 - mapRect.left;
      const endY = r.bottom - mapRect.top;
      const bankBottom = Math.max(...nodes.map(n => n.getBoundingClientRect().bottom));
      const turnY = r.bottom < bankBottom - 10
        ? r.bottom - mapRect.top + 2
        : panelRect.top - mapRect.top - 12 - index * 5;
      d = `M ${x} ${y} H ${lane} V ${turnY} H ${endX} V ${endY}`;
    } else {
      const endX = (left ? r.right : r.left) - mapRect.left;
      const endY = r.top + r.height / 2 - mapRect.top;
      d = `M ${x} ${y} H ${lane} C ${lane} ${endY}, ${endX} ${y}, ${endX} ${endY}`;
    }
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('pathLength', '1');
    path.setAttribute('class', 'thread');
    svg.append(path);
  });
}
// Focus, touch and mouse share the same navigation model.
form.addEventListener('focusin', event => {
  const field = event.target.closest('[data-field]');
  if (field) activate(field);
});
fields.forEach(field => field.addEventListener('click', () => activate(field)));
$('context').addEventListener('change', () => activate(fields.find(f => f.dataset.field === 'context')));
nodes.forEach(node => node.addEventListener('click', () => {
  const field = fields.find(f => f.dataset.field === node.dataset.field);
  field.querySelector('input, select').focus({preventScroll: true});
  activate(field, node.dataset.node);
  field.scrollIntoView({block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
}));
$('suggest-alias').addEventListener('click', () => {
  const suggestion = aliasSuggestion($('display-name').value);
  $('alias').value = suggestion;
  // Programmatic changes do not trigger the form's input listener.
  clearReceipt();
  activate(fields.find(f => f.dataset.field === 'alias'));
  $('status').textContent = suggestion ? 'Alias suggested. You can edit it. Availability is unchecked.' : 'No ASCII suggestion is available. Enter your own alias or leave it blank.';
});
// All data remains in this page. textContent avoids treating names as markup.
form.addEventListener('submit', event => {
  event.preventDefault();
  const entries = [
    ['Goal', $('goal').value], ['Preferred name', preferredName($('display-name').value) || 'Not provided'],
    ['Compatibility alias', $('alias').value || 'Not provided'], ['Starting context', $('context').value],
    ['Authentication preference', $('security').value], ['Visibility preview', $('visibility').value]
  ];
  const list = $('receipt-list');
  list.replaceChildren();
  entries.forEach(([key, value]) => {
    const dt = document.createElement('dt'); const dd = document.createElement('dd');
    dt.textContent = key; dd.textContent = value; list.append(dt, dd);
  });
  $('receipt').hidden = false;
  $('receipt-title').focus();
  $('status').textContent = 'Local preview only. No account created.';
  scheduleDraw();
});
function clearReceipt() {
  $('receipt').hidden = true;
  $('receipt-list').replaceChildren();
  scheduleDraw();
}
form.addEventListener('input', clearReceipt);
form.addEventListener('reset', () => {
  clearReceipt();
  requestAnimationFrame(() => { activate(fields[0]); $('goal').focus(); });
});
$('edit').addEventListener('click', () => { clearReceipt(); $('goal').focus(); });
$('back-nodes').addEventListener('click', () => {
  const node = nodes.find(n => n.dataset.node === activeNodes[0]) || nodes[0];
  node.focus({preventScroll: true});
  node.scrollIntoView({block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
});
window.addEventListener('resize', scheduleDraw);
new ResizeObserver(scheduleDraw).observe(map);
new ResizeObserver(scheduleDraw).observe($('registration'));
$('preview').disabled = false;
activate(fields[0]);

// Open a named section from the orbital tree. Only field IDs are recognised.
function followBranch() {
  const id = location.hash.slice(1);
  const field = fields.find(row => row.dataset.field === id);
  if (!field && id !== 'registration') return;
  document.querySelector('.home').href = './index.html#tree/registry';
  if (field) {
    const control = field.querySelector('input, select');
    control.focus({preventScroll: true});
    activate(field);
    field.scrollIntoView({block: 'center', behavior: 'instant'});
  }
}
window.addEventListener('hashchange', followBranch);
followBranch();
