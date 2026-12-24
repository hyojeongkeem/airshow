import {clamp,angleDiff,lerp} from './flight.mjs';
export function palmOrientation(l,world){
 const p=world?.length===21?world:l;
 const a={x:p[5].x-p[0].x,y:p[5].y-p[0].y,z:p[5].z-p[0].z},b={x:p[17].x-p[0].x,y:p[17].y-p[0].y,z:p[17].z-p[0].z};
 const n={x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x},d=Math.hypot(n.x,n.y,n.z)||1;
 return {front:Math.abs(n.z)/d,up:Math.abs(n.y)/d}
}
export function circleMotion(samples,scale){
 if(samples.length<4)return false;
 const first=samples[0],last=samples.at(-1);if(last.now-first.now<190||last.now-first.now>3200)return false;
 const xs=samples.map(p=>p.x),ys=samples.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=x1-x0,h=y1-y0;
 const minimum=Math.max(11,scale*.17);
 if(w<minimum||h<minimum||Math.min(w,h)/Math.max(w,h)<.25)return false;
 const cx=(x0+x1)/2,cy=(y0+y1)/2,r=Math.max(w,h)/2;
 if(Math.hypot(first.x-last.x,first.y-last.y)>r*1.50)return false;
 let sum=0,travel=0,prev=null,length=0;const quadrants=new Set();
 for(let i=0;i<samples.length;i++){const p=samples[i],a=Math.atan2((p.y-cy)/h,(p.x-cx)/w);quadrants.add(Math.floor((a+Math.PI)/(Math.PI/2))%4);if(prev!==null){const delta=angleDiff(prev,a);sum+=delta;travel+=Math.abs(delta);length+=Math.hypot(p.x-samples[i-1].x,p.y-samples[i-1].y)}prev=a}
 return Math.abs(sum)>3.45&&Math.abs(sum)/Math.max(travel,.001)>.67&&quadrants.size>=3&&length>Math.max(w,h)*1.7
}
export function handQuality(l,world){
 const p=world?.length===21?world:l,dist=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y,p[a].z-p[b].z),scale=Math.max(.001,dist(0,9)),fingers=[[8,6,5],[12,10,9],[16,14,13],[20,18,17]];
 const extended=fingers.map(([tip,pip,mcp])=>{
  const a=[p[pip].x-p[mcp].x,p[pip].y-p[mcp].y,p[pip].z-p[mcp].z],b=[p[tip].x-p[pip].x,p[tip].y-p[pip].y,p[tip].z-p[pip].z],d=Math.hypot(...a)*Math.hypot(...b);
  return dist(0,tip)>dist(0,pip)*1.04||(d>1e-8&&(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/d>.40&&dist(0,tip)>dist(0,pip)*.98)
 });
 const curled=fingers.map(([tip,pip])=>dist(tip,9)<scale*.87&&dist(0,tip)<dist(0,pip)*1.10);
 return {point:extended[0]&&extended.slice(1).filter(Boolean).length<=1,closed:curled.every(Boolean),open:extended.filter(Boolean).length>=3}
}
export class AirshowGestures{
 constructor(){this.clear();this.last=-Infinity}
 clear(){this.points=[];this.palmPoints=[];this.push=[];this.pose='other';this.since=0;this.fistSince=null;this.fistFrames=0;this.armedAt=-Infinity;this.openSince=null;this.lastSeen=-Infinity;this.openFired=false;this.pointAt=-Infinity;this.upFrames=0}
 update({pose,x,y,tip,upIndex,pointCandidate=pose==='point',closedSure=pose==='fist',front,up,size,now,nearFace}){
  if(nearFace){this.clear();return null}
  if(now-this.lastSeen>560)this.clear();this.lastSeen=now;
  if(pose!==this.pose){this.pose=pose;this.since=now;this.openFired=false}
  if(closedSure&&pose==='fist'){
   if(this.fistSince===null){this.fistSince=now;this.fistFrames=0}
   this.fistFrames++;if(now-this.fistSince>=260&&this.fistFrames>=3)this.armedAt=now;
  }else{this.fistSince=null;this.fistFrames=0}
  if(pointCandidate&&tip&&pose!=='open'&&!closedSure){
   this.pointAt=now;this.points.push({...tip,upIndex,now});this.palmPoints.push({x,y,upIndex,now});
   this.points=this.points.filter(p=>now-p.now<=3150);this.palmPoints=this.palmPoints.filter(p=>now-p.now<=3150);
   if(now-this.last>1700){
    for(const source of [this.points,this.palmPoints])for(let i=0;i<Math.min(source.length-3,40);i++){const path=source.slice(i);if(path.filter(p=>p.upIndex).length>=path.length*.42&&circleMotion(path,size)){this.last=now;this.points=[];this.palmPoints=[];this.armedAt=-Infinity;return 'loop'}}
   }
  }else if(now-this.pointAt>660||pose==='open'&&now-this.since>300){this.points=[];this.palmPoints=[];}
  if(pose==='point')this.armedAt=-Infinity;
  if(pose==='open'){
   if(this.openSince===null){this.openSince=now;this.upFrames=0}
   if(up>.46&&front<.71)this.upFrames++;else this.upFrames=0;
   if(!this.openFired&&now-this.armedAt<1050&&now-this.openSince>=130&&this.upFrames>=2&&now-this.last>1700){this.openFired=true;this.armedAt=-Infinity;this.last=now;this.push=[];return 'formation'}
   if(front>.43){
    this.push.push({size,x,y,now});this.push=this.push.filter(p=>now-p.now<850);
    if(!this.openFired&&now-this.last>1700){
     const p=this.push.find(p=>now-p.now>150&&now-p.now<850&&size/p.size>1.30&&size-p.size>12&&Math.hypot(x-p.x,y-p.y)<size*.75);
     if(p){this.last=now;this.openFired=true;this.push=[];this.armedAt=-Infinity;return 'flyby'}
    }
   }else this.push=[];
  }else{this.push=[];this.openSince=null;this.upFrames=0}
  return null;
 }
}
// A flat hand pointing inward toward either temple. Work in head-local
// coordinates so a tilted head/front-camera mirroring do not change the pose.
export function salutePose(hand,face,open){
 if(!open||!face||hand?.length!==21)return null;
 const {center,ang,width,height}=face;
 if(!(width>0&&height>0))return null;
 const co=Math.cos(ang),si=Math.sin(ang),local=p=>({x:(p.x-center.x)*co+(p.y-center.y)*si,y:-(p.x-center.x)*si+(p.y-center.y)*co});
 const tips=[8,12,16,20].map(i=>local(hand[i])),wrist=local(hand[0]),base=local(hand[9]);
 const tip={x:(tips[0].x+tips[1].x+tips[2].x)/3,y:(tips[0].y+tips[1].y+tips[2].y)/3};
 const palm=Math.hypot(base.x-wrist.x,base.y-wrist.y),length=Math.hypot(tip.x-wrist.x,tip.y-wrist.y);
 const side=Math.sign(wrist.x)||1;
 if(palm<8||length<palm*1.18||length>width*1.5)return null;
 const spread=Math.max(...tips.slice(0,3).map(p=>Math.hypot(p.x-tip.x,p.y-tip.y)));
 if(spread>palm*.54)return null;
 if(tip.x*side<width*.22||tip.x*side>width*.83||tip.y<-height*.39||tip.y>height*.08)return null;
 if((wrist.x-tip.x)*side<length*.28||Math.abs(wrist.y-tip.y)>length*.97)return null;
 return {x:tip.x,y:tip.y,side,scale:width};
}
export class SaluteGesture{
 constructor(){this.reset()}
 reset(){this.start=null;this.lastSeen=-Infinity;this.latched=false;this.lastFire=-Infinity;this.frames=0}
 update(p,now){
  if(!p){
   if(now-this.lastSeen>220){this.start=null;this.frames=0;this.latched=false}
   return {claim:now-this.lastSeen<170&&this.start!==null,fire:false};
  }
  if(now-this.lastSeen>240){this.start=null;this.frames=0;this.latched=false}
  this.lastSeen=now;
  if(this.latched)return {claim:true,fire:false};
  if(!this.start||p.side!==this.start.side||Math.hypot(p.x-this.start.x,p.y-this.start.y)>p.scale*.18){this.start={...p,now};this.frames=0}
  this.frames++;
  if(now-this.start.now>=620&&this.frames>=4&&now-this.lastFire>2700){this.latched=true;this.lastFire=now;return {claim:true,fire:true}}
  return {claim:true,fire:false};
 }
}

export class AirshowAct{
 constructor(){this.action=null}
 begin(type,plane,now,W,H,point){
  if(this.action)return false;
  const r=Math.min(W,H)*.24,rx=r*.79,ry=r*1.03;
  this.action={type,now,duration:type==='loop'?1900:type==='flyby'?2450:type==='salute'?2800:2400,x:plane.x,y:plane.y,angle:plane.angle,rx,ry,cx:clamp(plane.x,rx+20,W-rx-20),cy:clamp(plane.y-ry,ry+20,H-ry-20),W,H,px:clamp(point?.x??W*.5,0,W),py:clamp(point?.y??H*.8,0,H)};
  if(type==='salute'){const a=this.action,side=a.px>W*.5?-1:1,min=Math.min(W,H);a.side=side;a.handX=clamp(a.px+side*((point?.width||min*.30)*.74+min*.095),W*.15,W*.85);a.handY=clamp(a.py+(point?.height||min*.4)*.16,H*.18,H*.69);a.endX=clamp(a.handX+side*W*.11,W*.09,W*.91);a.endY=clamp(a.handY-H*.23,H*.09,H*.8);a.initialRoll=plane.roll??plane.bank??0}
  return true
 }
 step(p,now,dt){
  const a=this.action;if(!a)return null;
  const t=clamp((now-a.now)/a.duration,0,1);let copies=[],visible=true,scale=1;
  if(a.type==='loop'){
   const ease=clamp(t/.15,0,1),u=clamp((t-.15)/.85,0,1),ang=-Math.PI/2+u*Math.PI*2;
   const x=a.cx+Math.cos(ang)*a.rx,y=a.cy-Math.sin(ang)*a.ry;
   p.x=lerp(a.x,x,ease);p.y=lerp(a.y,y,ease);p.angle+=angleDiff(p.angle,Math.atan2(-Math.cos(ang)*a.ry,-Math.sin(ang)*a.rx))*Math.min(1,dt*15);p.roll=Math.sin(u*Math.PI*2)*.65;p.speed=350;
  }else if(a.type==='flyby'){
   if(t<.43){const u=t/.43,curve=u*u*(3-2*u);p.x=lerp(a.x,a.W*.5,curve);p.y=lerp(a.y,a.H*.61,curve);p.angle+=angleDiff(p.angle,-Math.PI/2)*Math.min(1,dt*9);scale=lerp(1,3.2,curve);p.roll=Math.sin(u*Math.PI)*.25}
   else if(t<.71){const u=(t-.43)/.28;p.y=lerp(a.H*.61,-a.H*.45,u*u);p.x=a.W*.5;p.angle=-Math.PI/2;scale=lerp(3.2,.52,u);p.roll=0}
   else{visible=false;p.x=a.W+110;p.y=a.H*.26}
   p.speed=650
  }else if(a.type==='salute'){
   // Draw close alongside the user, rock both wings, then climb gently away.
   const sm=u=>u*u*(3-2*u),side=a.side;
   const nearX=a.handX,nearY=a.handY,farX=clamp(nearX+side*a.W*.055,a.W*.11,a.W*.89),farY=Math.max(a.H*.12,nearY-a.H*.10);
   let x,y,roll;
   if(t<.36){
    const u=t/.36,e=sm(u);x=lerp(a.x,nearX,e);y=lerp(a.y,nearY,e);roll=lerp(a.initialRoll,0,e);scale=lerp(1,1.45,e);
   }else if(t<.79){
    const u=(t-.36)/.43;x=lerp(nearX,farX,u);y=lerp(nearY,farY,u);roll=Math.sin(u*Math.PI*4)*1.08*Math.sin(Math.PI*u)**.38;scale=1.45;
   }else{
    const u=(t-.79)/.21,e=sm(u);x=lerp(farX,a.endX,e);y=lerp(farY,a.endY,e);roll=0;scale=lerp(1.45,1,e);
   }
   const dx=x-p.x,dy=y-p.y;if(Math.hypot(dx,dy)>.1)p.angle+=angleDiff(p.angle,Math.atan2(dy,dx))*Math.min(1,dt*9);
   p.speed=Math.max(35,Math.hypot(dx,dy)/Math.max(dt,.001));p.x=x;p.y=y;p.roll=roll;
  }else{
   const u=t,spread=clamp(u*4,0,1),y=lerp(a.py,-a.H*.45,u*u*.35+u*.65),x=a.px;
   p.x=x;p.y=y;p.angle=-Math.PI/2;p.roll=0;p.speed=480;scale=lerp(.72,.60,u);
   const gap=Math.min(Math.min(a.W,a.H)*.115,Math.max(14,Math.min(a.px,a.W-a.px)*.43))*spread;
   for(let j=1;j<=4;j++){const side=j%2===1?-1:1,rank=Math.ceil(j/2);copies.push({x:x+side*gap*rank,y:y+gap*rank*.72,angle:-Math.PI/2,bank:0,roll:side*.08,speed:480})}
  }
  if(t>=1){this.action=null;p.roll=null;p.bank=0;if(a.type==='formation') {p.x=a.W+100;p.y=a.H*.25;visible=false;copies=[]}}
  return {type:a.type,visible,scale,copies}
 }
}
