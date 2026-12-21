// A late permission response must never attach a stream to an obsolete screen.
export class CameraSession {
  constructor(mediaDevices){this.mediaDevices=mediaDevices;this.generation=0;this.stream=null;this.pending=false;}
  stop(){this.generation++;this.pending=false;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;}
  async start(video,facing='user'){
    this.stop();const generation=this.generation;this.pending=true;
    const constraints=[{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}},{facingMode:{ideal:facing}},true];
    try{
      let stream;
      for(let i=0;i<constraints.length;i++){
        try{stream=await this.mediaDevices.getUserMedia({video:constraints[i],audio:false});break;}
        catch(e){
          if(generation!==this.generation)return null;
          if(i===constraints.length-1||!['OverconstrainedError','ConstraintNotSatisfiedError','NotReadableError','TrackStartError','NotFoundError'].includes(e.name))throw e;
        }
      }
      if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return null;}
      this.stream=stream;video.srcObject=stream;
      try{await video.play();}catch(e){if(generation===this.generation)this.stop();throw e;}
      if(generation!==this.generation)return null;
      return stream;
    }finally{if(generation===this.generation)this.pending=false;}
  }
}
