/**
 * Two small page-wide motion behaviours, set up before first paint in <head>
 * (no React, so they work on every page, hydrated or not):
 *
 * 1. Card tilt. Any element with `data-tilt` leans a few degrees toward the
 *    pointer while hovered, with a soft light that follows it. `data-tilt="1"`
 *    sets the maximum angle in degrees (default 3). Fine pointers only, off
 *    under reduced motion. The transform and light live in globals.css.
 *
 * 2. Linked page transitions. Cross-document view transitions (Chrome 126+,
 *    Safari 18.2+; other browsers just navigate). When you open a card marked
 *    `data-vt`, its image and title morph into the new page's hero: the
 *    element marked `data-vt-hero="media"` and the page's first h1. Going back
 *    reverses it. Names are set only for the one card involved, so a page can
 *    hold many cards without duplicate names.
 */
export function MotionInit() {
  const script = `(function(){try{
  var d=document, reduce=matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Tilt ---------- */
  var fine=matchMedia('(hover: hover) and (pointer: fine)');
  var cur=null, raf=0, px=0, py=0;
  function glare(el){
    if(!el.querySelector(':scope > .tilt-glare')){
      var g=d.createElement('span'); g.className='tilt-glare'; g.setAttribute('aria-hidden','true'); el.appendChild(g);
    }
  }
  function apply(){
    raf=0; if(!cur) return;
    var r=cur.getBoundingClientRect(), max=parseFloat(cur.getAttribute('data-tilt'))||3;
    var x=(px-r.left)/r.width, y=(py-r.top)/r.height;
    x=Math.min(1,Math.max(0,x)); y=Math.min(1,Math.max(0,y));
    /* Smoothstep the offset so the lean eases in from the centre. */
    var sx=(x-.5)*2, sy=(y-.5)*2;
    cur.style.setProperty('--tilt-rx',(-sy*max).toFixed(2)+'deg');
    cur.style.setProperty('--tilt-ry',(sx*max).toFixed(2)+'deg');
    cur.style.setProperty('--glare-x',(x*100).toFixed(1)+'%');
    cur.style.setProperty('--glare-y',(y*100).toFixed(1)+'%');
  }
  function leave(el){
    el.removeAttribute('data-tilting');
    el.style.setProperty('--tilt-rx','0deg'); el.style.setProperty('--tilt-ry','0deg');
  }
  d.addEventListener('pointerover',function(e){
    if(!fine.matches||reduce.matches||e.pointerType!=='mouse') return;
    var el=e.target.closest&&e.target.closest('[data-tilt]');
    if(el===cur) return;
    if(cur) leave(cur);
    cur=el; if(!el) return;
    glare(el); el.setAttribute('data-tilting','');
  },{passive:true});
  d.addEventListener('pointermove',function(e){
    if(!cur) return; px=e.clientX; py=e.clientY; if(!raf) raf=requestAnimationFrame(apply);
  },{passive:true});
  d.addEventListener('pointerout',function(e){
    if(cur&&(!e.relatedTarget||!cur.contains(e.relatedTarget))){ leave(cur); cur=null; }
  },{passive:true});

  /* ---------- 2. Linked page transitions ---------- */
  var last=null;
  d.addEventListener('click',function(e){ last=e.target.closest&&e.target.closest('a[data-vt]'); },true);
  function path(u){ try{ return new URL(u,location.href).pathname.replace(/\\/?$/,'/'); }catch(_){ return ''; } }
  function visible(el){ var r=el.getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight&&r.width>0; }
  /* The card linking to p: the one just clicked, else the first on screen.
     Returns false when cards to p exist but none is on screen (no morph). */
  function card(p){
    if(last&&path(last.href)===p) return last;
    var all=d.querySelectorAll('a[data-vt]'), any=false;
    for(var i=0;i<all.length;i++){ if(path(all[i].href)===p){ any=true; if(visible(all[i])) return all[i]; } }
    return any?false:null;
  }
  function parts(p){
    var c=card(p), m, t;
    if(c===false) return [];
    if(c){
      m=c.hasAttribute('data-vt-media')?c:(c.querySelector('[data-vt-media]')||c.querySelector('img,video'));
      t=c.querySelector('[data-vt-title]')||c.querySelector('h1,h2,h3');
    }else{
      m=d.querySelector('[data-vt-hero="media"]');
      t=d.querySelector('main h1');
    }
    var out=[];
    if(m&&visible(m)){ m.style.viewTransitionName='vt-media'; out.push(m); }
    if(t&&visible(t)){ t.style.viewTransitionName='vt-title'; out.push(t); }
    return out;
  }
  function clear(els){ els.forEach(function(el){ el.style.viewTransitionName=''; }); }
  addEventListener('pageswap',function(e){
    if(!e.viewTransition||!e.activation||!e.activation.entry) return;
    var els=parts(path(e.activation.entry.url));
    e.viewTransition.finished.finally(function(){ clear(els); });
  });
  addEventListener('pagereveal',function(e){
    if(!e.viewTransition) return;
    var from=window.navigation&&navigation.activation&&navigation.activation.from;
    var els=parts(from?path(from.url):'');
    e.viewTransition.finished.finally(function(){ clear(els); });
  });
}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
