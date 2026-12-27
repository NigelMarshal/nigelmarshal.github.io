// Without this file the card still works: every bracket is a link, "me" turns the card by its address (#back), the CV is the PDF.
(()=>{
const $=id=>document.getElementById(id);
const card=$('card'),still=matchMedia('(prefers-reduced-motion: reduce)');
// Which is in use, the mouse (or a finger) or the keys? The focus ring is for the keys. It would else stay, or come back, while the mouse moves.
// The browser also reports a move when only the page moved under the mouse: then the place is the same as before.
const mouse=on=>document.documentElement.classList.toggle('mouse',on);
let seen='',typed=false;
addEventListener('pointermove',e=>{const at=e.clientX+' '+e.clientY;if(e.pointerType==='mouse'&&at!==seen&&(seen||!typed)){mouse(true);point(e.target.closest?.('.tag .word'))}seen=at},{passive:true});
addEventListener('pointerdown',e=>{mouse(true);if(e.pointerType!=='mouse')point()},{passive:true});
document.documentElement.addEventListener('pointerleave',()=>typed&&!document.documentElement.matches('.mouse')||point());
addEventListener('focusin',e=>typed&&!document.documentElement.matches('.mouse')&&point(e.target.closest('.tag .word')));
addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&(!e.altKey||e.key==='Tab')&&e.key!=='Escape'&&!/^(Meta|Control|Alt|Shift)$/.test(e.key)){typed=true;mouse(false)}},true); // Option+Tab is how Safari on a Mac reaches links

// Turning the card. The angle keeps adding up, so the card turns the way the finger pushed it.
let angle=0,opener=$('turn'),typing;
const hold=$('hold'),bands=[...card.querySelectorAll('.light i')];
// x and y: where the pointer is on the card, -1 to 1. The card leans that way and the light moves across it.
// Written once per frame, however often the mouse reports.
let next,box;
// axis y: sideways, like a page. axis x: over its top edge. At rest the two look the same, so the axis can change between two turns without being seen.
let axis='y',last=[0,0,0],turnedAt=-1e4;
const pose=(deg,x,y)=>{const side=card.classList.contains('turned')?1:-1;return !(deg||x||y)?'':axis==='y'?`rotateY(${deg+x*5}deg) rotateX(${side*y*3.5}deg)`:`rotateX(${deg-y*3.5}deg) rotateY(${-side*x*5}deg)`};
const setAxis=a=>{if(a===axis||performance.now()-turnedAt<900)return;axis=card.dataset.axis=a;card.style.transition='none';card.style.transform=pose(...last);card.offsetWidth;card.style.transition=''};
const show=(deg,x=0,y=0)=>{
  if(!next)requestAnimationFrame(()=>{
    const [deg,x,y]=next;next=null;
    card.style.transform=pose(...last=[deg,x,y]);
    for(const b of bands){b.style.transform=`translateX(${(x*.8+y*.35)*42}%)`;b.style.opacity=Math.min(1,Math.hypot(x,y)*1.6)}
  });
  next=[deg,x,y];
};
const sweep=()=>still.matches||bands.forEach(b=>b.animate([{transform:'translateX(-55%)',opacity:0},{opacity:1,offset:.3},{opacity:1,offset:.7},{transform:'translateX(55%)',opacity:0}],{duration:900,easing:'ease-in-out'}));
const turn=(dir=1,by,focus=true)=>{ // by: what turned it, for the counter
  if(focus)setAxis('y');turnedAt=performance.now(); // a click turns it sideways, a push the way it was pushed
  angle+=180*dir;
  loadTheRest();const back=card.classList.toggle('turned');
  show(angle);if(back)window.track?.('card_turn',{by});
  if(!still.matches)card.animate({scale:[1,.93,1]},{duration:620,easing:'ease-in-out'});sweep(); // it leaves the desk while it turns
  if(focus)(back?$('turn-back'):opener).focus({preventScroll:true});
  if(back)clearLines();clearTimeout(typing);typing=setTimeout(back?typeOut:clearLines,450); // half way round: the side that leaves is out of sight
};
for(const id of['me','photo','turn'])$(id).onclick=e=>{e.preventDefault();opener=$(id);turn(1,id);if(id==='me')visit('')};
$('turn-back').onclick=e=>{e.preventDefault();turn(-1)};

// Push it with the mouse, beside the text: left or right and it turns sideways, up or down and it turns over its top edge. The side you hold comes towards you.
// A finger turns it sideways only: up and down is for the page.
let from=null,dragged=false,dropped=0;
const pushed=e=>axis==='x'?(from.y-e.clientY)/card.clientHeight:(e.clientX-from.x)/card.clientWidth; // 1: as far as the card is long that way
for(const e of['resize','scroll'])addEventListener(e,()=>box=null,{passive:true});hold.addEventListener('pointerenter',()=>box=null);
card.addEventListener('dragstart',e=>e.preventDefault());
const lean=e=>{if(still.matches)return;const r=box??=hold.getBoundingClientRect(),c=v=>Math.max(-1,Math.min(1,v));show(angle,c((e.clientX-r.left)/r.width*2-1),c((e.clientY-r.top)/r.height*2-1))};
card.addEventListener('pointerdown',e=>{dragged=false;if(e.pointerType!=='mouse')lean(e);if(e.button||(e.pointerType==='mouse'&&e.target.closest('.line,.who,.bio,.more p')))return;from={x:e.clientX,y:e.clientY,id:e.pointerId}});
hold.addEventListener('pointermove',e=>{
  if(from&&e.pointerId===from.id){
    const x=Math.abs(e.clientX-from.x),y=Math.abs(e.clientY-from.y),up=e.pointerType==='mouse'&&y>x;
    if(!dragged&&(up?y:x)>9&&(up||x>y)){dragged=true;setAxis(up?'x':'y');getSelection().removeAllRanges();card.setPointerCapture(from.id);card.classList.add('held')}
    if(dragged&&!still.matches){const p=pushed(e),l=Math.max(-1,Math.min(1,p*2));show(angle+Math.max(-175,Math.min(175,p*180)),axis==='y'?l:0,axis==='x'?-l:0)}
  }else if(!from&&e.pointerType==='mouse')lean(e);
});
const drop=e=>{
  if(!from)return;
  const p=pushed(e);from=null;dropped=e.timeStamp;
  if(!dragged){if(e.pointerType!=='mouse')show(angle);return}
  card.classList.remove('held');
  e.type==='pointerup'&&Math.abs(p)>.22?turn(Math.sign(p),'swipe',false):show(angle);
};
card.addEventListener('pointerup',drop);card.addEventListener('pointercancel',drop);
hold.addEventListener('pointerleave',()=>from||show(angle));
// The end of a push is no click. After a finger mostly none comes: a later one is a new press, by a key or a screen reader.
card.addEventListener('click',e=>{if(dragged&&e.timeStamp-dropped<400){e.preventDefault();e.stopPropagation()}dragged=false},true);
card.addEventListener('keydown',()=>dragged=false,true); // a key right after a push counts too

// The words. Pointing at one shows a picture of where it goes (strip.js folds the line); a click opens its address, and that stays until another word, a second click on "email" or Escape.
const sign=$('sign');
let scene='',at=null,quiet=null; // the address that is open; the word that is pointed at; the word just clicked: it shows no picture until you have left it
const look=()=>{
  const picture=at&&at!==quiet&&at.id!==scene?at.id:'';
  sign.dataset.ends=picture||scene==='github'||scene==='linkedin'?'away':scene==='email'?'mail':'site';
  Strip.show(scene,picture);
};
const point=(word=null)=>{if(word===at)return;at?.classList.remove('pointed');at=word;if(at!==quiet)quiet=null;at?.classList.add('pointed');look()};
const visit=id=>{
  scene=sign.dataset.scene=id;quiet=at;
  for(const w of['email','github','linkedin'])$(w).classList.toggle('on',w===id);
  $('two').hidden=id!=='email';$('opened').hidden=id!=='github'&&id!=='linkedin';$('email').setAttribute('aria-expanded',id==='email');
  look();
};
// Pressed: at once, and long enough to be seen after a short tap.
sign.addEventListener('pointerdown',e=>{const w=e.target.closest('.tag .word');if(!w||e.button)return;w.classList.add('down');const up=()=>{setTimeout(()=>w.classList.remove('down'),160);for(const n of['pointerup','pointercancel'])removeEventListener(n,up)};for(const n of['pointerup','pointercancel'])addEventListener(n,up)});
$('email').hidden=false;$('email-link').hidden=true;
$('email').onclick=()=>{if(scene!=='email')window.track?.('email_open');visit(scene==='email'?'':'email')};
$('mail').onclick=()=>window.track?.('email_write');
addEventListener('keydown',e=>{if(e.key!=='Escape'||!scene||$('cv').open)return;if(scene==='email'&&$('two').contains(document.activeElement))$('email').focus({preventScroll:true});visit('')});
const done=(id,text)=>{const b=$(id);b.classList.add('done');$('news').textContent=text;clearTimeout(b.wait);b.wait=setTimeout(()=>{b.classList.remove('done');if($('news').textContent===text)$('news').textContent=''},2200)};
$('site').onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();window.track?.('site_click');Strip.refold();visit('');done('site','nigelmarshal.com, the page you are on')};
// GitHub and LinkedIn are plain links to a new tab, nothing waits for the paper. The new tab hides this page at once, so the line goes back to its start while nobody looks, and unfolds when the page is seen again.
let fresh=0,later='';
for(const id of['github','linkedin'])for(const n of['click','auxclick'])$(id).addEventListener(n,e=>{if(e.button>1)return;window.track?.('profile_click',{network:id});visit(id);fresh=performance.now()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(still.matches||!fresh||performance.now()-fresh>1500)return;later=scene;point();visit('');Strip.jump()}
  else if(later){const id=later;later='';setTimeout(()=>scene||visit(id),350)}
  fresh=0;
});
$('copy').onclick=async()=>{
  const mail='nigelmarshal@gmail.com';let ok=true;
  try{await navigator.clipboard.writeText(mail)}
  catch{const t=document.createElement('textarea');t.value=mail;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();ok=document.execCommand('copy');t.remove();$('copy').focus({preventScroll:true})}
  if(ok){done('copy',mail+' copied');window.track?.('email_copy')}
};

$('owl').onclick=()=>{window.track?.('owl_click');$('owl-says').textContent=$('owl-says').textContent==='not me'?'lion tamer':'not me'};

// The cat types for two seconds; a click while he types and he goes on, harder. Every key does the same: one paw comes down while the other goes up, the laptop jolts, the duck is thrown up, and at every third one a key jumps out.
const cat=$('cat'),any=(a,b)=>a+Math.random()*(b-a);
let force=0,until=0,keys=0;
const pop=(n,who=cat,letter='k;j{f!s}d?'[keys%10])=>{
  const k=document.createElement('b');k.className='key';k.setAttribute('aria-hidden',true);k.dataset.key=letter;who.append(k);
  if(still.matches){k.style.cssText=`left:${[-6,10,-22][n]}%;top:${[27,3,-1][n]}%`;return} // no movement: three keys stand there
  const x=any(-80,10),up=any(-105,-75);
  k.animate([{transform:'scale(.5)',opacity:1},{transform:`translate(${x*.6}%,${up*2}%) rotate(${x*.3}deg)`,opacity:1,offset:.6},{transform:`translate(${x*1.7}%,${up*2.4}%) rotate(${x*.9}deg)`,opacity:0}],{duration:760,easing:'cubic-bezier(.2,.7,.5,1)'}).onfinish=()=>k.remove();
};
// One stroke: a paw comes down, the laptop jolts, the duck is thrown up. f: how hard.
const strike=(who,f)=>{
  if(Math.random()>.15)who.dataset.up=who.dataset.up==='near'?'far':'near'; // now and then the same paw twice
  const side=who.dataset.up==='near'?-1:1;
  who.querySelector('.laptop').animate([{transform:`translate(${side}%,${1.8*f}%) rotate(${side*1.2*f}deg)`},{transform:`translateY(${-.8*f}%)`},{}],{duration:110});
  who.animate([{translate:`0 ${1.2*f}px`,rotate:side*.9*f+'deg'},{}],{duration:90});
  for(const d of who.querySelectorAll('.duck,.duck-edge'))d.animate([{},{transform:`translate(${side}%,${any(-11,-5)*f}%) rotate(${4+side*any(3,9)*f}deg)`},{}],{duration:150});
};
const press=()=>{
  if(performance.now()>until){force=0;cat.classList.remove('typing');cat.dataset.up='';if(still.matches)cat.querySelectorAll('.key').forEach(k=>k.remove());if($('news').textContent==='The cat is typing.')$('news').textContent='';return}
  if(still.matches)return setTimeout(press,100);
  const f=.7+.3*force;strike(cat,f);
  if(keys++%3===0)pop();
  setTimeout(press,(Math.random()<.1?230:any(60,140))/f);
};
cat.disabled=false;
// The parts that move and the photo on the back are not on the first screen: they come after it, or with the first turn or click on the cat (.loaded in card.css).
const loadTheRest=()=>document.documentElement.classList.add('loaded');document.readyState==='complete'?loadTheRest():addEventListener('load',loadTheRest);
cat.onclick=()=>{
  loadTheRest();
  until=performance.now()+2000;force=Math.min(3,force+1);cat.style.setProperty('--force',force);
  if(cat.classList.contains('typing'))return;
  window.track?.('cat_click');$('news').textContent='The cat is typing.';cat.classList.add('typing');
  if(still.matches)for(const n of[0,1,2]){pop(n);keys++}
  press();
};

// The back. Its line is typed out each time it comes into view. The whole text is in the page: while it is typed a screen reader has it in one piece, and the letters to come keep their room.
// The cat beside it strikes every letter. The first of each word and all of "aggressively" fly off his keyboard: what flies is what was typed.
const typist=$('typist'),rest=()=>{typist.classList.remove('typing');typist.dataset.up=''};
const lines=still.matches?[]:[...document.querySelectorAll('.typed')].map(p=>{
  const text=p.textContent,hard=text.indexOf('aggressively');let n=0;
  const reset=()=>{clearTimeout(p.wait);n=0;p.style.transform='';p.classList.remove('now-typing');rest();p.innerHTML='<span class="sr"></span><span aria-hidden="true"><span></span><span class="yet"></span></span>';p.firstChild.textContent=p.querySelector('.yet').textContent=text};reset();
  const key=()=>{
    if(++n>text.length){p.textContent=text;p.style.transform='';p.classList.remove('now-typing');rest();return}
    const [out,yet]=p.lastChild.children,f=n>hard&&n<=hard+12?2:1;out.textContent=text.slice(0,n);yet.textContent=text.slice(n);
    p.style.transform=`translate(${any(-.6,.6)*f}px,${any(-.9,0)*f}px) rotate(${any(-.12,.12)*f}deg)`;
    const letter=text[n-1],hit=n>hard&&n<=hard+12;
    if(letter.trim()){strike(typist,hit?1.3:.7);if(hit||!text[n-2]?.trim())pop(0,typist,letter)}
    p.wait=setTimeout(key,hit?any(75,105):Math.random()<.07?any(110,190):any(30,70));
  };
  return {p,reset,start(){if(n||!p.offsetWidth)return;p.classList.add('now-typing');typist.classList.add('typing');key()}};
});
const typeOut=()=>lines.forEach(t=>t.start()),clearLines=()=>lines.forEach(t=>t.reset());
typist.hidden=false;typist.disabled=still.matches;typist.onclick=()=>{window.track?.('cat_click',{from:'back'});clearLines();typeOut()};
$('back').querySelectorAll('.links a').forEach(a=>{for(const n of['click','auxclick'])a.addEventListener(n,e=>{if(e.button>1)return;const network=a.dataset.network;network?window.track?.('profile_click',{network,from:'back'}):n==='click'&&window.track?.('email_write',{from:'back'})})});

if(location.hash){ // "turn over" was pressed before this file came: the card stays turned, now by its class. The address loses its #part first by going to "#": else Firefox keeps the back as the target, and hides the front for good
  if($('back').matches(':target')){turn(1,'',false);card.style.transform=`rotateY(${angle}deg)`}
  location.replace('#');history.replaceState(null,'',location.pathname+location.search);
}
setTimeout(sweep,1100); // once, when it has landed
if(!performance.getEntriesByName('first-contentful-paint').length)Strip.unfold(1500); // the name alone, then ".com"; not when the page was seen before this file came
})();
