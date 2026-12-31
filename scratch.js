/* A real alpha-mask canvas. Only erased pixels count towards the reveal. */
export function scratchedFraction(image, stride = 6) {
  let clear = 0, total = 0;
  for (let y = 0; y < image.height; y += stride) {
    for (let x = 0; x < image.width; x += stride) {
      total += 1;
      if (image.data[(y * image.width + x) * 4 + 3] < 64) clear += 1;
    }
  }
  return total ? clear / total : 0;
}

export function mountScratch(canvas, { onReveal, onProgress = () => {} }) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0, height = 0, active = null, last = null, distance = 0;
  let revealed = false, destroyed = false, lastSample = 0;
  let keyboard = { x: 0, y: 0 };

  function paint() {
    ctx.globalCompositeOperation = "source-over";
    const foil = ctx.createLinearGradient(0, height, width, 0);
    [[0,"#c5cbdf"],[.18,"#e9ecf5"],[.4,"#cdd5ed"],[.56,"#f7f8fc"],[.7,"#d9d7ed"],[1,"#c2cce1"]].forEach(([at,color]) => foil.addColorStop(at,color));
    ctx.fillStyle = foil; ctx.fillRect(0,0,width,height);
    const bloom = ctx.createRadialGradient(width*.28,height*.22,0,width*.28,height*.22,width*.9);
    bloom.addColorStop(0,"rgba(255,255,255,.95)"); bloom.addColorStop(.5,"rgba(255,255,255,.03)"); bloom.addColorStop(1,"rgba(156,165,200,.18)");
    ctx.fillStyle=bloom; ctx.fillRect(0,0,width,height);
    ctx.save(); ctx.translate(width*.56,height*.24); ctx.rotate(-.43);
    for (let i=0;i<3;i++) {
      ctx.strokeStyle=i===1?"rgba(255,255,255,.75)":"rgba(135,151,191,.17)";
      ctx.lineWidth=i===1?1.5:1; ctx.beginPath(); ctx.ellipse(0,0,width*.28+i*9,height*.09+i*7,0,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle="rgba(255,255,255,.65)"; ctx.lineWidth=1;
    ctx.strokeRect(13.5,13.5,width-27,height-27);
    ctx.fillStyle="#69718d"; ctx.textAlign="center";
    ctx.font="500 10px -apple-system, Segoe UI, sans-serif";
    ctx.fillText("ТВОЙ МАЛЕНЬКИЙ СЕКРЕТ",width/2,height*.16);
    ctx.font=`500 ${Math.min(33,width*.098)}px -apple-system, Segoe UI, sans-serif`;
    ctx.fillStyle="#424b6a"; ctx.fillText("Сотри,",width/2,height*.53);
    ctx.fillText("чтобы начать",width/2,height*.53+39);
    ctx.font="400 11px -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle="#76809a"; ctx.fillText("проведи пальцем по поверхности",width/2,height*.83);
  }

  function resize() {
    if (destroyed || revealed) return;
    const rect=canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || (Math.round(rect.width)===width && Math.round(rect.height)===height)) return;
    let snapshot;
    if (width && height) {
      snapshot=document.createElement("canvas"); snapshot.width=canvas.width; snapshot.height=canvas.height;
      snapshot.getContext("2d").drawImage(canvas,0,0);
    }
    width=Math.round(rect.width); height=Math.round(rect.height);
    canvas.width=Math.round(width*density); canvas.height=Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);
    if (snapshot) ctx.drawImage(snapshot,0,0,width,height); else paint();
    keyboard={x:width/2,y:height/2}; last=null;
  }

  function sample(force=false) {
    if (revealed || destroyed || (!force && performance.now()-lastSample<100)) return;
    lastSample=performance.now();
    const fraction=scratchedFraction(ctx.getImageData(0,0,canvas.width,canvas.height));
    onProgress(fraction);
    if (fraction>=.58 && distance>width*.8) {
      revealed=true; canvas.dataset.revealed="true"; onReveal();
    }
  }

  function erase(point, previous) {
    if (revealed || destroyed) return;
    const radius=Math.max(24,Math.min(36,width*.105));
    ctx.globalCompositeOperation="destination-out";
    ctx.lineWidth=radius*2; ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.beginPath();
    if (previous) {
      ctx.moveTo(previous.x,previous.y); ctx.lineTo(point.x,point.y);
      distance+=Math.hypot(point.x-previous.x,point.y-previous.y);
    } else { ctx.arc(point.x,point.y,radius,0,Math.PI*2); }
    if(previous)ctx.stroke();else ctx.fill(); sample();
  }

  function point(event) {
    const rect=canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*width/rect.width,y:(event.clientY-rect.top)*height/rect.height};
  }
  function down(event) {
    if (revealed || active!==null || (event.pointerType==="mouse" && event.button!==0)) return;
    event.preventDefault(); active=event.pointerId; last=point(event);
    try { canvas.setPointerCapture(event.pointerId); } catch { /* Synthetic tests have no native capture. */ }
    erase(last,null);
  }
  function move(event) {
    if (event.pointerId!==active || revealed) return;
    event.preventDefault();
    const events=event.getCoalescedEvents?.() || [event];
    for (const item of events.length?events:[event]) { const current=point(item); erase(current,last); last=current; }
  }
  function end(event) {
    if (event.pointerId!==active) return;
    sample(true); active=null; last=null;
  }
  function key(event) {
    const delta={ArrowLeft:[-30,0],ArrowRight:[30,0],ArrowUp:[0,-30],ArrowDown:[0,30]}[event.key];
    if (!delta || revealed) return;
    event.preventDefault();
    const next={x:Math.max(0,Math.min(width,keyboard.x+delta[0])),y:Math.max(0,Math.min(height,keyboard.y+delta[1]))};
    erase(next,keyboard); keyboard=next; sample(true);
  }
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointermove",move);
  canvas.addEventListener("pointerup",end);
  canvas.addEventListener("pointercancel",end);
  canvas.addEventListener("keydown",key);
  const observer=new ResizeObserver(resize); observer.observe(canvas); resize();
  return { destroy() {
    destroyed=true; observer.disconnect();
    canvas.removeEventListener("pointerdown",down); canvas.removeEventListener("pointermove",move);
    canvas.removeEventListener("pointerup",end); canvas.removeEventListener("pointercancel",end); canvas.removeEventListener("keydown",key);
  }};
}
