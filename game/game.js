"use strict";
// NEON LABYRINTH — procedural maze runner. Canvas, no dependencies.
const cv = document.getElementById("game"), ctx = cv.getContext("2d");
const $ = id => document.getElementById(id);
const W = 720;
let level, score, lives, best = +(localStorage.getItem("neonlab-best") || 0);
let cols, rows, cell, walls, gems, exit, player, ghosts, path, keys = {}, running = false, paused = false;
let timeLeft, elapsed, stamina, lastTs, trail = [], particles = [], shake = 0;

function rng(seed){ let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

function genMaze(lv){
  cols = 13 + lv * 2; rows = cols; cell = W / cols;
  const rand = rng(1234 + lv * 777);
  walls = Array.from({length: rows}, () => Array.from({length: cols}, () => ({n:1,e:1,s:1,w:1,v:0})));
  const stack = [[0,0]]; walls[0][0].v = 1;
  while (stack.length){
    const [x,y] = stack[stack.length-1], opts = [];
    [[x,y-1,"n","s"],[x+1,y,"e","w"],[x,y+1,"s","n"],[x-1,y,"w","e"]].forEach(([nx,ny,d,o])=>{
      if (nx>=0 && ny>=0 && nx<cols && ny<rows && !walls[ny][nx].v) opts.push([nx,ny,d,o]);
    });
    if (!opts.length){ stack.pop(); continue; }
    const [nx,ny,d,o] = opts[(rand()*opts.length)|0];
    walls[y][x][d] = 0; walls[ny][nx][o] = 0; walls[ny][nx].v = 1; stack.push([nx,ny]);
  }
  // braid: knock out extra walls so there are loops to escape through
  for (let i=0;i<cols*lv;i++){
    const x=1+((rand()*(cols-2))|0), y=1+((rand()*(rows-2))|0);
    if (rand()<.5){ walls[y][x].e=0; walls[y][x+1].w=0; } else { walls[y][x].s=0; walls[y+1][x].n=0; }
  }
  gems = new Set();
  while (gems.size < 4 + lv) gems.add(((rand()*cols)|0) + "," + ((rand()*rows)|0));
  gems.delete("0,0"); gems.delete((cols-1)+","+(rows-1));
  exit = {x: cols-1, y: rows-1};
  player = {x:.5, y:.5, vx:0, vy:0, r:.30};
  ghosts = [];
  const n = Math.min(1 + ((lv/2)|0), 5);
  for (let i=0;i<n;i++) ghosts.push({x:cols-.5-i, y:.5+i%3, tx:0, ty:0, speed:.55+lv*.06, hue:i});
  path = []; trail = []; particles = [];
  timeLeft = 60 + lv * 15; elapsed = 0; stamina = 1;
}

function open(x,y,d){ return x>=0&&y>=0&&x<cols&&y<rows&&!walls[y][x][d]; }
function bfs(sx,sy,tx,ty){
  const key=(x,y)=>x+","+y, prev=new Map([[key(sx,sy),null]]), q=[[sx,sy]];
  while(q.length){ const [x,y]=q.shift(); if(x===tx&&y===ty) break;
    for(const [dx,dy,d] of [[0,-1,"n"],[1,0,"e"],[0,1,"s"],[-1,0,"w"]])
      if(open(x,y,d)&&!prev.has(key(x+dx,y+dy))){prev.set(key(x+dx,y+dy),[x,y]);q.push([x+dx,y+dy]);} }
  if(!prev.has(key(tx,ty))) return [];
  const out=[]; let cur=[tx,ty];
  while(cur){ out.unshift(cur); cur=prev.get(key(cur[0],cur[1])); }
  return out.slice(1);
}

function startLevel(lv){ level=lv; genMaze(lv); running=true; paused=false; $("overlay").style.display="none"; hud(); }
function newGame(){ score=0; lives=3; startLevel(1); }
function hud(){
  $("level").textContent=level; $("score").textContent=score;
  $("gems").textContent=(gemTotal-gems.size)+"/"+gemTotal;
  $("lives").textContent="♥".repeat(Math.max(lives,0))||"—";
  const t=Math.max(0,Math.ceil(timeLeft)); $("time").textContent=((t/60)|0)+":"+String(t%60).padStart(2,"0");
  $("time").style.color = timeLeft<10 ? "#fb7185" : "#fff";
  $("stam").style.width=(stamina*100)+"%";
  $("best").textContent="BEST SCORE "+Math.max(best,score);
}
let gemTotal=0;
const _gen=genMaze; genMaze=function(lv){ _gen(lv); gemTotal=gems.size; };

function overlay(title,text,btn,fn){
  running=false; $("ovtitle").textContent=title; $("ovtext").textContent=text;
  const b=$("startbtn"); b.textContent=btn; b.onclick=fn; $("overlay").style.display="flex";
}
function burst(x,y,color){ for(let i=0;i<22;i++){ const a=Math.random()*6.28,s=.5+Math.random()*2.4;
  particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color}); } }

function die(why){
  lives--; shake=14; burst(player.x,player.y,"#fb7185");
  if(lives<=0){ best=Math.max(best,score); localStorage.setItem("neonlab-best",best);
    overlay("GAME OVER", why+" Final score "+score+" on level "+level+". Best "+best+".","▶ PLAY AGAIN",newGame); }
  else { player.x=.5; player.y=.5; path=[]; ghosts.forEach((g,i)=>{g.x=cols-.5-i;g.y=.5;}); }
  hud();
}
function winLevel(){
  const bonus=Math.ceil(timeLeft)*10 + (gems.size===0?500:0);
  score+=1000+bonus; burst(exit.x+.5,exit.y+.5,"#34d399");
  if(level>=10){ best=Math.max(best,score); localStorage.setItem("neonlab-best",best);
    overlay("🏆 LABYRINTH MASTER","All 10 levels cleared! Final score "+score+".","▶ PLAY AGAIN",newGame); }
  else overlay("LEVEL "+level+" CLEAR!","Time bonus +"+bonus+". Score "+score+". Sentinels get faster…","▶ LEVEL "+(level+1),()=>startLevel(level+1));
  hud();
}

function moveActor(a,dx,dy,dt){
  const nx=a.x+dx*dt, ny=a.y+dy*dt, r=a.r||.3;
  const cx=Math.floor(a.x), cy=Math.floor(a.y);
  if(dx>0 && nx+r>cx+1 && walls[cy][cx].e) a.x=cx+1-r; else if(dx<0 && nx-r<cx && walls[cy][cx].w) a.x=cx+r; else a.x=nx;
  const cx2=Math.floor(a.x);
  if(dy>0 && ny+r>cy+1 && walls[cy][cx2].s) a.y=cy+1-r; else if(dy<0 && ny-r<cy && walls[cy][cx2].n) a.y=cy+r; else a.y=ny;
  a.x=Math.max(r,Math.min(cols-r,a.x)); a.y=Math.max(r,Math.min(rows-r,a.y));
}

function update(dt){
  elapsed+=dt; timeLeft-=dt;
  if(timeLeft<=0){ die("Time ran out."); return; }
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(dx||dy){ path=[]; const m=Math.hypot(dx,dy); dx/=m; dy/=m; }
  const sprint=(keys.shift)&&stamina>0&&(dx||dy);
  stamina=Math.max(0,Math.min(1,stamina+(sprint?-dt*.45:dt*.25)));
  let speed=sprint?5.2:3.4;
  if(!dx&&!dy&&path.length){
    const [tx,ty]=path[0], gx=tx+.5-player.x, gy=ty+.5-player.y, d=Math.hypot(gx,gy);
    if(d<.08) path.shift(); else { dx=gx/d; dy=gy/d; }
  }
  moveActor(player,dx*speed,dy*speed,dt);
  trail.push({x:player.x,y:player.y,a:.5}); if(trail.length>26)trail.shift();
  trail.forEach(t=>t.a*=.92);
  const pcx=Math.floor(player.x), pcy=Math.floor(player.y), gk=pcx+","+pcy;
  if(gems.has(gk)){ gems.delete(gk); score+=100; burst(pcx+.5,pcy+.5,"#facc15"); }
  if(pcx===exit.x&&pcy===exit.y&&Math.hypot(player.x-exit.x-.5,player.y-exit.y-.5)<.42){ winLevel(); return; }
  for(const g of ghosts){
    g.repath=(g.repath||0)-dt;
    if(g.repath<=0){ g.repath=.45; g.route=bfs(Math.floor(g.x),Math.floor(g.y),pcx,pcy); }
    let tx=player.x, ty=player.y;
    if(g.route&&g.route.length){ tx=g.route[0][0]+.5; ty=g.route[0][1]+.5;
      if(Math.hypot(tx-g.x,ty-g.y)<.1) g.route.shift(); }
    const d=Math.hypot(tx-g.x,ty-g.y)||1;
    moveActor(g,(tx-g.x)/d*g.speed,(ty-g.y)/d*g.speed,dt);
    if(Math.hypot(g.x-player.x,g.y-player.y)<.52){ die("A sentinel caught you."); return; }
  }
  particles=particles.filter(p=>p.life>0);
  particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=3*dt;p.life-=dt*1.4;});
  hud();
}

function draw(now){
  ctx.save();
  if(shake>0){ ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake); shake*=.86; if(shake<.4)shake=0; }
  const g=ctx.createLinearGradient(0,0,W,W); g.addColorStop(0,"#0d0d26"); g.addColorStop(1,"#160b2e");
  ctx.fillStyle=g; ctx.fillRect(-20,-20,W+40,W+40);
  // floor grid + path hint
  ctx.strokeStyle="#ffffff10"; ctx.lineWidth=1;
  for(let i=0;i<=cols;i++){ ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,W);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(W,i*cell);ctx.stroke(); }
  if(path.length){ ctx.strokeStyle="#22d3ee55"; ctx.lineWidth=cell*.16; ctx.lineJoin="round"; ctx.beginPath();
    ctx.moveTo(player.x*cell,player.y*cell); path.forEach(([x,y])=>ctx.lineTo((x+.5)*cell,(y+.5)*cell)); ctx.stroke(); }
  // exit portal
  const ex=(exit.x+.5)*cell, ey=(exit.y+.5)*cell, pulse=1+Math.sin(now/280)*.12;
  ctx.fillStyle="#34d39933"; ctx.beginPath(); ctx.arc(ex,ey,cell*.46*pulse,0,7); ctx.fill();
  ctx.strokeStyle="#34d399"; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(ex,ey,cell*.34*pulse,now/500,now/500+4.6); ctx.stroke();
  ctx.fillStyle="#a7f3d0"; ctx.font="bold "+(cell*.34)+"px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText("EXIT",ex,ey);
  // gems
  for(const k of gems){ const [x,y]=k.split(",").map(Number), gx=(x+.5)*cell, gy=(y+.5)*cell+Math.sin(now/300+x)*3, s=cell*.17;
    ctx.save(); ctx.translate(gx,gy); ctx.rotate(Math.PI/4);
    ctx.fillStyle="#facc15"; ctx.shadowColor="#facc15"; ctx.shadowBlur=14; ctx.fillRect(-s,-s,s*2,s*2); ctx.restore(); }
  // walls
  ctx.strokeStyle="#6366f1"; ctx.lineWidth=Math.max(3,cell*.11); ctx.lineCap="round";
  ctx.shadowColor="#6366f1"; ctx.shadowBlur=9;
  ctx.beginPath();
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ const w=walls[y][x];
    if(w.n){ctx.moveTo(x*cell,y*cell);ctx.lineTo((x+1)*cell,y*cell);}
    if(w.w){ctx.moveTo(x*cell,y*cell);ctx.lineTo(x*cell,(y+1)*cell);}
    if(y===rows-1&&w.s){ctx.moveTo(x*cell,(y+1)*cell);ctx.lineTo((x+1)*cell,(y+1)*cell);}
    if(x===cols-1&&w.e){ctx.moveTo((x+1)*cell,y*cell);ctx.lineTo((x+1)*cell,(y+1)*cell);} }
  ctx.stroke(); ctx.shadowBlur=0;
  // trail + player
  for(const t of trail){ ctx.fillStyle="rgba(34,211,238,"+(t.a*.35)+")";
    ctx.beginPath(); ctx.arc(t.x*cell,t.y*cell,cell*.2,0,7); ctx.fill(); }
  const px=player.x*cell, py=player.y*cell;
  ctx.fillStyle="#22d3ee"; ctx.shadowColor="#22d3ee"; ctx.shadowBlur=20;
  ctx.beginPath(); ctx.arc(px,py,cell*.3,0,7); ctx.fill(); ctx.shadowBlur=0;
  ctx.fillStyle="#083344"; ctx.beginPath(); ctx.arc(px-cell*.1,py-cell*.05,cell*.05,0,7);
  ctx.arc(px+cell*.1,py-cell*.05,cell*.05,0,7); ctx.fill();
  // ghosts
  for(const gh of ghosts){ const gx=gh.x*cell, gy=gh.y*cell+Math.sin(now/200+gh.hue*2)*2, r=cell*.32;
    ctx.fillStyle="#fb7185"; ctx.shadowColor="#fb7185"; ctx.shadowBlur=18;
    ctx.beginPath(); ctx.arc(gx,gy-r*.2,r,Math.PI,0);
    for(let i=0;i<4;i++){ const fx=gx-r+(i+.5)*(r/2); ctx.lineTo(fx,gy+r*(i%2?.55:.85)); }
    ctx.lineTo(gx+r,gy-r*.2); ctx.closePath(); ctx.fill(); ctx.shadowBlur=0;
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(gx-r*.35,gy-r*.3,r*.22,0,7); ctx.arc(gx+r*.35,gy-r*.3,r*.22,0,7); ctx.fill();
    ctx.fillStyle="#7f1d2d"; ctx.beginPath(); ctx.arc(gx-r*.35,gy-r*.25,r*.1,0,7); ctx.arc(gx+r*.35,gy-r*.25,r*.1,0,7); ctx.fill(); }
  for(const p of particles){ ctx.globalAlpha=Math.max(p.life,0); ctx.fillStyle=p.color;
    ctx.fillRect(p.x*cell-3,p.y*cell-3,6,6); }
  ctx.globalAlpha=1; ctx.restore();
  if(paused){ ctx.fillStyle="#05050f99"; ctx.fillRect(0,0,W,W);
    ctx.fillStyle="#fff"; ctx.font="bold 44px sans-serif"; ctx.textAlign="center"; ctx.fillText("⏸ PAUSED",W/2,W/2); }
}

function frame(ts){
  const dt=Math.min(.05,(ts-(lastTs||ts))/1000); lastTs=ts;
  if(running&&!paused) update(dt);
  if(walls) draw(ts);
  requestAnimationFrame(frame);
}
addEventListener("keydown",e=>{ const k=e.key.toLowerCase(); keys[k]=true;
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k)) e.preventDefault();
  if(k==="p") paused=!paused;
  if(k==="r"&&running) startLevel(level); });
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
cv.addEventListener("pointerdown",e=>{
  if(!running) return;
  const r=cv.getBoundingClientRect();
  const tx=Math.floor((e.clientX-r.left)/r.width*cols), ty=Math.floor((e.clientY-r.top)/r.height*rows);
  path=bfs(Math.floor(player.x),Math.floor(player.y),tx,ty);
});
$("newgame").onclick=newGame;
$("pausebtn").onclick=()=>paused=!paused;
$("startbtn").onclick=newGame;
// attract mode behind the overlay so the first screenshot shows the real game
level=1; score=0; lives=3; genMaze(1); hud();
requestAnimationFrame(frame);
