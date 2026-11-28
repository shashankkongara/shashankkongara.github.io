/* shashankkongara.com - motion, interaction and keyboard layer.
   Requires: js/lenis.min.js loaded before this script (optional - degrades to native scroll).
   Pairs with the <head> boot snippet that adds .js / .motion to <html> before first paint and
   removes them again (static, fully visible page) if this script never sets window.__skReady. */
(function(){
  'use strict';
  var root=document.documentElement, win=window;
  var reduce=win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=win.matchMedia('(hover: hover) and (pointer: fine)').matches;
  // If the head failsafe already fired (this script arrived very late), stay static rather than re-hiding content.
  var motion=!reduce && !win.__skFailsafe;
  root.classList.add('js');
  if(motion) root.classList.add('motion'); else root.classList.remove('motion');

  var EASE_IO=function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}; // easeInOutCubic for programmatic scrolls
  function clamp(v,a,b){return v<a?a:v>b?b:v}
  function damp(a,b,k,dt){return a+(b-a)*(1-Math.exp(-k*dt))}

  /* ---------- hero query intro ---------- */
  var hero=document.querySelector('.hero'), q=document.getElementById('q'), meta=document.getElementById('qmeta');
  var consoleEl=document.querySelector('.console');
  var parts=[['kw','SELECT'],['',' name, role, experience, stack '],['kw','FROM'],['',' analysts '],['kw','WHERE'],['',' name = '],['str',"'Shashank Kongara'"],['',';']];
  var total=parts.reduce(function(a,p){return a+p[1].length},0);
  var staticCaret=consoleEl&&consoleEl.querySelector(':scope > .caret');
  if(staticCaret) staticCaret.remove();
  function wrap(c,t){return c?'<span class="'+c+'">'+t+'</span>':t}
  // typed text + caret + invisible remainder: the line box never changes height while typing (no layout shift)
  function render(n){
    var typed='',ghost='',left=n;
    for(var i=0;i<parts.length;i++){var s=parts[i][1],a=s.slice(0,Math.max(0,left));left-=a.length;if(a)typed+=wrap(parts[i][0],a);if(a.length<s.length)ghost+=wrap(parts[i][0],s.slice(a.length))}
    q.innerHTML=typed+'<span class="caret"></span>'+(ghost?'<span class="ghost">'+ghost+'</span>':'');
  }
  var heroIsDone=false;
  function heroDone(){
    if(heroIsDone)return; heroIsDone=true;
    render(total); consoleEl.classList.remove('typing'); meta.classList.add('on');
    hero.classList.add('boot','ready');
    try{sessionStorage.setItem('sk-intro','1')}catch(e){}
  }
  var seen=false; try{seen=!!sessionStorage.getItem('sk-intro')}catch(e){}
  if(!motion || seen || location.hash.length>1 || win.scrollY>40){
    // repeat visit / deep link / restored scroll: no typing, just the reveal
    render(total);
    requestAnimationFrame(function(){requestAnimationFrame(heroDone)});
  }else{
    // per-character schedule: quick keystrokes, short beats after keywords
    var sched=[],acc=0;
    parts.forEach(function(p){for(var k=0;k<p[1].length;k++){acc+=14;sched.push(acc)}if(p[0]==='kw')acc+=90;if(p[0]==='str')acc+=60});
    var START=280,n=0,t0=0;
    render(0); consoleEl.classList.add('typing');
    requestAnimationFrame(function(){hero.classList.add('boot')}); // portrait starts fading in while the query types
    // faster LCP: the name, result rows and lede rise while the query is still typing;
    // "1 row returned" lands when typing ends (heroDone)
    setTimeout(function(){hero.classList.add('boot','ready')},450);
    (function type(t){
      if(heroIsDone)return;
      if(!t0)t0=t;
      var el=t-t0-START, m=n; while(m<total&&sched[m]<=el)m++;
      if(m!==n){n=m;render(n)}
      if(n<total)requestAnimationFrame(type); else setTimeout(heroDone,140);
    })(performance.now());
    // user scrolls or presses a key mid-intro: finish immediately
    ['wheel','touchstart','keydown'].forEach(function(ev){win.addEventListener(ev,heroDone,{once:true,passive:true})});
  }

  /* ---------- smooth scrolling (Lenis) ---------- */
  var lenis=null;
  if(motion && win.Lenis){
    try{
      lenis=new Lenis({
        lerp:.09,
        wheelMultiplier:1,
        syncTouch:false,               // native touch scrolling on phones
        autoRaf:false,                 // driven by the single loop below
        // anchor clicks: time-based in-out curve (no 200px first-frame lurch); landing offset handled by CSS scroll-margin
        anchors:{duration:1.1,easing:EASE_IO}
      });
      win.__lenis=lenis;
    }catch(e){lenis=null}
  }

  /* ---------- nav: menu, hide on scroll down ---------- */
  var nav=document.getElementById('nav'), mb=nav.querySelector('.menu-btn'), navHidden=false;
  function setNavHidden(h){if(h!==navHidden){navHidden=h;nav.classList.toggle('hide',h)}}
  function closeMenu(){nav.classList.remove('open');mb.setAttribute('aria-expanded','false');mb.textContent='Menu'}
  document.addEventListener('pointerdown',function(e){if(nav.classList.contains('open')&&!nav.contains(e.target))closeMenu()});
  mb.addEventListener('click',function(){var o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.textContent=o?'Close':'Menu';if(o)setNavHidden(false)});
  nav.querySelectorAll('#menu a').forEach(function(a){a.addEventListener('click',closeMenu)});
  // Escape closes the menu and returns focus to the button; tabbing out of the header closes it
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();mb.focus()}});
  nav.addEventListener('focusout',function(e){if(nav.classList.contains('open')&&e.relatedTarget&&!nav.contains(e.relatedTarget))closeMenu()});
  // in-page links move keyboard focus to their target (Lenis scrolls; menu links vanish when it closes)
  document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(){
    var t=a.hash.length>1&&document.getElementById(a.hash.slice(1)); if(!t)return;
    if(!t.hasAttribute('tabindex'))t.setAttribute('tabindex','-1');
    t.focus({preventScroll:true});
  })});

  /* ---------- cached layout (read once, reused every frame) ---------- */
  var progress=document.getElementById('progress');
  var rows=document.querySelectorAll('.name .row'), portrait=document.getElementById('portrait');
  var lineage=document.getElementById('lineage'), flow=document.getElementById('flow');
  var jobs=lineage?[].slice.call(lineage.querySelectorAll('.job')):[];
  var flowHead=null;
  if(lineage&&flow){flowHead=document.createElement('li');flowHead.className='flow-head';flowHead.setAttribute('aria-hidden','true');flow.after(flowHead)}
  var L={vh:0,max:1,heroH:1,linTop:0,linH:0,flowMax:1,jobTops:[]};
  var dirty=true, forceScroll=true;
  function measure(){
    dirty=false;
    var sy=win.scrollY;
    L.vh=win.innerHeight;
    L.max=Math.max(1,root.scrollHeight-L.vh);
    L.heroH=hero.offsetHeight;
    if(lineage){
      var lr=lineage.getBoundingClientRect();
      L.linTop=lr.top+sy; L.linH=lr.height; L.flowMax=Math.max(1,lr.height-48);
      L.jobTops=jobs.map(function(j){return j.offsetTop}); // offsetTop ignores the .rv translate
    }
    measureTicker();
    forceScroll=true;
  }
  if('ResizeObserver' in win){new ResizeObserver(function(){dirty=true}).observe(document.body)}
  win.addEventListener('resize',function(){dirty=true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){dirty=true});
  win.addEventListener('load',function(){dirty=true});

  /* ---------- scroll-linked effects (writes only; no layout reads) ---------- */
  var wide=win.matchMedia('(min-width: 901px)');
  if(wide.addEventListener)wide.addEventListener('change',function(){heroApplied=-1;dirty=true});
  var lastY=-1, heroApplied=-1, lit=jobs.map(function(){return false}), headOn=null, scrollV=0;
  function onScroll(y,dt){
    var d=lastY<0?0:y-lastY;
    scrollV=dt>0?d/dt:0;
    progress.style.transform='scaleX('+clamp(y/L.max,0,1)+')';
    if(nav.classList.contains('open')){ if(Math.abs(d)>2)closeMenu(); } else { if(d>4&&y>160)setNavHidden(true); else if(d<-4||y<=160)setNavHidden(false); }
    lastY=y;
    if(!motion)return;
    // hero: only while it is on screen (plus one final write)
    var hp=clamp(y/L.heroH,0,1);
    if(hp<1||heroApplied!==1){
      heroApplied=hp;
      if(rows[1]){rows[0].style.transform='translate3d('+(-hp*9)+'vw,0,0)';rows[1].style.transform='translate3d('+(hp*6)+'vw,0,0)'}
      // parallax only on wide layouts; on phones/tablets the photo sits in flow behind the name
      if(portrait)portrait.style.transform=wide.matches?'translate3d(0,'+(Math.min(y,L.heroH)*.18).toFixed(2)+'px,0)':'';
      if(consoleEl)consoleEl.style.opacity=String(clamp(1-hp*1.6,0,1));
    }
    // timeline data flow: compositor-only scaleY instead of animating height
    if(lineage){
      var mid=L.vh*.6, top=L.linTop-y;
      var f=clamp(mid-top-32,0,L.flowMax);
      flow.style.transform='translateX(-50%) scaleY('+(f/L.flowMax).toFixed(4)+')';
      if(flowHead){
        flowHead.style.transform='translate3d(-50%,'+f.toFixed(1)+'px,0)';
        var on=f>24&&f<L.flowMax-1; if(on!==headOn){headOn=on;flowHead.classList.toggle('on',on)}
      }
      for(var i=0;i<jobs.length;i++){var l=top+L.jobTops[i]+44<mid;if(l!==lit[i]){lit[i]=l;jobs[i].classList.toggle('lit',l)}}
    }
    if(y>=L.max-2)flushReveals();
  }

  /* ---------- skills ticker: time-based, font-safe, gap-free, pauses off screen ---------- */
  var ticker=document.getElementById('ticker');
  var tk={x:0,v:0,dir:1,w:0,hover:false,visible:true,paused:false};
  // WCAG 2.2.2: pause control (the button is only shown when motion is on)
  var tp=document.querySelector('.tick-pause');
  if(tp)tp.addEventListener('click',function(){tk.paused=!tk.paused;tk.v=0;tp.setAttribute('aria-pressed',String(tk.paused))});
  function measureTicker(){
    if(!ticker)return;
    var set=ticker.firstElementChild; tk.w=set.getBoundingClientRect().width; // fractional width, after webfonts
    if(!tk.w)return;
    var need=1+Math.ceil(win.innerWidth/tk.w); // enough copies that the strip never shows a gap (ultra-wide screens)
    while(ticker.children.length<need){var c=set.cloneNode(true);c.setAttribute('aria-hidden','true');ticker.appendChild(c)}
    tk.x=tk.x%tk.w;
  }
  if(ticker&&motion){
    var tbox=ticker.parentElement;
    tbox.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')tk.hover=true});
    tbox.addEventListener('pointerleave',function(){tk.hover=false});
    if('IntersectionObserver' in win)new IntersectionObserver(function(es){tk.visible=es[0].isIntersecting}).observe(tbox);
  }
  function tickerStep(dt){
    if(!ticker||!motion||!tk.w||tk.paused)return;
    if(scrollV>0)tk.dir=1; else if(scrollV<0)tk.dir=-1;
    var boost=Math.min(720,Math.abs(scrollV)*.35);           // px/s added by scroll speed
    var target=tk.dir*((tk.hover?15:36)+boost);               // px/s
    tk.v=damp(tk.v,target,Math.abs(target)>Math.abs(tk.v)?8:2.5,dt); // quick attack, slow glide back; reversals ease through zero
    if(!tk.visible)return;
    tk.x-=tk.v*dt;
    while(tk.x<=-tk.w)tk.x+=tk.w; while(tk.x>0)tk.x-=tk.w;
    ticker.style.transform='translate3d('+tk.x.toFixed(2)+'px,0,0)';
  }

  /* ---------- hero data-grid spotlight (fine pointers only) ---------- */
  var spot=null, sp={x:0,y:0,tx:0,ty:0,active:false,init:false};
  if(fine&&motion){
    spot=document.createElement('div');spot.className='hero-spot';spot.setAttribute('aria-hidden','true');
    spot.innerHTML='<div></div>';hero.insertBefore(spot,hero.firstChild);
    var spotIn=spot.firstChild;
    hero.addEventListener('pointermove',function(e){
      if(e.pointerType!=='mouse')return;
      var r=hero.getBoundingClientRect(); sp.tx=e.clientX-r.left; sp.ty=e.clientY-r.top;
      if(!sp.init){sp.x=sp.tx;sp.y=sp.ty;sp.init=true}
      if(!sp.active){sp.active=true;spot.classList.add('on')}
    });
    hero.addEventListener('pointerleave',function(){sp.active=false;spot.classList.remove('on')});
  }
  function spotStep(dt){
    if(!spot||!sp.init)return;
    if(Math.abs(sp.tx-sp.x)<.1&&Math.abs(sp.ty-sp.y)<.1)return;
    sp.x=damp(sp.x,sp.tx,7,dt); sp.y=damp(sp.y,sp.ty,7,dt);
    var x=sp.x-260,y=sp.y-260;
    spot.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';
    spotIn.style.transform='translate3d('+(-x).toFixed(1)+'px,'+(-y).toFixed(1)+'px,0)'; // grid stays locked to the page grid
  }

  /* ---------- the one loop ---------- */
  var lastT=0;
  function frame(t){
    if(lenis)lenis.raf(t);
    var dt=lastT?Math.min(.05,(t-lastT)/1000):1/60; lastT=t;
    if(dirty)measure();
    var y=lenis?lenis.scroll:win.scrollY;
    if(y!==lastY||forceScroll){forceScroll=false;onScroll(y,dt)}else scrollV=0;
    tickerStep(dt); spotStep(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- reveals ---------- */
  document.querySelectorAll('section h2').forEach(function(h){if(!h.querySelector('.h2i'))h.innerHTML='<span class="h2i">'+h.innerHTML+'</span>';h.classList.add('split')});
  document.querySelectorAll('.ledger tbody,.lineage,.projects,.stack,.cols').forEach(function(g){
    var k=0;g.querySelectorAll(':scope > .rv, :scope > tr').forEach(function(el){el.style.setProperty('--i',Math.min(k++,6))});
  });
  var ledger=document.getElementById('ledger');
  var targets=[].slice.call(document.querySelectorAll('.rv, h2.split, .head, #ledger'));
  var io=null;
  function countUp(el,delay){
    var end=+el.dataset.count, pre=el.dataset.prefix||'', suf=el.dataset.suffix||'', t0=null;
    // lock the cell to its final width so the table does not re-layout on every digit change
    el.style.minWidth=Math.ceil(el.getBoundingClientRect().width)+'px';
    el.textContent=pre+'0'+suf;
    setTimeout(function(){requestAnimationFrame(function step(t){
      if(!t0)t0=t; var p=Math.min(1,(t-t0)/1300), e=p===1?1:1-Math.pow(2,-10*p);
      el.textContent=pre+Math.round(end*e)+suf; if(p<1)requestAnimationFrame(step);
    })},delay);
  }
  function reveal(el){
    if(el===ledger){el.classList.add('in-view');el.querySelectorAll('[data-count]').forEach(function(c){var tr=c.closest('tr');countUp(c,150+(+(tr&&tr.style.getPropertyValue('--i'))||0)*80)})}
    else el.classList.add('in');
    if(io)io.unobserve(el);
  }
  function flushReveals(){targets.forEach(function(t){if(!t.classList.contains('in')&&!t.classList.contains('in-view'))reveal(t)})}
  if(!motion||!('IntersectionObserver' in win)){targets.forEach(function(t){t.classList.add('in','in-view')})}
  else{
    io=new IntersectionObserver(function(es){es.forEach(function(e){
      // reveal on entry, and also anything already above the viewport (deep links / restored scroll)
      if(e.isIntersecting||e.boundingClientRect.bottom<0)reveal(e.target);
    })},{threshold:0,rootMargin:'0px 0px -10% 0px'});
    targets.forEach(function(t){io.observe(t)});
  }

  /* ---------- expanders (experience + projects) ---------- */
  document.querySelectorAll('.toggle,.proj-row').forEach(function(b){
    var d=document.getElementById(b.getAttribute('aria-controls'));
    b.addEventListener('click',function(){
      var o=b.getAttribute('aria-expanded')==='true';
      b.setAttribute('aria-expanded',String(!o)); d.classList.toggle('open',!o);
      if(b.classList.contains('toggle'))b.firstChild.nodeValue=o?'Show details ':'Hide details ';
      dirty=true;
    });
    // keep Lenis' scroll limit exact the moment the height animation ends (its own observer is debounced 250ms)
    d.addEventListener('transitionend',function(e){if(e.target===d&&e.propertyName==='grid-template-rows'){dirty=true;if(lenis)lenis.resize()}});
  });

  /* ---------- project rows: fill wipes in from the edge the cursor entered ---------- */
  if(fine&&motion){
    document.querySelectorAll('.proj-row').forEach(function(row){
      function edge(e){var r=row.getBoundingClientRect();row.style.setProperty('--wo',e.clientY<r.top+r.height/2?'0%':'100%')}
      row.addEventListener('pointerenter',edge);
      row.addEventListener('pointerleave',edge);
    });
  }

  /* ---------- magnetic buttons ---------- */
  if(fine&&motion){
    document.querySelectorAll('.mag').forEach(function(el){
      var base=null, at=0;
      function rest(){ // untransformed rect: subtract the current (possibly mid-transition) translation
        var r=el.getBoundingClientRect(), m=new DOMMatrixReadOnly(getComputedStyle(el).transform);
        base={l:r.left-m.m41,t:r.top-m.m42,w:r.width,h:r.height}; at=lastY;
      }
      el.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')rest()});
      el.addEventListener('pointermove',function(e){
        if(e.pointerType!=='mouse')return;
        if(!base||at!==lastY)rest();
        var x=clamp((e.clientX-base.l-base.w/2)*.25,-10,10), y=clamp((e.clientY-base.t-base.h/2)*.35,-10,10);
        el.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';
      });
      el.addEventListener('pointerleave',function(){el.style.transform='';base=null});
    });
  }

  document.getElementById('yr').textContent=new Date().getFullYear();
  win.__skReady=true;
})();
