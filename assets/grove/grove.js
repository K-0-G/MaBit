'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const stage = $('grove');
  const landscape = $('landscape');
  const portraits = $('portraits');
  const chat = $('chat');
  const welcome = $('welcome');
  const message = $('message');
  const close = $('close');
  const labels = $('labels');
  const full = $('full');

  // Each character has one introduction, shared by the painting and the portrait row.
  const cast = {
    grove: {
      name: 'The Grove', role: 'Meeting place', tone: 'gold',
      text: 'I’m the Grove. At dusk my guardians find their way back to this loch. I’ve kept a place for you, too.'
    },
    tree: {
      name: 'The Raven Tree', role: 'Keeper of paths', tone: 'green',
      text: 'I’m the Raven Tree. Each time a raven brings a new path home, I grow a branch.',
      link: 'https://linktr.ee/CiaranRaibeartOg'
    },
    muninn: {
      name: 'Muninn', role: 'Raven of memory', tone: 'red',
      text: 'I’m Muninn. That split in the pine? Lightning, three winters ago. I remember where we left off.'
    },
    huginn: {
      name: 'Huginn', role: 'Raven of thought', tone: 'blue',
      text: 'I’m Huginn. I went looking for the source of the river. Found two rivers. Twice as many questions. Coming?'
    },
    rafiki: {
      name: 'Rafiki', role: 'Keeper of the canopy', tone: 'red',
      text: 'I’m Rafiki. Bring me an idea. We’ll draw it in the sand together and see what’s worth carving into wood.'
    },
    wukong: {
      name: 'WuKong', role: 'Bridge builder', tone: 'blue',
      text: 'I’m WuKong. I tried to leap across the loch. Got very wet. Now I build bridges so we can all get across.'
    },
    freki: {
      name: 'Freki', role: 'Guardian of the trail', tone: 'red',
      text: 'I’m Freki. See those tracks going into the mist? None come back. I check the trail before the pack moves on.'
    },
    geri: {
      name: 'Geri', role: 'Pathfinder', tone: 'blue',
      text: 'I’m Geri. I run ahead to find the trail, then double back for whoever’s walking last. We’ll go at your pace.'
    }
  };
  const order = ['muninn', 'rafiki', 'freki', 'grove', 'geri', 'wukong', 'huginn'];
  const buttons = [];
  let current = null;
  let opener = null;

  function icon(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }

  function portrait(id) {
    if (id === 'grove' || id === 'tree') return icon('pine');
    const pic = new Image();
    pic.alt = '';
    pic.src = './assets/grove/' + id + '.webp';
    pic.draggable = false;
    return pic;
  }

  function makeButton(id, kind) {
    const {name, tone} = cast[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = kind;
    button.dataset.id = id;
    button.dataset.tone = tone;
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-controls', 'chat');
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => show(id, button));
    buttons.push(button);
    return button;
  }

  function setCurrent(id) {
    current = id;
    for (const button of buttons) {
      button.setAttribute('aria-expanded', String(button.dataset.id === id));
    }
  }

  function show(id, button) {
    opener = button;
    const speaker = cast[id];
    setCurrent(id);
    chat.dataset.tone = speaker.tone;
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.append(portrait(id));
    const words = document.createElement('div');
    words.className = 'words';
    const name = document.createElement('h2');
    name.id = 'speaker';
    name.textContent = speaker.name;
    const role = document.createElement('span');
    role.textContent = speaker.role;
    name.append(role);
    const text = document.createElement('p');
    text.id = 'intro';
    text.textContent = speaker.text;
    words.append(name, text);
    if (speaker.link) {
      const link = document.createElement('a');
      link.href = speaker.link;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append('Explore my branches ', icon('out'));
      link.setAttribute('aria-label', 'Explore my branches on Linktree (opens in a new tab)');
      text.append(' ', link);
    }
    // Keep the painting available so another speaker can take over in one tap.
    welcome.hidden = true;
    chat.hidden = false;
    message.replaceChildren(avatar, words);
    if (button.matches(':focus-visible')) chat.focus({preventScroll: true});
    if (chat.getBoundingClientRect().bottom > innerHeight || chat.getBoundingClientRect().top < 0) {
      chat.scrollIntoView({block: 'nearest'});
    }
  }

  function dismiss() {
    if (!current) return;
    setCurrent(null);
    chat.hidden = true;
    welcome.hidden = false;
    opener.focus({preventScroll: true});
  }
  close.addEventListener('click', dismiss);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
  });

  for (const id of Object.keys(cast)) {
    const button = makeButton(id, 'spot');
    if (id !== 'grove') {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.append(icon('speech'), cast[id].name);
      button.append(tag);
    }
    landscape.append(button);
  }

  for (const id of order) {
    const button = makeButton(id, 'portrait');
    const name = document.createElement('span');
    name.textContent = cast[id].name;
    button.append(portrait(id), name);
    portraits.append(button);
  }

  labels.hidden = false;
  labels.addEventListener('click', () => {
    const hide = stage.classList.toggle('no-labels');
    labels.setAttribute('aria-pressed', String(!hide));
    labels.title = hide ? 'Show names' : 'Hide names';
  });
  if (document.fullscreenEnabled) {
    full.hidden = false;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        // Some embedded browsers advertise full screen but block the request.
        full.hidden = true;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      full.setAttribute('aria-pressed', String(!!document.fullscreenElement));
      full.title = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }
})();
