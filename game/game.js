'use strict';
// Model: same coordinates and objective as the MonoGame prototype.
const COLS = 20, ROWS = 12, TILE = 48, W = COLS * TILE, H = ROWS * TILE;
const TERMINALS = { zero: { x: 6, y: 5 }, one: { x: 13, y: 5 } };
const COLORS = { zero: '#8dc6ff', one: '#ff9a97' };
function createWorld() {
  return { zero: { x: 4, y: 9 }, one: { x: 15, y: 9 }, restored: false };
}
function onTerminal(world, id) {
  return world[id].x === TERMINALS[id].x && world[id].y === TERMINALS[id].y;
}
function applyCommand(world, { player, dx, dy }) {
  if (!Object.hasOwn(TERMINALS, player) || !Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) !== 1) return;
  const p = world[player];
  p.x = Math.max(0, Math.min(COLS - 1, p.x + dx));
  p.y = Math.max(0, Math.min(ROWS - 1, p.y + dy));
  if (onTerminal(world, 'zero') && onTerminal(world, 'one')) world.restored = true;
}
// Presentation: each view reads the same model. No view changes game state.
function startGame() {
  const canvas = document.querySelector('#world');
  const ctx = canvas.getContext('2d');
  if (!ctx) { document.querySelector('#message').textContent = 'Canvas is unavailable in this browser.'; return; }
  let world = createWorld(), view = 'pan';
  const $ = (id) => document.getElementById(id);
  const views = [...document.querySelectorAll('[data-view]')];
  const center = (p) => [p.x * TILE + TILE / 2, p.y * TILE + TILE / 2];
  function rect(x,y,w,h,fill,stroke) { ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);} }
  function circle(x,y,r,fill,stroke) { ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();} }
  function text(value,x,y,color='#eef4ff',size=16,align='center') {ctx.fillStyle=color;ctx.font=`600 ${size}px system-ui`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);}
  function line(x1,y1,x2,y2,color,dash=[]) {ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);}
  function drawRegion() {
    for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) {
      const path=y===5||x===9||x===10;
      rect(x*TILE,y*TILE,TILE,TILE,path?'#837c65':(x+y)%2?'#385b4d':'#3e6352');
      ctx.strokeStyle='#091c2440';ctx.lineWidth=1;ctx.strokeRect(x*TILE+.5,y*TILE+.5,TILE-1,TILE-1);
    }
    const [nx,ny]=[W/2,5*TILE+TILE/2];
    if(world.restored) circle(nx,ny,205,'#b1e6a51a','#a8edc288');
    for(const [x,y] of [[7,2],[12,2],[7,8],[12,8]]) {
      rect(x*TILE+7,y*TILE+7,34,34,world.restored?'#b0d1a1':'#536b65','#203c38');
      rect(x*TILE+18,y*TILE+18,12,16,world.restored?'#f4e1a2':'#243b3d');
      if(world.restored) line(nx,ny,x*TILE+24,y*TILE+24,'#c7e9ae88',[5,5]);
    }
    for(const id of ['zero','one']) {
      const [x,y]=center(TERMINALS[id]);
      line(x,y,nx,ny,world.restored?'#a8edc2':'#b8b1a1',[5,6]);
      rect(x-20,y-20,40,40,'#182a36',COLORS[id]);
      circle(x,y,9,onTerminal(world,id)?'#e5ffbd':COLORS[id]);
    }
    rect(nx-36,ny-29,72,58,'#172a36',world.restored?'#a8edc2':'#9ca8a7');
    circle(nx,ny-8,9,world.restored?'#a8edc2':'#727f86');
    text('NODE',nx,ny+13,'#eef4ff',12);
    for(const id of ['zero','one']) {
      const [x,y]=center(world[id]);
      circle(x,y,17,id==='zero'?'#21578b':'#9a4045',COLORS[id]);
      text(id==='zero'?'0':'1',x,y,'white',20);
    }
  }
  function drawOrbit() {
    rect(0,0,W,H,'#0a1424');
    for(let i=0;i<70;i++) circle((i*137+31)%W,(i*83+11)%H,1,'#7892ad');
    ctx.save();ctx.translate(W/2,H/2);ctx.rotate(-.27);ctx.beginPath();ctx.ellipse(0,0,375,170,0,0,Math.PI*2);ctx.strokeStyle='#587a9f';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
    const s=.62;ctx.save();ctx.translate((W-W*s)/2,(H-H*s)/2);ctx.scale(s,s);drawRegion();ctx.restore();
    text('ÖRBIT / REGION 001',W/2,34,'#a7b6cd',20);
    text('AWAKENING · '+(world.restored?'CONNECTED':'DORMANT'),W/2,H-35,world.restored?'#a8edc2':'#e4c691',20);
  }
  function drawTraverse() {
    // Shared camera: zoom in only as far as both characters and their margin fit.
    const [zx,zy]=center(world.zero),[ox,oy]=center(world.one);
    const scale=Math.min(1.9,W/(Math.abs(zx-ox)+TILE*3),H/(Math.abs(zy-oy)+TILE*3));
    const s=Math.max(1,scale), vw=W/s, vh=H/s;
    const x=Math.max(0,Math.min(W-vw,(zx+ox)/2-vw/2));
    const y=Math.max(0,Math.min(H-vh,(zy+oy)/2-vh/2));
    ctx.save();ctx.scale(s,s);ctx.translate(-x,-y);drawRegion();ctx.restore();
  }
  function draw() {
    ctx.clearRect(0,0,W,H);
    if(view==='orbit') drawOrbit();else if(view==='traverse') drawTraverse();else drawRegion();
  }
  function refresh() {
    $('zero-status').textContent=onTerminal(world,'zero')?'Terminal active':'Terminal inactive';
    $('one-status').textContent=onTerminal(world,'one')?'Terminal active':'Terminal inactive';
    $('status').textContent=world.restored?'NODE RESTORED':'NODE DORMANT';
    $('status').classList.toggle('restored',world.restored);
    $('message').textContent=world.restored?'Connection restored. Four surrounding habitats now receive the shared benefit. Explore the region or reset to replay.':'Locate the two activation terminals. Both probes must occupy their own terminal at the same time. The connection will remain restored until reset.';
    $('perspective').textContent={orbit:'ÖRBIT / regional overview',pan:'PAN / shared region',traverse:'TRAVERSE / adaptive shared camera'}[view];
    views.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    canvas.setAttribute('aria-label',`Region 001. Zero at column ${world.zero.x+1}, row ${world.zero.y+1}. One at column ${world.one.x+1}, row ${world.one.y+1}. Node ${world.restored?'restored':'dormant'}.`);
    draw();
  }
  function move(player,dx,dy){applyCommand(world,{player,dx,dy});refresh();}
  function setView(next){view=next;refresh();}
  function reset(){world=createWorld();view='pan';refresh();}
  const keys={w:['zero',0,-1],a:['zero',-1,0],s:['zero',0,1],d:['zero',1,0],arrowup:['one',0,-1],arrowleft:['one',-1,0],arrowdown:['one',0,1],arrowright:['one',1,0]};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable=true]'))return;
    const key=e.key.toLowerCase();
    if(Object.hasOwn(keys,key)||['1','2','3','r'].includes(key))e.preventDefault();else return;
    if(e.repeat)return; // one tile per keypress, like MonoGame
    if(Object.hasOwn(keys,key))move(...keys[key]);
    else if(key==='r')reset();else setView({1:'orbit',2:'pan',3:'traverse'}[key]);
  });
  document.querySelectorAll('[data-player]').forEach(b=>b.addEventListener('click',()=>move(b.dataset.player,Number(b.dataset.dx),Number(b.dataset.dy))));
  views.forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $('reset').addEventListener('click',reset);
  refresh();
}
if(typeof module!=='undefined'&&module.exports)module.exports={createWorld,applyCommand,onTerminal,TERMINALS,COLS,ROWS};
if(typeof document!=='undefined')startGame();
