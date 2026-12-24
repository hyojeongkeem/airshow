export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function handState(l,world){
 const p=world?.length===21?world:l;
 const dist=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y,p[a].z-p[b].z);
 const palm=Math.max(.001,dist(0,9));
 const extended=[[8,6],[12,10],[16,14],[20,18]].map(([tip,pip])=>(dist(0,tip)-dist(0,pip))/palm>.09);
 const count=extended.filter(Boolean).length;
 return count>=3?'open':extended[0]&&extended[1]&&count===2&&dist(8,12)/palm>.13?'victory':extended[0]&&count<=2&&dist(4,8)/palm>.23?'point':count===0?'fist':'other';
}
export class FaceSwipe{
 constructor(){this.lastSwitch=-Infinity;this.reset()}
 reset(){this.samples=[];this.prev=null;this.axis='x'}
 update({x,y,faceX,faceY,width,height,pose,now}){
  if(!width||!height||pose==='fist'||pose==='point')return 0;
  const u=(x-faceX)/width,v=(y-faceY)/height;
  if(Math.abs(u)>1.4||Math.abs(v)>1.2)return 0;
  const point={u,v,now};this.samples=this.samples.filter(p=>now-p.now<=780);
  this.prev=point;
  if(now-this.lastSwitch>=730){
   for(const p of this.samples){
    if(now-p.now<45)continue;
    const dx=u-p.u,dy=v-p.v,midU=(u+p.u)/2,midV=(v+p.v)/2;
    // A sweep need only reach the central face area, not start and end on
    // opposite sides; short occlusions can remove intermediate frames.
    const acrossX=Math.min(u,p.u)<.27&&Math.max(u,p.u)>-.27;
    const acrossY=Math.min(v,p.v)<.30&&Math.max(v,p.v)>-.30;
    const horiz=Math.abs(dx)>.29&&Math.abs(dx)>Math.abs(dy)*1.10&&acrossX&&Math.abs(midV)<.58&&Math.abs(dy)<.36;
    const vert=Math.abs(dy)>.27&&Math.abs(dy)>Math.abs(dx)*1.10&&acrossY&&Math.abs(midU)<.55&&Math.abs(dx)<.36;
    if(horiz||vert){this.lastSwitch=now;this.reset();this.axis=horiz?'x':'y';return Math.sign(horiz?dx:dy)}
   }
  }
  this.samples.push(point);return 0
 }
}
export class PlaneMotion{
 constructor(x,y){this.x=x;this.y=y;this.angle=-.2;this.bank=0;this.speed=0}
 step(target,dt,size){
  const dx=target.x-this.x,dy=target.y-this.y,d=Math.hypot(dx,dy);
  if(d>5){const a=Math.atan2(dy,dx),turn=angleDiff(this.angle,a);this.angle+=turn*(1-Math.exp(-dt*5.3));this.bank=lerp(this.bank,clamp(turn*.77,-.95,.95),1-Math.exp(-dt*6));const velocity=Math.min(size*1.4,d*4.1);this.speed=lerp(this.speed,velocity,1-Math.exp(-dt*8));const step=Math.min(d,this.speed*dt);this.x+=Math.cos(a)*step;this.y+=Math.sin(a)*step}
  else{this.speed*=Math.exp(-dt*5);this.bank*=Math.exp(-dt*4)}
 }
}

export class Aerobatics{
 constructor(){this.action=null}
 begin(type,plane,now,W,H){
  if(this.action)return false;
  const r=Math.min(W,H)*.25,rx=r*.78,ry=r*1.05;
  this.action={type,now,duration:type==='loop'?1900:1400,x:plane.x,y:plane.y,angle:plane.angle,rx,ry,cx:clamp(plane.x,rx+20,W-rx-20),cy:clamp(plane.y-ry,ry+20,H-ry-20),direction:plane.x>W*.5?-1:1,bank:plane.bank,W,H};return true
 }
 step(plane,now,dt){
  const a=this.action;if(!a)return false;
  const t=clamp((now-a.now)/a.duration,0,1);
  if(a.type==='loop'){
   const ease=clamp(t/.15,0,1),u=clamp((t-.15)/.85,0,1),ang=-Math.PI/2+u*Math.PI*2;
   const x=a.cx+Math.cos(ang)*a.rx*a.direction,y=a.cy-Math.sin(ang)*a.ry;
   const tx=-Math.sin(ang)*a.rx*a.direction,ty=-Math.cos(ang)*a.ry;
   plane.x=lerp(a.x,x,ease);plane.y=lerp(a.y,y,ease);plane.angle+=angleDiff(plane.angle,Math.atan2(ty,tx)+.02)*Math.min(1,dt*15);plane.roll=Math.sin(u*Math.PI*2)*.65;plane.speed=350;
  }else{
   const dx=a.direction*Math.min(a.W*.42,Math.abs((a.direction>0?a.W-25:25)-a.x));
   plane.x=a.x+dx*(.5-.5*Math.cos(Math.PI*t));plane.y=clamp(a.y-Math.sin(Math.PI*t)*a.H*.14,25,a.H-25);
   plane.angle+=angleDiff(plane.angle,a.direction>0?-.09:Math.PI+.09)*Math.min(1,dt*12);plane.roll=t*Math.PI*2;plane.speed=420;
  }
  if(t>=1){this.action=null;plane.roll=null;plane.bank=0}
  return true
 }
}
