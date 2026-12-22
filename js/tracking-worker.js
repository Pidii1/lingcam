import {createTracker} from './tracking-runtime.js';
let tracker;
self.onmessage=async({data})=>{
 try{
  if(data.type==='init'){tracker=await createTracker();self.postMessage({type:'ready',backend:tracker.backend});}
  if(data.type==='reset')tracker?.reset();
  if(data.type==='frame'){const result=await tracker.detect(new ImageData(new Uint8ClampedArray(data.buffer),data.width,data.height),data.hands);self.postMessage({type:'result',id:data.id,result});}
 }catch(e){self.postMessage({type:'error',id:data.id,message:e.message});}
};
