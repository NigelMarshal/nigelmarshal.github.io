// The CV, built in front of you. The source runs up the card; what reaches its top edge comes out as the page.
// It is a replay (the page was made beforehand from this source), and it says so.
// Without this file the way in is a plain link to the PDF.
(()=>{
const $=id=>document.getElementById(id),still=matchMedia('(prefers-reduced-motion: reduce)');
const cv=$('cv'),room=$('room'),page=$('page'),pre=$('source'),deck=$('deck'),stack=document.querySelector('.stack'),card=$('card');
const base='https://www.nigelmarshal.com/NigelMarshal-CV/'; // made in the repo of the CV, on every push there
const say=t=>$('status').textContent=t;
const peek=()=>($('hold').offsetTop-$('slip').offsetTop)/page.offsetHeight; // the part you see before the click
let data,skip,playing=false,run=0; // run: closing the CV, or opening it again, ends the one before. playing: the replay is under way, not skipped
const need=()=>data??=new Promise((ok,no)=>{
  const s=document.createElement('script');s.src=base+'cv-data.js';s.onerror=()=>{data=null;no(Error('cv-data.js did not load'))};
  s.onload=()=>{$('page-img').src=base+'cv.svg';$('page-img').decode().then(()=>{const {source,map,text}=cvData;if(!(source&&map&&text))throw 0;$('words').insertAdjacentHTML('beforeend',text);ok(cvData)}).catch(()=>{data=null;$('page-img').removeAttribute('src');no(Error('the CV is not whole'))})}; // the text last: when the picture or a part of the data fails, all of this runs again. Safari asks for the same picture again only when src was gone
  document.head.append(s)});
const way=$('open-cv');way.onpointerenter=way.onfocus=()=>need().catch(()=>{});

// How far the page is out of the deck, 0 to 1. The room starts empty (the gap is as high as the room), so scrolling it pulls the page out.
const out=y=>room.scrollTop=y*page.offsetHeight;
const frames=(ms,draw)=>new Promise(done=>{let t0,over=false;const mine=run;skip=()=>over=true;
  requestAnimationFrame(function step(t){if(mine!==run)return;t0??=t;const p=over?1:Math.min(1,(t-t0)/ms);draw(p);p<1?requestAnimationFrame(step):done()})});

const read=text=>{
  say(text);cv.classList.add('read');
  cv.style.setProperty('--bar',deck.querySelector('.bar').offsetHeight+3+'px');
  room.scrollTop=still.matches?0:Math.max(0,24+page.offsetHeight-innerHeight*.6); // the page stays where it was, then glides to its top
  room.scrollTo({top:0,behavior:still.matches?'auto':'smooth'});
  if(room.clientWidth<700)$('words').open=true; // an A4 page is too small to read on a phone
  room.focus({preventScroll:true});
};

const replay=async({source,map})=>{
  const all=source.split('\n'),start=all.findIndex(l=>l.startsWith('\\begin{document}')),show=[];let sum=0;
  all.forEach((l,i)=>{if(/^%{20,}$/.test(l)||!l.trim())return;show.push([l,sum,map.length===all.length?map[i]:i/all.length]);sum+=i<start?9:34+l.length});
  const roll=document.createElement('div');for(const [l] of show){const s=document.createElement('span');s.textContent=l+'\n';roll.append(s)}
  pre.replaceChildren(roll);
  const high=parseFloat(getComputedStyle(pre).lineHeight),first=peek();let k=0,y=first;
  await frames(5200,p=>{
    const at=p*sum;while(k<show.length-1&&show[k+1][1]<=at)k++;
    const into=(at-show[k][1])/((show[k+1]?.[1]??sum)-show[k][1]);
    roll.style.transform=`translateY(${-(k+into)*high}px)`;
    const to=p===1?1:Math.max(first,show[k][2]);y+=(to-y)*(p===1?1:.16);out(y);
  });
};

let waiting=false;
way.onclick=async e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey)return;
  e.preventDefault();if(waiting)return;waiting=true;
  const mine=++run,news=$('news'),text='Getting my CV.';let d,late;
  const slow=setTimeout(()=>{way.classList.add('waiting');news.textContent=text;late||window.track?.('cv_slow')},500); // only when it takes a while
  const ready=()=>{clearTimeout(slow);clearTimeout(late);waiting=false;way.classList.remove('waiting');if(news.textContent===text)news.textContent=''};
  try{d=await Promise.race([need(),new Promise((_,no)=>setTimeout(()=>no(Error('no answer in 5 s')),5000))])}
  catch(e){window.track?.('cv_failed',{message:e.message});addEventListener('pagehide',ready,{once:true});late=setTimeout(ready,5000);location.href=base+'cv.pdf';return} // it failed, or no answer after 5 s: the PDF. The sign stays until it is there, 5 s at most: a phone may download it and stay here
  ready();
  window.track?.('cv_watch');
  const from=card.getBoundingClientRect().top;
  cv.classList.remove('read');$('words').open=false;
  say('A replay: the real LaTeX source of my CV, and the page it makes.');
  cv.showModal();document.documentElement.style.overflow='hidden';
  if(still.matches){document.documentElement.classList.add('away');return read('My CV, one page.')}
  out(peek());$('skip').focus({preventScroll:true});
  // The card slides down and becomes the deck, with the page still tucked behind it.
  const move={duration:620,easing:'cubic-bezier(.3,.8,.3,1)'},by=from-deck.getBoundingClientRect().top;
  stack.animate([{},{transform:`translateY(${-by}px)`}],move);
  deck.animate([{transform:`translateY(${by}px)`,opacity:0},{opacity:1,offset:.45},{}],move);
  room.animate([{transform:`translateY(${by}px)`,opacity:0},{opacity:1,offset:.3},{}],move);
  setTimeout(()=>mine===run&&document.documentElement.classList.add('away'),400);
  playing=true;await replay(d);
  if(playing){playing=false;window.track?.('cv_end')}
  read('Done. That was a replay.');
};
$('skip').onclick=()=>{if(playing){playing=false;window.track?.('cv_skip')}skip?.()};
// Counted here, as nothing else happens at these clicks. On a phone the text opens by itself: that is not a click.
$('words').querySelector('summary').addEventListener('click',()=>$('words').open||window.track?.('cv_text'));
for(const n of['click','auxclick'])$('words').addEventListener(n,e=>{const a=e.target.closest('a');if(a&&e.button<2)window.track?.('cv_link_click',{link:a.hostname||'email'})});
document.querySelector('.slip .plain').addEventListener('click',()=>window.track?.('cv_download',{from:'card'}));
$('pdf').addEventListener('click',()=>window.track?.('cv_download',{from:'cv'}));

$('close-cv').onclick=()=>cv.close();
cv.addEventListener('close',()=>{
  run++;playing=false;document.documentElement.classList.remove('away');document.documentElement.style.overflow='';
  if(!still.matches)stack.animate([{transform:'translateY(55vh)'},{}],{duration:600,easing:'cubic-bezier(.2,.9,.3,1)'});
  way.focus({preventScroll:true});
});
})();
