import { openingFrame, drawUnboxing } from './sylvanian-opening.js';
import { PACKS } from './sylvanian-packs.js';
import { clamp, cropRect, viewPoint, isPinched, chooseCharacter } from './sylvanian-math.js';
import { pointing, openPalm, palmPoint, fanLayout, hitFan, DwellSelection } from './sylvanian-interaction.js';

const imageCache = new Map();
function image(src) {
  if (!imageCache.has(src)) imageCache.set(src, new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img);
    img.onerror = () => { imageCache.delete(src); reject(new Error('Could not load this collection. Please try again.')); };
    img.src = src;
  }));
  return imageCache.get(src);
}
const defaults = { enabled: false, pack: 'fairy', size: 1, count: 3, height: 0 };
export class SylvanianFilter {
  constructor({ video, canvas, controls, toggle, config, mirror, aspect, onChange, notify, saveVideo }) {
    Object.assign(this, { video, canvas, controls, toggle, mirror, aspect, onChange, notify, saveVideo });
    this.config = { ...defaults, ...config };
    if (!PACKS.some(p => p.id === this.config.pack)) this.config.pack = 'fairy';
    this.config.size = clamp(Number(this.config.size) || 1, .6, 1.5);
    this.config.count = clamp(Math.round(Number(this.config.count) || 3), 1, 5);
    this.config.height = clamp(Number(this.config.height) || 0, -.25, .25);
    this.face = { x: .5, y: .42, w: .3, h: .42, angle: 0 };
    this.state = 'choosing'; this.page = 0; this.pageSize = 9; this.packImages = new Map(); this.dwell = new DwellSelection(); this.hoverIndex = null; this.cursor = null; this.anchor = { x: .5, y: .68 }; this.tear = 0; this.token = 0; this.lastFace = 0; this.raf = 0;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.toggle.onclick = () => this.setEnabled(!this.config.enabled);
    this.controls.innerHTML = `<div class="sy-actions">
      <button type="button" class="sy-pill" data-sy="choose">Choose a pack</button>
      <button type="button" class="sy-pill" data-sy="open" hidden>Open pack</button>
      <button type="button" class="sy-pill" data-sy="record" aria-label="Record a 10 second clip">● Clip</button>
      <button type="button" class="sy-pill" data-sy="adjust" aria-label="Adjust Sylvanian filter">Adjust</button>
      <button type="button" class="sy-pill" data-sy="looks">Looks</button>
      <button type="button" class="sy-pill" data-sy="retry" hidden>Retry hand tracking</button>
      <button type="button" class="sy-pill" data-sy="off">Off</button>
    </div><p class="sy-status sr" data-sy="status" role="status" aria-live="polite"></p>`;
    this.el = key => this.controls.querySelector(`[data-sy="${key}"]`);
    this.stage = document.createElement('div'); this.stage.className = 'sy-stage-ui';
    this.stage.innerHTML = `<div class="sy-instruction" role="status" aria-live="polite"></div>
      <div class="sy-scene-choices" role="group" aria-label="Point at a pack to select"></div>
      <button type="button" class="sy-scene-nav sy-scene-prev" aria-label="Previous packs"><span>‹</span><small>Previous packs</small></button>
      <button type="button" class="sy-scene-nav sy-scene-next" aria-label="Next packs"><span>›</span><small>Next packs</small></button>
      <div class="sy-scene-dots" role="group" aria-label="Pack pages"></div>
      <button type="button" class="sy-gesture-pack" hidden aria-label="Drag across the top of the pack to open"><span class="sr">Drag across the top of the pack to open</span></button>
      <span class="sy-scene-brand">lingcam.</span>`;
    this.canvas.parentElement.appendChild(this.stage);
    this.scene = selector => this.stage.querySelector(selector);
    this.scene('.sy-scene-prev').onclick = () => this.changePage(-1);
    this.scene('.sy-scene-next').onclick = () => this.changePage(1);
    const drag = this.scene('.sy-gesture-pack');
    drag.onpointerdown = event => {
      if (this.state !== 'bag') return;
      const rect = drag.getBoundingClientRect();
      if ((event.clientY - rect.top) / rect.height > .3) { this.status('Pinch or drag across the TOP of the pack to open.'); return; }
      this.dragStart = { x: event.clientX, y: event.clientY, width:rect.width, height:rect.height }; drag.setPointerCapture(event.pointerId);
    };
    drag.onpointermove = event => {
      if (!this.dragStart || this.state !== 'bag') return;
      this.tear = Math.max(this.tear,clamp(this.boxPack ? (this.dragStart.y-event.clientY)/(this.dragStart.height*.20) : (event.clientX-this.dragStart.x)/(this.dragStart.width*.85),0,1));
      if(this.tear>=1) {this.dragStart=null;this.openBag();}
    };
    drag.onpointerup = drag.onpointercancel = () => { this.dragStart=null; };
    this.el('choose').onclick = () => this.chooseMode();
    this.el('open').onclick = () => this.state === 'error' ? this.loadPack() : this.state === 'bag' ? this.openBag() : this.chooseMode();
    this.el('adjust').onclick = () => this.adjust();
    this.el('looks').onclick = () => { this.controls.closest('.cam')?.classList.toggle('sy-show-looks'); this.changed(); };
    this.el('retry').onclick = () => this.startTracking();
    this.el('off').onclick = () => this.setEnabled(false);
    this.el('record').onclick = () => this.recording ? this.stopRecording() : this.record();
    this.setEnabled(this.config.enabled);
  }
  changed() { this.onChange({ ...this.config }); }
  status(text) { if (this.el('status').textContent !== text) { this.el('status').textContent = text; this.scene('.sy-instruction').textContent = text; } }
  get pack() { return PACKS.find(p => p.id === this.config.pack); }
  async setEnabled(enabled) {
    this.config.enabled = enabled; this.changed();
    this.toggle.setAttribute('aria-pressed', String(enabled));
    this.controls.hidden = !enabled; this.canvas.hidden = !enabled; this.stage.hidden = !enabled;
    const camera = this.controls.closest('.cam'); camera?.classList.toggle('sy-camera', enabled);
    if(!enabled)camera?.classList.remove('sy-show-looks');
    this.stopTracking(); cancelAnimationFrame(this.raf);
    if (!enabled) { this.token++; this.stopRecording(true); return; }
    this.chooseMode(); this.startTracking(); this.loop();
  }
  async chooseMode() {
    this.token++; this.state='choosing';this.character=null;this.tear=0;this.dragStart=null;this.pinches=[];
    this.hoverIndex=null;this.dwell.reset();this.cursor=null;this.lastHand=0;
    this.el('choose').textContent='Choosing a pack'; this.el('choose').setAttribute('aria-pressed','true');
    this.el('open').hidden=true;this.scene('.sy-gesture-pack').hidden=true;
    this.scene('.sy-scene-choices').hidden=false; this.scene('.sy-scene-dots').hidden=false;
    this.pageSize=this.canvas.clientWidth<600?5:9;
    this.page=Math.min(this.page,Math.ceil(PACKS.length/this.pageSize)-1);
    this.renderChoices();this.hint();
    // Images are loaded in parallel; failed thumbnail slots remain selectable and can retry.
    await Promise.allSettled(PACKS.map(async pack=>{
      if(this.packImages.has(pack.id))return;
      try {this.packImages.set(pack.id,await image(pack.bag));}
      catch { /* Draw a labelled fallback until the user retries that collection. */ }
    }));
  }
  layout() {
    return fanLayout(this.page,PACKS.length,this.pageSize,this.aspect,PACKS.map(pack=>{
      const img=this.packImages.get(pack.id);return img?img.naturalWidth/img.naturalHeight:.68;
    }));
  }
  renderChoices() {
    const items=this.layout(),group=this.scene('.sy-scene-choices');group.innerHTML='';
    for(const item of items){
      const pack=PACKS[item.index],button=document.createElement('button');
      button.type='button';button.className='sy-scene-pack';button.dataset.pack=pack.id;button.setAttribute('aria-label',pack.name);
      button.innerHTML=`<span class="sr">${pack.name}</span>`;
      button.onclick=()=>this.selectPack(pack.id,item);
      button.onpointerenter=button.onfocus=()=>{this.pointerHover=item.index;};
      button.onpointerleave=button.onblur=()=>{if(this.pointerHover===item.index)this.pointerHover=null;};
      group.appendChild(button);
    }
    this.pointerHover=null;
    this.scene('.sy-scene-prev').hidden=this.page===0;
    this.scene('.sy-scene-next').hidden=(this.page+1)*this.pageSize>=PACKS.length;
    const dots=this.scene('.sy-scene-dots');dots.innerHTML='';
    for(let i=0;i<Math.ceil(PACKS.length/this.pageSize);i++){
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',`Pack page ${i+1}`);button.setAttribute('aria-pressed',String(i===this.page));
      button.onclick=()=>this.changePage(i-this.page);dots.appendChild(button);
    }
    this.positionTargets();
  }
  positionTargets() {
    for(const item of this.layout()){
      const button=this.stage.querySelector(`[data-pack="${PACKS[item.index].id}"]`);if(!button)continue;
      Object.assign(button.style,{left:`${item.x*100}%`,top:`${item.y*100}%`,width:`${item.w*110}%`,height:`${item.h*112}%`,transform:`translate(-50%,-50%) rotate(${item.angle}rad)`});
    }
  }
  changePage(step) {
    if(this.state!=='choosing')return;
    const next=clamp(this.page+step,0,Math.ceil(PACKS.length/this.pageSize)-1);if(next===this.page)return;
    this.page=next;this.hoverIndex=null;this.pointerHover=null;this.progress=0;this.renderChoices();
    // Keep the dwell lock until the hand leaves the paging control.
  }
  async selectPack(id, origin) {
    if(this.disposed||this.state!=='choosing'||!PACKS.some(pack=>pack.id===id))return;
    this.config.pack=id;this.changed();this.selectOrigin=origin||this.layout().find(item=>PACKS[item.index].id===id);
    this.selectedAt=performance.now();this.anchor={x:.5,y:.68};this.revealAnchor=null;this.dwell.reset();
    this.scene('.sy-scene-choices').hidden=true;this.scene('.sy-scene-dots').hidden=true;
    this.scene('.sy-scene-prev').hidden=this.scene('.sy-scene-next').hidden=true;
    this.el('choose').textContent='Choose a pack';this.el('choose').setAttribute('aria-pressed','false');
    await this.loadPack();
  }
  async loadPack() {
    const token=++this.token,pack=this.pack;
    this.state='loading';this.character=null;this.bag=this.packImages.get(pack.id)||null;this.pinches=[];this.tear=0;
    this.el('open').hidden=false;this.el('open').disabled=true;this.el('open').textContent='Loading…';this.status('Getting your pack ready…');
    try{
      const [bag,characters]=await Promise.all([image(pack.bag),Promise.all(pack.characters.map(async c=>({...c,image:await image(c.src)})))]);
      if(this.disposed||token!==this.token)return;
      this.bag=bag;this.characters=characters;this.packImages.set(pack.id,bag);
      this.state='selecting';this.selectedAt=performance.now();this.openedAt=0;
      this.el('open').textContent='Open pack';this.status('Your pack is ready. Open your palm to hold it.');
    }catch(error){if(this.disposed||token!==this.token)return;this.state='error';this.el('open').disabled=false;this.el('open').textContent='Retry';this.status(error.message);}
  }
  resetBag() { this.chooseMode(); }
  hint() {
    if(this.state==='choosing')this.status(this.trackingFailed?'Tap a pack on the camera to choose. Hand tracking is unavailable.':this.trackingReady?'Point your index finger at a pack and hold still to choose.':'Point at a pack to choose. Starting hand tracking… You can tap a pack too.');
    if(this.state==='bag')this.status(this.trackingFailed?'Drag across the top of the pack, or tap Open pack.':'Open your palm to hold the pack. Pinch the top and pull to open.');
  }
  get isChoosing() { return ['choosing','loading','selecting','error'].includes(this.state); }
  get boxPack() { return ['space','fspace','fburger','ftea','fmilky'].includes(this.config.pack); }
  openBag() {
    if(this.state!=='bag'||!this.characters?.length)return;
    this.openingInitial=this.tear;this.character=chooseCharacter(this.characters);this.state='opening';this.openedAt=performance.now();this.revealAnchor={...this.anchor};this.tear=1;
    this.scene('.sy-gesture-pack').hidden=true;this.el('open').hidden=true;
    this.status(this.boxPack?'Opening your surprise…':'A little surprise inside…');
  }
  async startTracking() {
    this.stopTracking();
    const session = this.trackingSession;
    this.trackingFailed = false; this.el('retry').hidden = true; this.hint();
    try {
      const { createTracker } = await import('./tracking-runtime.js');
      const tracker = await createTracker();
      if (this.disposed || session !== this.trackingSession) { tracker.close(); return; }
      this.tracker = tracker; this.trackingReady = true; this.trackErrors = 0; this.hint();
    } catch (error) {
      if (session !== this.trackingSession || this.disposed) return;
      console.warn('Lingcam tracking could not start', error);
      this.trackingFailed = true; this.el('retry').hidden = false; this.hint();
    }
  }
  stopTracking() {
    this.trackingSession = (this.trackingSession || 0) + 1;
    this.tracker?.close(); this.tracker = null;
    this.trackingReady = false; this.frameBusy = false; this.lastInfer = 0; this.lastVideoTime = -1;
  }
  async sendFrame(now) {
    if (!this.trackingReady || this.frameBusy || this.video.readyState < 2 || !this.video.videoWidth || this.video.paused || now - this.lastInfer < 120 || this.lastVideoTime === this.video.currentTime) return;
    this.frameBusy = true; this.lastInfer = now; this.lastVideoTime = this.video.currentTime;
    const tracker = this.tracker, epoch = this.cameraEpoch;
    try {
      const data = await tracker.detect(this.video, ['choosing','bag','selecting','revealing','revealed'].includes(this.state));
      if (!data || this.disposed || tracker !== this.tracker || epoch !== this.cameraEpoch) return;
      this.trackErrors = 0;
      if (data.face) { this.landmarks = data.face; this.lastFace = performance.now(); }
      this.updateFace(); this.gesture(data.hands, performance.now());
    } catch (error) {
      if (tracker !== this.tracker || epoch !== this.cameraEpoch) return;
      // A camera switch can briefly invalidate a frame; retry before disabling tracking.
      if (++this.trackErrors >= 3) {
        console.warn('Lingcam tracking interrupted', error);
        this.stopTracking(); this.trackingFailed = true; this.el('retry').hidden = false; this.hint();
      }
    } finally { if (tracker === this.tracker) this.frameBusy = false; }
  }
  point(p) { return viewPoint(p, this.video.videoWidth || 640, this.video.videoHeight || 480, this.aspect, this.mirror()); }
  updateFace() {
    if (!this.landmarks || performance.now() - this.lastFace > 1200) return;
    const [left, right, top, bottom] = this.landmarks.map(p => this.point(p));
    const a = left.x < right.x ? left : right, b = left.x < right.x ? right : left;
    const target = { x: clamp((a.x + b.x) / 2, .15, .85), y: clamp((top.y + bottom.y) / 2, .2, .7), w: clamp(Math.abs(b.x - a.x), .16, .58), h: clamp(Math.abs(bottom.y - top.y), .22, .65), angle: Math.atan2((b.y - a.y) / this.aspect, b.x - a.x) };
    for (const k of Object.keys(target)) this.face[k] += (target[k] - this.face[k]) * .4;
  }
  bagPosition() { return this.anchor; }
  bagHeight() { return Math.min(.43, .39 * this.aspect / (this.bag ? this.bag.naturalWidth / this.bag.naturalHeight : .68)); }
  gesture(hands, now) {
    this.lastGesture=now;
    if(this.dialogEl?.open){this.dwell.reset();this.cursor=null;return;}
    if(this.state==='choosing'){
      const h=hands.find(pointing),tip=h?this.point(h[8]):null;
      this.cursor=tip;this.lastHand=tip?performance.now():0;
      let target=null;
      if(tip){
        if(tip.x>.89&&tip.x<=1&&tip.y>.32&&tip.y<.58&&(this.page+1)*this.pageSize<PACKS.length)target='next';
        else if(tip.x>=0&&tip.x<.11&&tip.y>.32&&tip.y<.58&&this.page>0)target='prev';
        else {const index=hitFan(tip,this.layout(),this.aspect);if(index!==null)target=`pack:${index}`;}
      }
      this.hoverIndex=target?.startsWith('pack:')?Number(target.slice(5)):null;
      const dwell=this.dwell.update(target,now);this.progress=dwell.progress;
      if(dwell.fired==='next')this.changePage(1);
      else if(dwell.fired==='prev')this.changePage(-1);
      else if(dwell.fired?.startsWith('pack:')){
        const index=Number(dwell.fired.slice(5));this.selectPack(PACKS[index].id,this.layout().find(item=>item.index===index));
      }
      return;
    }
    if(!['bag','revealing','revealed'].includes(this.state))return;
    const palm=hands.find(openPalm);
    if(palm&&!this.pinches?.length&&!this.dragStart){
      const p=this.point(palmPoint(palm));this.lastPalm=performance.now();
      const target={x:clamp(p.x,.18,.82),y:clamp(p.y-this.bagHeight()*.42,.26,.72)};
      this.anchor.x+=(target.x-this.anchor.x)*.4;this.anchor.y+=(target.y-this.anchor.y)*.4;
    }
    if(this.state!=='bag')return;
    const pos=this.anchor,h=this.bagHeight(),width=h*(this.bag.naturalWidth/this.bag.naturalHeight)/this.aspect;
    const active=hands.filter(isPinched).map(hand=>this.point({x:(hand[4].x+hand[8].x)/2,y:(hand[4].y+hand[8].y)/2}));
    if(!this.pinches?.length){
      const near=active.find(p=>Math.abs(p.x-pos.x)<width*.65+.025&&Math.abs(p.y-(pos.y-h*.34))<h*.2);
      if(near){this.pinches=[{...near,time:now,last:now,initial:this.tear}];this.status(this.boxPack?'Lift the top to open the box.':'Keep pinching and pull across to tear the pack.');}
    }else{
      const start=this.pinches[0];
      const next=active.reduce((best,p)=>!best||Math.hypot(p.x-start.x,p.y-start.y)<Math.hypot(best.x-start.x,best.y-start.y)?p:best,null);
      if(!next||now-start.time>4000){
        const complete=this.tear>=1;this.pinches=[];
        if(complete)this.openBag();else this.hint();return;
      }
      this.tear=Math.max(this.tear,clamp(start.initial+(this.boxPack?(start.y-next.y)/(h*.20):(next.x-start.x)/(width*.85)),0,1));
      if(now-start.time>180&&this.tear>=1){this.pinches=[];this.openBag();}
    }
  }
  advance(now) {
    if(this.state==='selecting'&&now-this.selectedAt>650){
      this.state='bag';this.el('open').disabled=false;this.scene('.sy-gesture-pack').hidden=false;this.hint();
    }
    if(this.state==='opening'&&now-this.openedAt>1150){
      this.state='revealing';this.status(`${this.character.label} — open your palm to hold your baby.`);
    }
    if(this.state==='revealing'&&now-this.openedAt>4200){
      this.state='revealed';this.status('Your little surprise! Open your palm to hold it, or choose another pack.');
    }
    if(this.state==='choosing'&&this.lastHand&&now-this.lastHand>350){this.cursor=null;this.hoverIndex=null;this.progress=0;this.dwell.reset();this.lastHand=0;}
    if(this.state==='bag'&&this.pinches?.length&&now-this.lastGesture>450){this.pinches=[];this.hint();}
  }
  loop(now = performance.now()) {
    if(this.disposed||!this.config.enabled)return;
    this.sendFrame(now);this.advance(now);
    const desired=this.canvas.clientWidth<600?5:9;
    if(desired!==this.pageSize){this.pageSize=desired;this.page=Math.min(this.page,Math.ceil(PACKS.length/desired)-1);if(this.state==='choosing'){this.dwell.reset();this.renderChoices();}}
    const width=Math.min(1600,Math.max(320,Math.round(this.canvas.clientWidth*(window.devicePixelRatio||1)))),height=Math.round(width/this.aspect);
    if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
    const ctx=this.canvas.getContext('2d');ctx.clearRect(0,0,width,height);this.draw(ctx,width,height,now);
    if(this.state==='choosing')this.positionTargets();
    if(this.state==='bag'){
      const h=this.bagHeight(),w=h*this.bag.naturalWidth/this.bag.naturalHeight/this.aspect;
      Object.assign(this.scene('.sy-gesture-pack').style,{left:`${this.anchor.x*100}%`,top:`${this.anchor.y*100}%`,width:`${w*100}%`,height:`${h*100}%`});
    }
    if(this.recording){this.drawComposite(this.recordCanvas,now);this.el('record').textContent=`■ ${Math.ceil((now-this.recordStart)/1000)}s`;}
    this.raf=requestAnimationFrame(t=>this.loop(t));
  }
  sprite(ctx,img,x,y,height,angle=0,alpha=1){
    const width=height*img.naturalWidth/img.naturalHeight;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-width/2,-height/2,width,height);ctx.restore();
  }
  draw(ctx,w,h,now=performance.now()){
    if(!this.config.enabled)return;
    if(this.state==='choosing'){this.drawFan(ctx,w,h);return;}
    if(!this.bag)return;
    if(this.state==='loading'||this.state==='error'){this.sprite(ctx,this.bag,.5*w,.68*h,this.bagHeight()*h);return;}
    if(this.state==='selecting'){
      const t=this.reducedMotion?1:clamp((now-this.selectedAt)/650,0,1),ease=1-Math.pow(1-t,3),from=this.selectOrigin||{x:.5,y:.8,h:.2,angle:0};
      this.sprite(ctx,this.bag,(from.x+(.5-from.x)*ease)*w,(from.y+(.68-from.y)*ease)*h,(from.h+(this.bagHeight()-from.h)*ease)*h,from.angle*(1-ease));return;
    }
    if(this.state==='bag'){this.drawPackage(ctx,w,h,this.tear,-1);return;}
    const elapsed=now-this.openedAt;
    const frame=openingFrame(elapsed,this.boxPack,this.openingInitial||0);
    if(!frame.done){this.drawPackage(ctx,w,h,frame.progress,frame.release);return;}
    if(!this.character)return;
    if(elapsed<4200||now-(this.lastPalm||0)<1500){
      const anchor=now-(this.lastPalm||0)<1500?this.anchor:(this.revealAnchor||this.anchor);
      const appear=1,size=this.bagHeight()*h*.32*this.config.size;
      const lift=this.bagHeight()*h*.27+(this.reducedMotion?0:Math.sin(now/550)*h*.004);
      ctx.save();ctx.globalAlpha=appear;
      const glow=ctx.createRadialGradient(anchor.x*w,anchor.y*h+lift,0,anchor.x*w,anchor.y*h+lift,size*.9);glow.addColorStop(0,'rgba(255,239,185,.65)');glow.addColorStop(1,'rgba(255,239,185,0)');ctx.fillStyle=glow;ctx.fillRect(anchor.x*w-size,anchor.y*h+lift-size,size*2,size*2);
      ctx.shadowColor='#fff0ae';ctx.shadowBlur=size*.16;
      this.sprite(ctx,this.character.image,anchor.x*w,anchor.y*h+lift,size*(.6+.4*appear),0,appear);ctx.restore();
      if(!this.reducedMotion&&elapsed<3500)this.sparkles(ctx,w,h,anchor,elapsed);
      return;
    }
    const f=this.face,count=this.config.count,base=Math.min(h*.26,w*.23)*this.config.size,phase=this.reducedMotion?0:now/2100;
    const orbit=Array.from({length:count},(_,i)=>({theta:phase+Math.PI*2*i/count})).sort((a,b)=>Math.sin(a.theta)-Math.sin(b.theta));
    for(const {theta} of orbit){
      const size=base*(.9+Math.sin(theta)*.08),mx=Math.min(.45,size*this.character.image.naturalWidth/this.character.image.naturalHeight/w*.6),my=Math.min(.45,size/h*.6);
      const x=clamp(f.x+Math.cos(theta)*Math.min(.35,f.w*.72+.08),mx,1-mx)*w,y=clamp(f.y-f.h*.4+Math.sin(theta)*.095+this.config.height,my,1-my)*h;
      this.sprite(ctx,this.character.image,x,y,size,f.angle*.35+(this.reducedMotion?0:Math.sin(theta)*.09));
    }
  }
  drawFan(ctx,w,h){
    const shade=ctx.createLinearGradient(0,h*.55,0,h);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.25)');ctx.fillStyle=shade;ctx.fillRect(0,h*.55,w,h*.45);
    const selected=this.hoverIndex??this.pointerHover,items=this.layout();
    const drawItem=(item,active)=>{
      const img=this.packImages.get(PACKS[item.index].id),scale=active?1.48:1,x=item.x*w,y=(item.y-(active?.035:0))*h;
      ctx.save();ctx.shadowColor=active?'rgba(255,235,178,.9)':'rgba(0,0,0,.45)';ctx.shadowBlur=active?h*.024:h*.009;ctx.shadowOffsetY=h*.006;
      if(img)this.sprite(ctx,img,x,y,item.h*h*scale,active?0:item.angle,selected==null||active?1:.63);
      else{ctx.fillStyle='#eee';ctx.fillRect(x-item.w*w/2,y-item.h*h/2,item.w*w,item.h*h);}
      ctx.restore();
      if(active||!img){ctx.save();ctx.font=`700 ${Math.max(12,w*.017)}px sans-serif`;ctx.textAlign='center';ctx.fillStyle='white';ctx.shadowColor='#000';ctx.shadowBlur=5;ctx.fillText(PACKS[item.index].name,clamp(x,w*.15,w*.85),Math.min(h*.95,y+item.h*h*scale/2+h*.03),w*.38);ctx.restore();}
    };
    items.filter(i=>i.index!==selected).forEach(i=>drawItem(i,false));const active=items.find(i=>i.index===selected);if(active)drawItem(active,true);
    if(this.cursor){
      const x=this.cursor.x*w,y=this.cursor.y*h,r=Math.max(9,w*.013);ctx.save();ctx.lineWidth=Math.max(2,w*.003);ctx.strokeStyle='rgba(255,255,255,.6)';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='#ffe4a3';ctx.lineWidth*=1.6;ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*(this.progress||0));ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  drawPackage(ctx,w,h,progress,release){
    const anchor=this.state==='bag'?this.anchor:(this.revealAnchor||this.anchor);
    drawUnboxing(ctx,{pack:this.bag,figure:this.character?.image,box:this.boxPack,x:anchor.x*w,y:anchor.y*h,height:this.bagHeight()*h,progress,release,size:this.config.size,reducedMotion:this.reducedMotion});
  }
  sparkles(ctx,w,h,anchor,elapsed){
    ctx.save();ctx.globalAlpha=Math.max(0,1-(elapsed-600)/2900);
    for(let i=0;i<20;i++){
      const angle=i*2.399,r=Math.max(0,elapsed-600)/7000+(i%3)*.015,x=(anchor.x+Math.cos(angle)*r)*w,y=(anchor.y+Math.sin(angle)*r)*h;
      ctx.fillStyle=i%2?'#fff5da':'#f4d691';ctx.beginPath();ctx.arc(x,y,Math.max(1,h*.0025),0,Math.PI*2);ctx.fill();
    }ctx.restore();
  }
  dialog(title) {
    this.dialogEl?.close(); this.dialogEl?.remove();
    const dialog = document.createElement('dialog'); dialog.className = 'sy-dialog';
    dialog.innerHTML = `<div class="sy-dialog-head"><h2>${title}</h2><button type="button" aria-label="Close">✕</button></div><div class="sy-dialog-content"></div>`;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { dialog.remove(); if (this.dialogEl === dialog) this.dialogEl = null; });
    document.body.appendChild(dialog); this.dialogEl = dialog; dialog.showModal();
    return dialog.querySelector('.sy-dialog-content');
  }
  adjust() {
    const body = this.dialog('Make it yours');
    body.innerHTML = `<label>Figure size <output data-out="size"></output><input aria-label="Figure size" type="range" data-key="size" min="0.6" max="1.5" step="0.05"></label>
      <label>Floating figures <output data-out="count"></output><input aria-label="Floating figures" type="range" data-key="count" min="1" max="5" step="1"></label>
      <label>Height <output data-out="height"></output><input aria-label="Figure height" type="range" data-key="height" min="-0.25" max="0.25" step="0.01"></label>
      <p class="sy-intro">Point and hold to choose a pack. Open your palm to hold it, then pinch its top and pull. Tap or drag works too.</p><p class="sy-credit">Sylvanian Families © EPOCH</p>`;
    body.querySelectorAll('input').forEach(input => {
      const key = input.dataset.key; input.value = this.config[key];
      const update = () => { this.config[key] = Number(input.value); body.querySelector(`[data-out="${key}"]`).value = key === 'size' ? `${Math.round(this.config[key] * 100)}%` : key === 'height' ? Math.round(-this.config[key] * 100) : this.config[key]; this.changed(); };
      input.oninput = update; update();
    });
  }
  drawComposite(canvas, now) {
    if (!this.video.videoWidth) return;
    const { width: w, height: h } = canvas, ctx = canvas.getContext('2d');
    const crop = cropRect(this.video.videoWidth, this.video.videoHeight, this.aspect);
    ctx.clearRect(0, 0, w, h); ctx.save();
    ctx.filter = this.video.style.filter || 'none';
    ctx.save(); if (this.mirror()) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(this.video, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h); ctx.restore();
    this.draw(ctx, w, h, now); ctx.restore();
  }
  record() {
    if (this.isBusy?.()) { this.notify('Finish taking your photos first.'); return; }
    if (!this.video.videoWidth || this.video.paused) { this.notify('Turn on the camera first.'); return; }
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) { this.notify('Video recording is not supported here. You can still take photos.'); return; }
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    if (!mimeType) { this.notify('This browser cannot record clips. You can still take photos.'); return; }
    try {
      this.recordCanvas = document.createElement('canvas'); this.recordCanvas.width = 720; this.recordCanvas.height = Math.round(720 / this.aspect);
      this.drawComposite(this.recordCanvas, performance.now()); this.recordStream = this.recordCanvas.captureStream(24);
      const recorder = new MediaRecorder(this.recordStream, { mimeType, videoBitsPerSecond: 3000000 });
      this.recorder = recorder; this.recordChunks = []; this.discardRecording = false;
      recorder.ondataavailable = e => { if (e.data.size) this.recordChunks.push(e.data); };
      recorder.onerror = () => { this.stopRecording(true); this.notify('Could not record this clip. Please try again.'); };
      recorder.onstop = async () => {
        this.recordStream?.getTracks().forEach(t => t.stop()); this.el('record').disabled = false;
        if (this.discardRecording || this.disposed) return;
        const blob = new Blob(this.recordChunks, { type: recorder.mimeType });
        if (!blob.size) { this.notify('The clip was empty. Please try again.'); return; }
        const ext = recorder.mimeType.includes('mp4') ? 'mp4' : 'webm';
        try { await this.saveVideo(blob, `Lingcam-Sylvanian-${Date.now()}.${ext}`); this.notify('Your clip is ready.'); }
        catch { this.notify('Could not save the clip. Please try recording again.'); }
      };
      this.recording = true; this.recordStart = performance.now(); recorder.start(200);
      this.recordTimer = setTimeout(() => this.stopRecording(), 10000);
    } catch { this.stopRecording(true); this.notify('Could not start video recording on this device.'); }
  }
  stopRecording(discard = false) {
    clearTimeout(this.recordTimer); this.discardRecording = discard; this.recording = false;
    this.el('record').textContent = '● Clip';
    if (this.recorder?.state === 'recording') { this.el('record').disabled = true; this.recorder.stop(); }
    else this.recordStream?.getTracks().forEach(t => t.stop());
  }
  resetTracking() {
    this.tracker?.reset(); this.cameraEpoch = (this.cameraEpoch || 0) + 1; this.landmarks = null; this.lastFace = 0; this.pinches = []; this.cursor = null; this.lastHand = 0; this.dwell.reset(); this.lastVideoTime = -1; }
  dispose() {
    this.disposed = true; this.token++; cancelAnimationFrame(this.raf); this.stopTracking(); this.stopRecording(true);
    this.dialogEl?.close(); this.dialogEl?.remove(); this.stage.remove();
  }
}
