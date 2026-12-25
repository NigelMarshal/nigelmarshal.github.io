// The line on the card as a strip of soft paper that folds like a map.
// card.js says what the line has to show (Strip.show), this file moves the paper there. Without this file the line is plain text: nigelmarshal.com.
//
// All sizes are in em of the line. The line is always ALL wide: when a longer address comes, the letters get smaller, so the outer brackets and their words stay where they are.
// A change of mind half way goes on from where the paper is, with the speed it has. Two addresses never show together: one is away before the other comes.
const Strip=(()=>{
const sign=document.getElementById('sign'),line=document.getElementById('line'),still=matchMedia('(prefers-reduced-motion: reduce)');
const NAME=6.671,ALL=9.111,IN=.1; // the name; the line at rest; how far the inner brackets stand in (--i in card.css)
const W={name:NAME,gmail:3.807,com:2.440,hub:6.155,inn:8.300,mail:1.750,web:1.750,gh:1.750,li:1.750,nigel:1.500};
const LOGOS=['mail','web','gh','li','nigel'];
const PICTURE={email:'mail',site:'web',github:'gh',linkedin:'li',me:'nigel'};
let want={scene:'',point:''}; // the address that is open ('' is the website), and the word whose picture is shown ('' is none)
// A picture stands where the address was: before the name for GitHub and LinkedIn, else after it.
const home=()=>want.scene==='github'||want.scene==='linkedin'?'left':'right';

const pieces={};for(const k in W){const el=line.querySelector('.'+k);pieces[k]={el,flat:el.querySelector('.flat'),w:W[k],side:'right',base:k==='com'?NAME:0}}
const put=(el,k,v)=>{const c=el.now??={};if(c[k]!==v)el.style[k]=c[k]=v}; // write only what changed
const em=v=>v.toFixed(4)+'em',clamp=v=>Math.max(0,Math.min(1,v)),near=(dt,time)=>1-Math.exp(-dt/time);

/* Numbers that move on springs. */
const num=v=>({v,to:v,speed:0});
const spring=(n,dt,stiff,damp)=>{
  if(n.v===n.to&&!n.speed)return false;
  for(let left=dt;left>0;left-=.004){const h=Math.min(left,.004);n.speed+=(stiff*(n.to-n.v)-damp*n.speed)*h;n.v+=n.speed*h}
  if(Math.abs(n.to-n.v)<.0006&&Math.abs(n.speed)<.012){n.v=n.to;n.speed=0}
  return true;
};
const scene={email:num(0),github:num(0),linkedin:num(0)}; // the room an address takes: it stays while a picture is shown, so pointing never moves the words under the mouse
const aimScene=()=>{for(const k in scene)scene[k].to=k===want.scene?1:0};

/* The brackets of the name and their words follow the name. */
const vars={},set=(k,v)=>{v=(+v).toFixed(4);if(vars[k]!==v)sign.style.setProperty(k,vars[k]=v)};
let half=0;
const measure=()=>{const w=sign.querySelectorAll('.ways .word'),em=parseFloat(getComputedStyle(sign).fontSize);half=(w[0].offsetWidth+w[1].offsetWidth)/2/em+.1};
const brackets=(k,nameAt,nameWide)=>{
  put(line,'transform',k===1?'none':`scale(${k.toFixed(5)})`);
  const kb=(k*nameWide-2*IN)/(NAME-2*IN),centre=k*(nameAt+nameWide/2);
  set('--kb',kb);set('--x',k*nameAt);set('--open',(1-k)/.2948);set('--nudge',Math.min(0,ALL-half-centre));
};

/* ---------- The fold ----------
   Each piece of the line has one number, how far it is open: 0 is folded away, 1 is flat. A piece is cut in panels that turn away from you, with their shade, and each panel gets its own share of that number. */
const Fold=(()=>{
const TEXT={left:['inn','hub'],right:['gmail','com']},SCENE={'':['com'],email:['gmail','com'],github:['hub'],linkedin:['inn']}; // what unfolds for each address
const PANELS={gmail:4,com:2,name:6,hub:6,inn:8},LAG=.3,STRICT=.45,STIFF=66,DAMP=12.600;
const open={};for(const k in W)open[k]=num(k==='com'||k==='name'?1:0);
const pack=num(1); // 1: the strip is flat, 0: all of it is folded to a small packet
const all=[...Object.values(open),...Object.values(scene),pack];
let down=false;

// Each panel is a window on the whole piece, so a crease can run through a letter.
const start=()=>{for(const k in W){const {el,flat}=pieces[k],n=PANELS[k]||2,w=W[k]/n;
  pieces[k].panels=Array.from({length:n},(_,x)=>{const i=document.createElement('i');i.innerHTML=`<b></b><span>${flat.innerHTML}</span><b></b>`;i.style.width=`calc(${w}em + .6px)`;i.children[1].style.left=-x*w+'em';el.append(i);return {el:i,back:i.firstChild,over:i.lastChild,w}});
}};

// How far each panel of a piece is open. Two panels make a pair, like a tent: it stands on the card at both ends. The pair at the name goes first, so closing runs the same way back. A little over 1 is the settle.
const share=(P,o)=>{const m=P.panels.length/2,t=o*(1+(m-1)*LAG);return P.panels.map((_,i)=>{const n=P.side==='left'?m-1-(i>>1):i>>1;return o>1?o:clamp(t-n*LAG)})};
const f=p=>Math.sin(Math.min(p,2-p)*Math.PI/2); // what you see of a panel's width
const seen=(P,o)=>share(P,o).reduce((s,p,i)=>s+P.panels[i].w*f(p),0);
const less=(o,rivals)=>o-STRICT*Math.max(0,...rivals); // a piece shows only as much as it is ahead of what it takes the place of
const apart=(o,others)=>Math.max(0,o-Math.max(0,...others)); // two addresses: one is shut before the other opens

const draw=()=>{
  // The room: from the address that is open, not from what is shown.
  const g=scene.github.v,l=scene.linkedin.v,room=(k,o)=>seen({...pieces[k],side:k==='hub'||k==='inn'?'left':'right'},Math.max(0,o));
  // What is shown, from left to right
  const logos=side=>LOGOS.filter(k=>pieces[k].side===side),val=k=>open[k].v;
  const shown={};
  for(const side of['left','right'])for(const k of[...TEXT[side],...logos(side)]){
    const text=TEXT[side].includes(k),rivals=text?logos(side):[...TEXT[side],...logos(side)].filter(x=>x!==k),others=!text?[]:side==='right'?TEXT.left:[...TEXT.left,...TEXT.right].filter(x=>x!==k);
    shown[k]=share(pieces[k],Math.min(Math.max(0,less(val(k),rivals.map(val))),others.some(x=>val(x)>0)?apart(val(k),others.map(val)):9));
  }
  shown.name=pieces.name.panels.map(()=>1);
  const order=[...logos('left'),...TEXT.left,'name',...TEXT.right,...logos('right')];
  const width=k=>shown[k].reduce((s,p,i)=>s+pieces[k].panels[i].w*f(p),0),sum=a=>a.reduce((s,k)=>s+width(k),0);
  // Never less room than the paper that stands there: else it reached out of the bracket when two addresses and a picture changed at once.
  const left=sum([...logos('left'),...TEXT.left]),right=sum([...TEXT.right,...logos('right')]);
  const before=Math.max(left,room('hub',less(g,[l]))+room('inn',less(l,[g]))),after=Math.max(right,room('gmail',scene.email.v)+room('com',1-Math.max(0,g)-Math.max(0,l))),k=ALL/(before+NAME+after);
  let x=before-left;
  const flatWidth=sum(order),middle=x+flatWidth/2;
  if(pack.v<.9995){ // the packet: the ends come in first, and all of it stays round its own middle
    let at=x;
    for(const k of order){const o=shown[k],P=pieces[k].panels;shown[k]=o.map((p,i)=>{if(i%2)return o[i]=Math.min(p,o.lead);const w=(P[i].w+P[i+1].w)*f(p),d=Math.abs(at+w/2-middle)/(flatWidth/2);at+=w;return Math.min(p,o.lead=.1+.9*clamp(pack.v*(1+LAG)-d*LAG))})}
    x=middle-sum(order)/2;
  }
  paint(order,shown,x,middle,clamp((1-pack.v)*4));
  brackets(k,x+sum(order.slice(0,order.indexOf('name'))),width('name'));
};

// Writes the paper. y: where the end of the last panel stands, so that the next one starts there.
const paint=(order,shown,x,middle,m)=>{
  let y=0,start;const list=[];
  for(const k of order){if(k==='name')start=y;
    pieces[k].panels.forEach((q,i)=>{const p=shown[k][i],w=q.w*f(p),up=i%2?-1:1,rise=up*q.w*Math.sin((1-p)*Math.PI/2);if(p>.002||p===1)list.push([k,i,p,x,y,x+w,y+rise,up]);x+=w;y+=p>.002?rise:0})}
  const drawn=new Set;
  for(const k of order){const P=pieces[k],mine=list.filter(q=>q[0]===k),flat=mine.length===P.panels.length&&mine.every(q=>Math.abs(1-q[2])<.0015);
    put(P.flat,'visibility',flat?'visible':'hidden');
    if(flat){const dx=mine[0][3]-P.base,dy=mine[0][4]-start;put(P.flat,'transform',Math.abs(dx)<.0002&&Math.abs(dy)<.001?'none':Math.abs(dy)>=.001?deep(dx,dy,0,vanish(k)-P.base,0):`translate(${em(dx)},0)`);for(const q of P.panels)put(q.el,'visibility','hidden');continue}
    for(const [,i,p,xa,ya,xb,yb,up] of mine){const q=P.panels[i],turn=Math.atan2(yb-ya,xb-xa),s=Math.abs(Math.sin(turn));drawn.add(q);
      put(q.el,'visibility','visible');put(q.el,'transform',deep(xa-P.base,ya-start,-turn,vanish(k)-P.base,.175));put(q.el,'opacity',Math.min(1,p*7).toFixed(3));
      put(q.back,'background',up>0?'#021a10':'#a4dcbc');put(q.back,'opacity',(s*(up>0?.62:.34)).toFixed(3));put(q.over,'opacity',(up>0?s*.5:s*.12).toFixed(3));
    }
    for(const q of P.panels)if(!drawn.has(q))put(q.el,'visibility','hidden');
  }
  function vanish(k){const mine=list.filter(q=>q[0]===k),a=mine.length?(mine[0][3]+mine.at(-1)[5])/2:middle;return a+(middle-a)*m} // the eye is in front of the middle of the piece, or of the packet
};
// A panel in space, seen from a little above: a crease that comes towards you goes down, as on a map you hold. The eye is at vx.
const deep=(x,z,turn,vx,top)=>`translate(${em(vx)},${em(top-2.300)}) perspective(6.500em) translate(${em(-vx)},${em(2.300-top)}) translate3d(${em(x)},0,${em(z)}) rotateY(${turn.toFixed(4)}rad)`;

const shut=k=>open[k].v<.004;
const goal=()=>{
  if(down)return;
  for(const k of LOGOS)if(shut(k))pieces[k].side=home(); // a picture changes sides only when it is shut
  const pic=PICTURE[want.point];
  for(const k of[...TEXT.left,...TEXT.right])open[k].to=!pic&&SCENE[want.scene].includes(k)?1:0;
  for(const k of LOGOS)open[k].to=k===pic&&pieces[k].side===home()?1:0;
  aimScene();
};
const step=dt=>{
  let more=false;for(const n of all)more=spring(n,dt,STIFF,DAMP)||more;
  if(LOGOS.some(k=>shut(k)&&pieces[k].side!==home())){goal();more=true}
  if(down&&pack.v<.14){down=false;pack.to=1;for(const k of[...TEXT.left,...TEXT.right])if(open[k].v>pack.v){open[k].v=Math.max(0,pack.v);open[k].speed=0}goal();more=true} // smallest: from here it unfolds as the new line
  return more;
};
return {start,goal,step,draw,
  refold(){down=true;pack.to=0},
  jump(){down=false;pack.to=1;for(const k of LOGOS)pieces[k].side=home();goal();for(const n of all){n.v=n.to;n.speed=0}},
  empty(){for(const k of SCENE[want.scene]){open[k].v=open[k].to=0;open[k].speed=0}}};
})();

/* ---------- Running it ---------- */
let last=0,running=false;
const frame=t=>{
  const dt=Math.min(.05,Math.max(.001,(t-last)/1000));last=t;
  const more=Fold.step(dt);Fold.draw();
  running=more;if(more)requestAnimationFrame(frame);
};
const run=()=>{if(!running){running=true;requestAnimationFrame(t=>{last=t-16;frame(t)})}};
const jump=()=>{Fold.jump();Fold.draw()};
// Which way the line goes: scene is the address that is open, point the word whose picture is shown.
const show=(scene,point='')=>{if(want.scene===scene&&want.point===point)return;want={scene,point};if(still.matches)return jump();Fold.goal();run()};
// The whole line goes away and comes again as what it has to show then.
const refold=()=>{if(still.matches)return;Fold.refold();run()};
// From nothing beside the name to what it shows now: at loading.
const unfold=wait=>{if(still.matches)return;Fold.empty();Fold.draw();setTimeout(()=>{Fold.goal();run()},wait)};
addEventListener('resize',()=>{measure();Fold.draw()});
measure();Fold.start();jump();document.fonts.ready.then(()=>{measure();Fold.draw()});
return {show,jump,refold,unfold};
})();
