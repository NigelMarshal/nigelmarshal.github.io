// May I count your visit? This file holds the question, the answer and the two counters: Google Analytics, only after a yes, and GoatCounter, without cookies, for every visit that does not refuse it.
// Without this file nothing is counted and all else works: the other files call window.track?.(…).
(()=>{
const $=id=>document.getElementById(id);
const ID='G-4SG0CCLV8Q',KEY='cookies-answer',DAYS=182; // the answer is kept six months, a yes as long as a no; then the question comes again
const real=/^(www\.)?nigelmarshal\.com$/.test(location.hostname); // anywhere else nothing is ever sent, to Google or to GoatCounter
const TEXT=2; // the number of the text of "Yes" under "what exactly?". More is counted after a yes than it says: change that text and this number, and who said yes to the old one is asked again
const GOAT='https://nigelmarshal.goatcounter.com/count'; // "nigelmarshal" is the site code of the account at goatcounter.com: another code goes here
const OUT='goatcounter-refused'; // in localStorage while GoatCounter is refused, without an end date
const CLICKS=['email_open','email_write','email_copy','profile_click','cv_watch','cv_download']; // what GoatCounter gets of all that is tracked, by name only

/* The answer: {yes, at, text}, or null while there is none. Kept in localStorage, not in a cookie; when that is not available it holds for this page only. */
const read=()=>{try{const a=JSON.parse(localStorage.getItem(KEY));return typeof a?.yes==='boolean'&&Math.abs(Date.now()-a.at)<DAYS*864e5&&(!a.yes||a.text===TEXT)?a:null}catch{return null}};
const keep=a=>{answer=a;try{a?localStorage.setItem(KEY,JSON.stringify(a)):localStorage.removeItem(KEY)}catch{}};
let answer=read();

/* GoatCounter: one page view and the CLICKS, whatever the answer to the question. Not with its own count.js: that sends all that stands behind the ? of an address too, and breaks when localStorage is not available. goatcounter.com/help/pixel tells what may be sent. */
let refused=false,kept=true,viewed=false; // kept: localStorage took the last word on this; if not, it holds for this page only. viewed: the page view is sent
const readRefusal=()=>{if(kept)try{refused=localStorage.getItem(OUT)!==null}catch{}return refused};
const refuse=on=>{refused=on;try{on?localStorage.setItem(OUT,'1'):localStorage.removeItem(OUT);kept=true}catch{kept=false}};
const tell=fields=>{
  if(!real||readRefusal())return false; // read each time: another tab may have refused it meanwhile
  if(navigator.webdriver)fields.b=153; // a robot: GoatCounter leaves it out
  fetch(GOAT+'?'+new URLSearchParams(fields),{mode:'no-cors',credentials:'omit',cache:'no-store',keepalive:true}).catch(()=>{});
  return true;
};
const view=()=>{if(!viewed)viewed=tell({p:'/',r:document.referrer.split(/[?#]/)[0],s:screen.width})};
const viewOnceSeen=()=>{if(!document.hidden)view()}; // opened in a tab behind another one, it is no visit until somebody looks at it
document.addEventListener('visibilitychange',view); // now looked at, or left before the moment below: looked at until now
const countClick=(name,network)=>{if(CLICKS.includes(name)){view();tell({p:network?name+'_'+network:name,e:true})}};
const onceThere=what=>document.readyState==='complete'?what():addEventListener('load',what);
const soon=what=>onceThere(()=>window.requestIdleCallback?requestIdleCallback(what,{timeout:3000}):setTimeout(what,800)); // after the page is there, when the browser has a moment
onceThere(()=>setTimeout(viewOnceSeen,2000)); // the card has landed by then: the way to another server is not taken while it is still coming in

/* Google Analytics. */
let ready=false,asked=false; // the queue is set up; the script is asked for
function gtag(){window.dataLayer.push(arguments)}
const start=()=>{
  window['ga-disable-'+ID]=false;
  if(ready)return;
  ready=true;
  if(!real)return;
  window.dataLayer=window.dataLayer||[];
  gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  gtag('js',new Date());
  gtag('config',ID,{allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:DAYS*86400,cookie_update:false}); // this sends the page view
};
const load=()=>{
  if(!real||asked||!answer?.yes)return;
  asked=true;const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(s);
};
// Google's cookies, for each domain they can stand on: this host, and each one above it, with and without the dot.
const wipe=()=>{
  const at=location.hostname.split('.'),on=[''];for(let i=0;i<at.length-1;i++){const d=at.slice(i).join('.');on.push(';domain='+d,';domain=.'+d)}
  for(const c of document.cookie.split('; ')){const n=c.split('=')[0];if(/^_ga(_|$)/.test(n))for(const d of on)document.cookie=n+'=;path=/;max-age=0'+d}
};
const stop=()=>{window['ga-disable-'+ID]=true;window.measureFrom?.(Infinity);wipe()};
const begin=()=>{start();window.measureFrom?.(performance.now());load()}; // a yes in this visit: measure.js counts from now on
window.track=(name,fields={})=>{countClick(name,fields.network);if(!real||!answer?.yes)return;gtag('event',name,fields);load()}; // to Google, before a yes: not kept, so it cannot be sent later. The script is asked for at once: the page may be left soon

if(answer?.yes){start();window.measureFrom?.(0);soon(load)} // said yes on an earlier visit
else stop(); // also clears what the old site or an answer that ran out left behind
const readAgain=()=>{answer=read();answer?.yes?begin():stop()};
const refusalAgain=()=>{showRefusal();viewOnceSeen()}; // no longer refused: this page counts too
addEventListener('storage',e=>{if(e.key===KEY||e.key===null)readAgain();if(e.key===OUT||e.key===null)refusalAgain()}); // answered in another tab
addEventListener('pageshow',e=>{if(e.persisted){readAgain();refusalAgain()}}); // the back button brought this page back as it was: a page that is put away hears nothing of an answer given meanwhile

/* The question. A cookie sticker lies on the front of the card, on the line of "turn over"; pressed, it unfolds a slip of paper under the card. The back has a link to the same paper. */
const COOKIE='<svg viewBox="0 0 100 100" aria-hidden="true"><path class="edge" d="M66 15.600A38 38 0 1 0 87.900 46.700A9.500 9.500 0 0 1 73.500 42A9.500 9.500 0 0 1 62.500 30.500A9.500 9.500 0 0 1 66 15.600Z"/><path class="dough" d="M66 15.600A38 38 0 1 0 87.900 46.700A9.500 9.500 0 0 1 73.500 42A9.500 9.500 0 0 1 62.500 30.500A9.500 9.500 0 0 1 66 15.600Z"/><path class="lit" d="M22 47C23 35 31 25 43 21.500"/><path class="chip" d="M41 31c4-2 8 0 8 4s-4 6-8 4-4-6 0-8ZM29 51c3-3 8-2 9 2s-3 7-7 6-5-5-2-8ZM56 48c4-2 9 1 8 5s-6 6-9 3-3-6 1-8ZM45 67c3-3 8-1 8 3s-5 6-8 4-3-5 0-7ZM68 64c3-2 7 0 7 3s-4 5-7 4-3-5 0-7Z"/></svg>';
const card=$('card'),desk=document.querySelector('.desk'),stack=document.querySelector('.stack'),link=$('cookies'),still=matchMedia('(prefers-reduced-motion: reduce)');
const box=document.createElement('section');box.className='question';box.id='ask';box.tabIndex=-1;box.hidden=true;box.setAttribute('aria-label','Cookies');
box.innerHTML=`<div class="paper" id="ask-paper">
  <h2>May I count you with Google Analytics cookies?</h2>
  <p class="why">I’d see what people do on this page, and for how long.</p>
  <div class="answers"><button type="button" data-yes="1" aria-pressed="false">yes</button><button type="button" data-yes="" aria-pressed="false">no</button></div>
  <button class="plain" id="ask-more" type="button" aria-expanded="false" aria-controls="ask-all">what exactly?</button>
  <div class="all" id="ask-all" hidden>
    <p><b>Yes:</b> Google Analytics puts cookies in your browser, for six months. I see the page you came from, your kind of browser and device, roughly where you are and what you press: this yes, email, website, GitHub, LinkedIn, the CV and the links in it, the card, the owl, the cat. Also how long the CV and the back of the card are open, how far you watch and read the CV, if it is slow or fails, how fast the page is and errors on it. Google keeps that for 14 months.</p>
    <p><b>No:</b> nothing of Google is loaded.</p>
    <p>Your browser keeps the answer for six months, then I ask again. To change it: “cookies” on the back of the card.</p>
    <p><b>Yes or no:</b> GoatCounter counts each visit, without cookies: the page you came from, roughly where you are, your kind of browser and device, how wide your screen is, and clicks on the CV, email, GitHub and LinkedIn. It knows you until eight hours after your last visit or click, so as not to count you twice. I see totals, not who did what.</p>
    <p class="goat"><span id="goat-now"></span><button class="plain" id="goat" type="button"></button></p>
  </div>
  <p class="now" id="ask-now"></p>
</div>`;
stack.append(box);
const biscuit=document.createElement('button');biscuit.className='biscuit';biscuit.id='biscuit';biscuit.type='button';biscuit.hidden=true;biscuit.setAttribute('aria-expanded',false);biscuit.setAttribute('aria-controls','ask');biscuit.setAttribute('aria-label','cookies? May I count you with Google Analytics');
biscuit.innerHTML=COOKIE+'<span>cookies?</span>';$('turn').before(biscuit);
const more=$('ask-more'),answers=[...box.querySelectorAll('[data-yes]')];
let opener=null,leaving=null;

// The page gets longer when the paper needs room under the card. The card stays where it is: the desk grows by the same amount in its padding.
let extra=0;
const fit=()=>{
  const low=box.hidden?0:Math.max(...[...box.children].filter(e=>e.offsetHeight).map(e=>e.offsetTop+e.offsetHeight));
  extra=low?Math.max(0,Math.ceil(stack.offsetTop+box.offsetTop+low+14-(desk.offsetTop+desk.offsetHeight-extra))):0;
  desk.style.setProperty('--more',extra+'px');desk.classList.toggle('longer',extra>0);
};
addEventListener('resize',fit);
const mark=()=>{for(const b of answers)b.setAttribute('aria-pressed',!!answer&&!!b.dataset.yes===answer.yes);
  $('ask-now').textContent=answer?`Your answer now: ${answer.yes?'yes':'no'}, since ${new Date(answer.at).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}.`:'';$('ask-now').hidden=!answer;showRefusal()};
let shown=false; // what the button says now
const showRefusal=()=>{const out=shown=readRefusal();$('goat-now').textContent=out?`GoatCounter does not count you ${kept?'in this browser':'until you leave this page'}.`:'';$('goat').textContent=out?'count me with GoatCounter again':'don’t count me with GoatCounter'};
const all=on=>{$('ask-all').hidden=!on;more.setAttribute('aria-expanded',on)};
const seen=()=>box.scrollIntoView({block:'nearest',behavior:still.matches?'auto':'smooth'});
// by: what opened it, the sticker or the link on the back. The focus goes there again when the paper is put away.
const unfold=by=>{leaving?.cancel();leaving=null;opener=by;mark();all(false);box.hidden=false;biscuit.setAttribute('aria-expanded',true);fit();box.focus({preventScroll:true});seen()};
const away=()=>{
  biscuit.setAttribute('aria-expanded',false);
  const back=card.classList.contains('turned');
  if(box.contains(document.activeElement))(back?$(opener===link?'cookies':'turn-back'):opener===biscuit&&!answer?biscuit:$('turn')).focus({preventScroll:true}); // never to the start of the page
  opener=null;const end=()=>{leaving=null;box.hidden=true;if(answer)biscuit.hidden=true;fit()};
  if(still.matches)return end();
  if(answer&&!biscuit.hidden)biscuit.animate([{},{scale:.6,opacity:0}],{duration:300,delay:500,easing:'ease-in',fill:'forwards'}).onfinish=e=>{biscuit.hidden=true;e.target.cancel()};
  leaving=box.animate([{},{offset:answer?.6:0,translate:0,opacity:1,easing:'ease-in'},{translate:'0 46px',opacity:0}],{duration:answer?800:320});leaving.onfinish=end;
};
const say=t=>{const n=$('news');n.textContent=t;setTimeout(()=>{if(n.textContent===t)n.textContent=''},5000)};

for(const b of answers)b.onclick=()=>{
  const yes=!!b.dataset.yes,before=answer?.yes;keep({yes,at:Date.now(),text:TEXT});mark();
  if(yes)begin();else stop();
  if(yes&&!before)window.track('cookies_yes',{from:opener===link?'back':'card'});
  say(`${yes?'Yes: Google Analytics is on.':'No: Google Analytics is off.'} You can change it on the back of the card.`);away();
};
$('goat').onclick=()=>{refuse(!shown);showRefusal();fit();say(refused?$('goat-now').textContent:'GoatCounter counts you again.');view()};
more.onclick=()=>{all($('ask-all').hidden);fit();if(!$('ask-all').hidden)seen()};
biscuit.onclick=()=>box.hidden||leaving?unfold(biscuit):away();
link.onclick=()=>unfold(link);
addEventListener('keydown',e=>{if(e.key!=='Escape'||box.hidden||leaving||!(box.contains(document.activeElement)||document.activeElement===biscuit))return;e.stopImmediatePropagation();away()},true); // put away without an answer: that means no, and the sticker stays
// The sticker waits for its styles, then until the card has landed and ".com" is unfolded; at the latest 7 s. Not while the CV is open.
const css=document.createElement('link');css.rel='stylesheet';css.href=document.currentScript.src.replace(/[^/]*$/,'')+'consent.css';
css.onload=()=>{
  link.hidden=false;if(answer)return;
  const t0=performance.now(),com=document.querySelector('.com .flat');
  (function wait(){const t=performance.now()-t0;
    if(answer||!biscuit.hidden||!box.hidden)return;
    if($('cv').open||(!still.matches&&(t<2300||(t<7000&&getComputedStyle(com).visibility!=='visible'))))return setTimeout(wait,150);
    biscuit.hidden=false;say('There is a question about cookies on the card.')})();
};
document.head.append(css);
})();
