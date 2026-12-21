export function normalizeTracking(hands,face,width,height){
  const result={hands:hands.map(h=>h.keypoints.map(p=>({x:p.x/width,y:p.y/height,z:(p.z||0)/width}))),face:null};
  if(face){
    const b=face.box,cx=(b.xMin+b.width/2)/width,cy=(b.yMin+b.height/2)/height;
    result.face=[{x:b.xMin/width,y:cy},{x:(b.xMin+b.width)/width,y:cy},{x:cx,y:b.yMin/height},{x:cx,y:(b.yMin+b.height)/height}];
  }
  return result;
}
