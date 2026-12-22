// Move inference off the camera/render thread. Keep a local fallback for older WebViews.
export async function createTracker(){
 if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
  try{return await workerTracker();}catch(e){console.warn('Using main-thread tracker fallback',e);}
 }
 return (await import('./tracking-runtime.js')).createTracker();
}
function workerTracker(){return new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('./tracking-worker.js',import.meta.url),{type:'module'});
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 let pending=null,id=0,closed=false,ready=false;
 const fail=e=>{clearTimeout(initTimer);if(!ready){closed=true;worker.terminate();reject(e);}if(pending){clearTimeout(pending.timer);pending.reject(e);pending=null;}};
 const initTimer=setTimeout(()=>fail(Error('Tracker startup timed out')),25000);
 const client={backend:'wasm-worker',
  reset(){if(!closed)worker.postMessage({type:'reset'});},
  close(){closed=true;clearTimeout(initTimer);worker.terminate();if(pending){clearTimeout(pending.timer);pending.resolve(null);pending=null;}},
  detect(input,hands=true){
   if(closed||pending)return Promise.resolve(null);
   const w=input.videoWidth||input.width,h=input.videoHeight||input.height;if(!w||!h)return Promise.resolve(null);
   const scale=Math.min(1,640/w),cw=Math.round(w*scale),ch=Math.round(h*scale);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   ctx.drawImage(input,0,0,cw,ch);const pixels=ctx.getImageData(0,0,cw,ch),frame=++id;
   return new Promise((res,rej)=>{pending={id:frame,resolve:res,reject:rej,timer:setTimeout(()=>fail(Error('Tracker frame timed out')),8000)};worker.postMessage({type:'frame',id:frame,buffer:pixels.data.buffer,width:cw,height:ch,hands},[pixels.data.buffer]);});
  }
 };
 worker.onerror=e=>fail(Error(e.message||'Tracker worker failed'));
 worker.onmessage=({data})=>{
  if(closed)return;
  if(data.type==='ready'){clearTimeout(initTimer);ready=true;client.backend=data.backend+'-worker';resolve(client);}
  if(data.type==='error')fail(Error(data.message));
  if(data.type==='result'&&pending?.id===data.id){clearTimeout(pending.timer);pending.resolve(data.result);pending=null;}
 };
 worker.postMessage({type:'init'});
});}
