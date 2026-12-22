// A late permission response must never attach a stream to an obsolete screen.
export class CameraSession {
  constructor(mediaDevices){this.mediaDevices=mediaDevices;this.generation=0;this.stream=null;this.pending=false;this.facing=null;this.deviceId=null;}
  stop(){this.cancelReady?.();this.cancelReady=null;this.generation++;this.pending=false;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;}
  async start(video,facing='user'){
    this.stop();const generation=this.generation;this.pending=true;
    const constraints=[{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}},{facingMode:{ideal:facing}},true];
    try{
      // Desktop cameras often ignore facingMode. Cycle an actual device after permission.
      if(this.facing&&this.facing!==facing&&this.deviceId&&this.mediaDevices.enumerateDevices){
        const devices=(await this.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='videoinput'&&d.deviceId);
        if(generation!==this.generation)return null;
        if(devices.length>1){const index=devices.findIndex(d=>d.deviceId===this.deviceId);constraints.unshift({deviceId:{exact:devices[(index+1)%devices.length].deviceId},width:{ideal:1280},height:{ideal:720}});}
      }
      let stream;
      for(let i=0;i<constraints.length;i++){
        try{stream=await this.mediaDevices.getUserMedia({video:constraints[i],audio:false});break;}
        catch(e){
          if(generation!==this.generation)return null;
          if(i===constraints.length-1||!['OverconstrainedError','ConstraintNotSatisfiedError','NotReadableError','TrackStartError','NotFoundError'].includes(e.name))throw e;
        }
      }
      if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return null;}
      this.stream=stream;this.facing=facing;this.deviceId=stream.getVideoTracks?.()[0]?.getSettings?.().deviceId||this.deviceId;video.srcObject=stream;
      try{await video.play();if(generation!==this.generation)return null;if(!await this.waitForFrame(video))return null;}catch(e){if(generation===this.generation)this.stop();throw e;}
      if(generation!==this.generation)return null;
      return stream;
    }finally{if(generation===this.generation)this.pending=false;}
  }
  waitForFrame(video){
    if(typeof video.readyState!=='number'||(video.readyState>=2&&video.videoWidth>0))return Promise.resolve(true);
    return new Promise((resolve,reject)=>{
      const cleanup=()=>{clearTimeout(timer);video.removeEventListener('loadeddata',check);video.removeEventListener('canplay',check);this.cancelReady=null;};
      const check=()=>{if(video.readyState>=2&&video.videoWidth>0){cleanup();resolve(true);}};
      const timer=setTimeout(()=>{cleanup();const e=Error('Camera started but no video frames arrived');e.name='NotReadableError';reject(e);},12000);
      this.cancelReady=()=>{cleanup();resolve(false);};video.addEventListener('loadeddata',check);video.addEventListener('canplay',check);check();
    });
  }

}
