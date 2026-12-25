// What no click tells: how long the CV and the back of the card were in view, how far the CV was read, how fast the page is, what breaks on it. consent.js says from when on it may count (measureFrom) and sends it (track).
// Without this file all else works.
(()=>{
let from; // when the yes came, in ms since the page began: 0 if it was there before the page, Infinity while there is none; undefined until consent.js has read the answer

/* cv_close and back_close: the seconds the CV and the back of the card were in view, once for each time. */
const cv=document.getElementById('cv'),card=document.getElementById('card'),room=document.getElementById('room');
const clock=(name,isOpen,more)=>{
  let open=false,sum=0,began,start=null,done=true; // began: when it came into view. start: since when it is in view now, null while it is not. done: nothing to send any more for this time
  const pause=()=>{if(start!==null)sum+=performance.now()-start;start=null};
  const end=()=>{pause();if(!done&&from<=began)window.track?.(name,{seconds:Math.round(sum/1000),...more?.()});done=true};
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){if(open)start??=performance.now()}
    else if(matchMedia('(pointer:coarse)').matches)end(); // a phone may never wake this page again, so this is the last sure moment. What is read after coming back is not added
    else pause();
  });
  addEventListener('pagehide',end);
  return ()=>{if(open===isOpen())return;open=!open;if(!open)return end();sum=0;began=performance.now();start=document.hidden?null:began;done=false}; // a yes that came later does not count this time: on the back the answer can change
};
// How far the CV was read, in percent: the lowest part that was in view. While the page is made and glides to its top nobody reads, so only a way down after that adds to the first screen.
let deepest=0,last;
const reading=()=>cv.classList.contains('read'),reach=top=>deepest=Math.max(deepest,Math.min(100,Math.round((top+room.clientHeight)/room.scrollHeight*100)));
room.addEventListener('scroll',()=>{if(!reading())return;const top=room.scrollTop;reach(top>last?top:0);last=top},{passive:true});
const cvClock=clock('cv_close',()=>cv.open,()=>({read_percent:deepest})),backClock=clock('back_close',()=>card.classList.contains('turned')&&!cv.open);
let read=false;
new MutationObserver(()=>{
  cvClock();backClock(); // first: when the CV closes, this sends how far it was read
  const now=cv.open&&reading();if(now!==read){read=now;deepest=0;last=room.scrollTop;if(read)reach(0)}
}).observe(cv,{attributeFilter:['open','class']});
new ResizeObserver(()=>read&&reach(0)).observe(room); // the room still grows when reading begins
new MutationObserver(backClock).observe(card,{attributeFilter:['class']});

/* page_error: our own files only, each error once, at most three. */
const HERE=location.origin+'/',MOST=3,sent=new Set;
let early=[]; // what broke before consent.js had read the answer
// Quotes hold what the code was working on, so they go, with all between the first and the last. So do addresses, paths and long numbers.
const clean=text=>text.slice(0,300).replace(/^Uncaught (\(in promise\) )?/,'').replace(/n['’]t\b/g,'nt').replace(/["'`“”‘’«»](.*["'`“”‘’«»]|.*)/s,'…').replace(/\S*[/\\@](.*[/\\@])?\S*/s,'…').replace(/\d[\d .:()-]{4,}\d/g,'…');
const failed=(text,at)=>{ // at: the address of the file, with the line
  if(!at.startsWith(HERE))return;
  if(from===undefined){if(early.length<MOST)early.push([text,at]);return}
  const place=/^[^?#]*\/([\w.-]+\.js:\d+)/.exec(at)?.[1],message=((place?place+' ':'')+clean(text)).slice(0,100);
  if(from===Infinity||sent.size>=MOST||sent.has(message))return;
  sent.add(message);window.track?.('page_error',{message});
};
addEventListener('error',e=>failed(e.message,e.filename+':'+e.lineno));
addEventListener('unhandledrejection',({reason:r})=>r instanceof Error?failed(r.name+': '+r.message,/[\w-]+:\/\/[^\s)]+/.exec((r.stack||'').replace(r.message,''))?.[0]??HERE):failed('a promise failed',HERE));

/* page_speed, with Google's web-vitals 6.2.3 (Apache 2.0, unchanged), asked for only after a yes. */
let vitals;const rated={};
const speed=()=>{if(from<Infinity)vitals??=import('./web-vitals/web-vitals.js').then(v=>{v.onLCP(rate);v.onCLS(rate);v.onINP(rate,{buffered:!from})}).catch(()=>{})};
const rate=m=>{
  // LCP and CLS are about the page from its start, so a yes given later is too late for them, until the page is left and comes back. INP: the slowest click since the yes.
  if(m.name==='INP'?m.entries.some(e=>e.startTime<from):m.navigationStartTime<from)return;
  if(rated[m.id]===m.rating)return;rated[m.id]=m.rating; // it is told each time the page is hidden: sent again only when it got a worse rating
  window.track?.('page_speed',{metric:m.name,rating:m.rating,metric_value:m.name==='CLS'?Math.round(m.value*1000)/1000:Math.round(m.value)});
};

window.measureFrom=time=>{
  if(from<=time&&time<Infinity)return; // there was a yes already
  from=time;const held=early;early=[];
  if(!from)for(const e of held)failed(...e);
  document.readyState==='complete'?speed():addEventListener('load',speed);
};
})();
