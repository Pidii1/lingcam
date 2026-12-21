// Local TensorFlow WASM inference: no WebGL, CDN or worker graphics context required.
import { createModels } from '../vendor/tracking/runtime.mjs';
import { normalizeTracking } from './tracking-results.js';
export async function createTracker() {
  const models = await createModels(new URL('../vendor/tracking/', import.meta.url).href);
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  let closed=false,busy=false,disposed=false,frames=0,lastFace=null,needsReset=false;
  const release=()=>{if(!disposed){disposed=true;models.hand.dispose();models.face.dispose();}};
  const tracker={backend:models.backend,
    reset(){needsReset=true;lastFace=null;frames=0;},
    close(){closed=true;if(!busy)release();},
    async detect(input,includeHands=true){
      if(closed||busy)return null;
      busy=true;
      try{
        if(needsReset){models.hand.reset();needsReset=false;}
        const w=input.videoWidth||input.width,h=input.videoHeight||input.height;
        if(!w||!h)return null;
        const scale=Math.min(1,480/w);canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
        context.drawImage(input,0,0,canvas.width,canvas.height);
        const hands=includeHands?await models.hand.estimateHands(canvas,{flipHorizontal:false}):[];
        if(closed)return null;
        if(frames++%3===0)lastFace=(await models.face.estimateFaces(canvas,{flipHorizontal:false}))[0]||null;
        return normalizeTracking(hands,lastFace,canvas.width,canvas.height);
      }finally{busy=false;if(closed)release();}
    }
  };
  try{
    // Warm up real inference, not only model loading, before reporting readiness.
    const blank=document.createElement('canvas');blank.width=blank.height=64;
    await tracker.detect(blank);tracker.reset();return tracker;
  }catch(e){tracker.close();throw e;}
}
