// Opening geometry and timing, shared by camera, export and animation preview.
const clamp = v => Math.max(0, Math.min(1, v));
const smooth = v => { v=clamp(v); return v*v*(3-2*v); };
export function openingFrame(ms, box=false, initial=0) {
  initial=clamp(initial);
  const finish=(1-initial)*(box?620:850), hold=box?360:120;
  return {progress:initial+(1-initial)*smooth(finish?ms/finish:1), release:Math.max(-1,(ms-finish-hold)/1000), done:ms>finish+hold+1800};
}
function polygon(ctx,points,fill,stroke) {
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.002;ctx.stroke();}
}
function photo(ctx,img,width) {ctx.drawImage(img,-width/2,-.5,width,1);}
const jag = (x,width) => -.38 + .0028*Math.sin(x/width*203)+.0015*Math.sin(x/width*479);
function seam(ctx,left,right,width) {
  const n=Math.max(1,Math.ceil((right-left)/width*140));
  for(let i=0;i<=n;i++){const x=left+(right-left)*i/n; i?ctx.lineTo(x,jag(x,width)):ctx.moveTo(x,jag(x,width));}
}
function bagBody(ctx,img,width) {
  ctx.save();ctx.beginPath();seam(ctx,-width/2,width/2,width);ctx.lineTo(width/2,.51);ctx.lineTo(-width/2,.51);ctx.closePath();ctx.clip();photo(ctx,img,width);ctx.restore();
  ctx.beginPath();seam(ctx,-width*.48,width*.48,width);ctx.strokeStyle='#eee8df';ctx.lineWidth=.003;ctx.stroke();
}
function strip(ctx,img,width,left,right) {
  ctx.save();ctx.beginPath();seam(ctx,left,right,width);ctx.lineTo(right,-.51);ctx.lineTo(left,-.51);ctx.closePath();ctx.clip();photo(ctx,img,width);ctx.restore();
  ctx.beginPath();seam(ctx,left,right,width);ctx.strokeStyle='#f6f0e4';ctx.lineWidth=.002;ctx.stroke();
}
function bag(ctx,img,width,p,t,layer) {
  if(layer==='back')return;
  if(t<0){
    if(p<.001){photo(ctx,img,width);return;}
    bagBody(ctx,img,width);
    const cut=-width/2+width*p;
    // Untorn end stays attached. Lift only the already torn strip around the tear tip.
    if(p<1)strip(ctx,img,width,cut,width/2);
    ctx.save();ctx.translate(cut,-.38);ctx.rotate(.19*Math.sin(p*Math.PI/2));ctx.translate(-cut,.38);
    strip(ctx,img,width,-width/2,cut);ctx.restore();
    return;
  }
  // Wrapper and tear strip have independent trajectories; neither fades in place.
  if(t<1.1){ctx.save();ctx.translate(-.09*t,2.9*t*t);ctx.rotate(-.8*t);bagBody(ctx,img,width);ctx.restore();}
  if(t<1.4){ctx.save();ctx.translate(width/2+.48*t,-.38-.52*t+1.65*t*t);ctx.rotate(.19+2.25*t);ctx.translate(-width/2,.38);strip(ctx,img,width,-width/2,width/2);ctx.restore();}
}
function boxBody(ctx,img,width) {
  // Follow the photographed front and right rim, retaining the entire printed front.
  ctx.save();polygon(ctx,[[-width/2,-.445],[width*.405,-.425],[width*.5,-.47],[width*.51,.51],[-width*.51,.51]]);ctx.clip();photo(ctx,img,width);ctx.restore();
}
function box(ctx,img,width,p,t,layer) {
  const left=-width*.49,right=width*.405,backLeft=-width*.405,backRight=width*.46;
  const frontY=-.435,backY=-.49;
  const full=smooth(p), burst=t<0?0:smooth(t/.22);
  const lift=.205*full+.09*burst;
  if(layer==='front'){boxBody(ctx,img,width);return;}
  const inner=ctx.createLinearGradient(0,backY,0,frontY+.02);inner.addColorStop(0,'#51483d');inner.addColorStop(1,'#aea18a');
  polygon(ctx,[[left,frontY],[backLeft,backY],[backRight,backY+.014],[right,frontY+.01]],inner);
  // Back lid bends around the rear crease. Its rounded tuck tab folds independently.
  const lid=ctx.createLinearGradient(0,backY-lift,0,backY);lid.addColorStop(0,'#f0ece3');lid.addColorStop(.75,'#d8d1c4');lid.addColorStop(1,'#aaa18f');
  ctx.beginPath();ctx.moveTo(backLeft,backY);ctx.quadraticCurveTo(backLeft-width*.06,backY-lift*.4,backLeft-width*.065,backY-lift);
  ctx.lineTo(backRight-width*.02,backY-lift+.008);ctx.quadraticCurveTo(backRight-width*.01,backY-lift*.45,backRight,backY+.014);ctx.closePath();ctx.fillStyle=lid;ctx.fill();
  const tab=lift*.18;
  ctx.beginPath();ctx.moveTo(backLeft-width*.065,backY-lift);ctx.lineTo(backRight-width*.02,backY-lift+.008);
  ctx.quadraticCurveTo(backRight-width*.03,backY-lift+tab,backRight-width*.1,backY-lift+tab);
  ctx.lineTo(backLeft+width*.02,backY-lift+tab);ctx.quadraticCurveTo(backLeft-width*.055,backY-lift+tab,backLeft-width*.065,backY-lift);ctx.fillStyle='#b9b0a2';ctx.fill();
  // Side dust flaps stay horizontal during lifting, then unfold at the reveal.
  polygon(ctx,[[left,frontY],[backLeft,backY],[backLeft+width*(.17-.25*burst),backY+.012-.075*burst],[left+width*(.18-.16*burst),frontY-.008-.1*burst]],'#f1ede4','#c9c1b4');
  polygon(ctx,[[right,frontY+.01],[backRight,backY+.014],[backRight-width*(.17-.18*burst),backY+.025-.055*burst],[right-width*.19,frontY-.012]],'#e2dbce','#c9c1b4');
}
export function revealPose(t,box=false) {
  // Fast upward pop, then settle low on screen as the empty package drops away.
  if(t<0)return {y:0,height:0,angle:0,alpha:0};
  const up=smooth(t/.20),settle=smooth((t-.20)/.43);
  return {y:(-.72*up)*(1-settle)+.27*settle,height:(.5*up)*(1-settle)+.32*settle,angle:-.15*Math.sin(clamp(t/.65)*Math.PI),alpha:clamp(t/.075)};
}
export function drawUnboxing(ctx,{pack,figure,box:isBox=false,x,y,height,progress=0,release=-1,size=1,reducedMotion=false}) {
  if(!pack)return;
  const width=pack.naturalWidth/pack.naturalHeight;
  let t=release,p=progress;
  if(reducedMotion&&t>=0)t=2;
  ctx.save();ctx.translate(x,y);ctx.scale(height,height);
  const packageTransform=()=>{if(isBox&&t>=0){ctx.translate(-.045*t,1.9*t*t);ctx.rotate(-.30*Math.sin(t*3));}};
  if(isBox){
    if(p<.001&&t<0){photo(ctx,pack,width);ctx.restore();return;}
    if(t<1.3){ctx.save();packageTransform();box(ctx,pack,width,p,t,'back');ctx.restore();}
  }
  if(figure&&t>=0){
    const pose=revealPose(t,isBox),fh=pose.height*size,fw=fh*figure.naturalWidth/figure.naturalHeight;
    if(t>.38){const glow=ctx.createRadialGradient(0,pose.y,0,0,pose.y,.36*size);glow.addColorStop(0,`rgba(255,239,190,${.55*smooth((t-.38)/.35)})`);glow.addColorStop(1,'rgba(255,239,190,0)');ctx.fillStyle=glow;ctx.fillRect(-.5*size,pose.y-.5*size,size,size);}
    ctx.save();ctx.translate(0,pose.y);ctx.rotate(pose.angle);ctx.globalAlpha=pose.alpha;ctx.shadowColor='#fff2c8';ctx.shadowBlur=height*.022*smooth((t-.38)/.3);ctx.drawImage(figure,-fw/2,-fh/2,fw,fh);ctx.restore();
  }
  if(isBox){if(t<1.3){ctx.save();packageTransform();box(ctx,pack,width,p,t,'front');ctx.restore();}}
  else bag(ctx,pack,width,p,t,'front');
  if(t>=0&&t<1.8&&!reducedMotion){
    ctx.save();ctx.globalAlpha=1-clamp((t-.4)/1.4);
    for(let i=0;i<34;i++){const a=i*2.399,velocity=.22+(i%7)*.075,px=Math.cos(a)*velocity*t,py=-.40+Math.sin(a)*velocity*t-.18*t+.28*t*t;ctx.save();ctx.translate(px,py);ctx.rotate(a+t*2);ctx.fillStyle=i%3?'#fff3da':'#eac46c';ctx.fillRect(-.002,-.005,.004,.01);ctx.restore();}ctx.restore();
  }
  ctx.restore();
}
