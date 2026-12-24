// Canvas gear fitted to projected eye, nose, cheek and chin landmarks.
// All dimensions are derived from the face, not from fixed screen positions.
const mix=(a,b,t)=>a+(b-a)*t;
const gearSheet=new Image();gearSheet.src=new URL('./assets/pilot-gear-v3.png',import.meta.url).href;
const redHelmet=new Image();redHelmet.src=new URL('./assets/pilot-helmet-red.png',import.meta.url).href;
function line(ctx,pts,width,color){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function lensPath(ctx,x,y,w,h,side){
 ctx.beginPath();ctx.moveTo(x-w*.49,y-h*.32);ctx.bezierCurveTo(x-w*.44,y-h*.58,x+w*.37,y-h*.58,x+w*.49,y-h*.24);ctx.bezierCurveTo(x+w*.56,y+h*.04,x+w*.43,y+h*.48,x+w*.08,y+h*.50);ctx.bezierCurveTo(x-w*.33,y+h*.51,x-w*.47,y+h*.30,x-w*.49,y-h*.32);ctx.closePath();
}
function goggles(ctx,eye){
 const w=eye*.51,h=eye*.34;
 // Side straps and the metal nose bridge.
 line(ctx,[[-eye*.79,-eye*.046],[-eye*.47,-eye*.016],[eye*.47,-eye*.016],[eye*.79,-eye*.046]],eye*.085,'#25272b');
 line(ctx,[[-eye*.15,-eye*.075],[0,-eye*.102],[eye*.15,-eye*.075]],eye*.026,'#a8b0b2');
 for(const x of [-eye*.292,eye*.292]){
  lensPath(ctx,x,0,w,h);
  ctx.save();ctx.clip();
  const g=ctx.createLinearGradient(x-w*.3,-h*.5,x+w*.23,h*.55);g.addColorStop(0,'rgba(10,26,43,.83)');g.addColorStop(.28,'rgba(54,95,119,.73)');g.addColorStop(.5,'rgba(121,166,186,.48)');g.addColorStop(.52,'rgba(75,113,136,.68)');g.addColorStop(1,'rgba(13,23,34,.90)');ctx.fillStyle=g;ctx.fillRect(x-w,-h,w*2,h*2);
  ctx.globalAlpha=.38;ctx.fillStyle='#cfedf3';ctx.beginPath();ctx.moveTo(x-w*.52,-h*.28);ctx.lineTo(x+w*.50,-h*.48);ctx.lineTo(x+w*.50,-h*.29);ctx.lineTo(x-w*.52,-h*.02);ctx.fill();ctx.globalAlpha=1;ctx.restore();
  lensPath(ctx,x,0,w,h);ctx.strokeStyle='#10181c';ctx.lineWidth=eye*.055;ctx.stroke();lensPath(ctx,x,0,w,h);ctx.strokeStyle='#73858a';ctx.lineWidth=eye*.012;ctx.stroke();
 }
}
function oxygen(ctx,eye,face){
 const nose=face.noseY,chin=face.chinY,cy=face.mouthY,top=Math.max(eye*.22,nose-eye*.13),bottom=Math.min(chin+eye*.01,cy+eye*.34),w=eye*.40;
 // Webbing and rubber harness follow the cheek area.
 for(const side of [-1,1]){
  line(ctx,[[side*eye*.72,face.cheekY-eye*.17],[side*eye*.51,cy-eye*.1],[side*w*.7,cy]],eye*.085,'#363d37');line(ctx,[[side*eye*.70,face.cheekY+eye*.18],[side*eye*.52,cy+eye*.15],[side*w*.7,bottom-eye*.08]],eye*.068,'#55594d');
  ctx.fillStyle='#b3b0a0';ctx.fillRect(side*eye*.53-eye*.028,cy-eye*.13,eye*.055,eye*.09)
 }
 ctx.beginPath();ctx.moveTo(0,top);ctx.bezierCurveTo(w*.24,top-eye*.015,w*.48,nose+eye*.15,w*.93,cy-eye*.1);ctx.quadraticCurveTo(w*1.1,cy+eye*.14,w*.65,bottom-eye*.04);ctx.quadraticCurveTo(0,bottom+eye*.085,-w*.65,bottom-eye*.04);ctx.quadraticCurveTo(-w*1.1,cy+eye*.14,-w*.93,cy-eye*.1);ctx.bezierCurveTo(-w*.48,nose+eye*.15,-w*.24,top-eye*.015,0,top);ctx.closePath();
 ctx.fillStyle='#202a26';ctx.shadowColor='#17211f88';ctx.shadowBlur=eye*.025;ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#25322f';ctx.lineWidth=eye*.047;ctx.stroke();
 const shell=ctx.createLinearGradient(-w,top,w,bottom);shell.addColorStop(0,'#93978a');shell.addColorStop(.37,'#616d5f');shell.addColorStop(.68,'#48574c');shell.addColorStop(1,'#25332e');ctx.fillStyle=shell;ctx.fill();
 ctx.strokeStyle='#a4afa25e';ctx.lineWidth=eye*.012;ctx.stroke();
 for(const side of [-1,1])for(let i=0;i<3;i++){const x=side*w*(.52+i*.11),y=cy+eye*.06+i*eye*.018;line(ctx,[[x,y-eye*.054],[x+side*eye*.015,y+eye*.03]],eye*.018,'#303a34')}
 const fittingY=bottom-eye*.10,r=eye*.12;
 ctx.beginPath();ctx.arc(0,fittingY,r,0,Math.PI*2);ctx.fillStyle='#222c29';ctx.fill();ctx.strokeStyle='#9ba397';ctx.lineWidth=eye*.019;ctx.stroke();
 ctx.beginPath();ctx.arc(0,fittingY,r*.65,0,Math.PI*2);ctx.fillStyle='#59645c';ctx.fill();
 // Short ribbed breathing connector.
 const hose=ctx.createLinearGradient(-r,fittingY,r,fittingY);hose.addColorStop(0,'#1e2825');hose.addColorStop(.45,'#7b8174');hose.addColorStop(1,'#29332e');
 ctx.fillStyle=hose;ctx.beginPath();ctx.roundRect(-r*.59,fittingY+r*.45,r*1.18,eye*.23,eye*.035);ctx.fill();for(let i=0;i<5;i++)line(ctx,[[-r*.59,fittingY+r*.55+i*eye*.043],[r*.59,fittingY+r*.55+i*eye*.043]],eye*.015,'#252e29aa');
}
const limited=(v,a,b)=>Math.min(b,Math.max(a,v));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function faceGeometry(points){
 const required=[33,263,1,13,152,234,454,10];
 if(required.some(i=>!Number.isFinite(points?.[i]?.x)||!Number.isFinite(points?.[i]?.y)))return null;
 let a=points[33],b=points[263];if(a.x>b.x)[a,b]=[b,a];
 const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},eye=Math.hypot(b.x-a.x,b.y-a.y);
 if(eye<12)return null;
 const ang=Math.atan2(b.y-a.y,b.x-a.x),co=Math.cos(ang),si=Math.sin(ang);
 const local=p=>({x:(p.x-center.x)*co+(p.y-center.y)*si,y:-(p.x-center.x)*si+(p.y-center.y)*co});
 const nose=local(points[1]),mouth=local(points[13]),chin=local(points[152]),cheek=local(points[234]);
 const width=Math.hypot(points[454].x-points[234].x,points[454].y-points[234].y),height=Math.hypot(points[10].x-points[152].x,points[10].y-points[152].y);
 if(width<eye*.8||height<eye*.55||chin.y<eye*.15)return null;
 return {center,eye,ang,noseY:nose.y,mouthY:mouth.y,chinY:chin.y,cheekY:cheek.y,noseX:nose.x,boxX:(points[234].x+points[454].x)/2,boxY:(points[10].y+points[152].y)/2,width,height};
}
export function smoothFace(a,b,k=.7){
 if(!a)return b;
 const o={center:{x:mix(a.center.x,b.center.x,k),y:mix(a.center.y,b.center.y,k)}};
 for(const key of Object.keys(b))if(key!=='center')o[key]=key==='ang'?a.ang+angleDelta(a.ang,b.ang)*k:mix(a[key],b[key],k);
 return o;
}
// Fast movements catch up quickly; very small changes are noise-filtered.
// Hold a short occlusion, then fade instead of leaving an orphaned mask.
export class FaceTracker{
 constructor(){this.reset()}
 reset(){this.target=null;this.rendered=null;this.at=-Infinity;this.velocity={x:0,y:0};this.renderAt=-Infinity;this.occluded=false}
 update(next,now,occluded=false){
  if(!next||occluded){this.occluded=occluded;this.velocity={x:0,y:0};return false}
  const old=this.target,dt=now-this.at;
  if(!old||dt>650||Math.hypot(next.center.x-old.center.x,next.center.y-old.center.y)>old.width*1.35){
   this.target=next;this.rendered=next;this.velocity={x:0,y:0};
  }else{
   const move=Math.hypot(next.center.x-old.center.x,next.center.y-old.center.y)/Math.max(1,old.width);
   const size=Math.abs(next.width-old.width)/Math.max(1,old.width);
   const turn=Math.abs(angleDelta(old.ang,next.ang));
   const k=limited(.48+Math.max(move*3.9,size*3.4,turn*1.8),.48,.94);
   this.target=smoothFace(old,next,k);
   const max=old.width*.006;
   this.velocity={x:limited((this.target.center.x-old.center.x)/Math.max(45,dt),-max,max),y:limited((this.target.center.y-old.center.y)/Math.max(45,dt),-max,max)};
  }
  this.at=now;this.occluded=false;return true;
 }
 sample(now){
  if(!this.target)return null;
  const age=now-this.at;if(age>880){this.reset();return null}
  const dt=limited(now-this.renderAt,8,50);this.renderAt=now;
  const lead=this.occluded?0:Math.min(35,Math.max(0,age))*(1-limited((age-100)/160,0,1));
  const dx=this.velocity.x*lead,dy=this.velocity.y*lead;
  const next={...this.target,center:{x:this.target.center.x+dx,y:this.target.center.y+dy},boxX:this.target.boxX+dx,boxY:this.target.boxY+dy};
  this.rendered=smoothFace(this.rendered,next,1-Math.exp(-dt/26));
  return {face:this.rendered,alpha:1-limited((age-450)/430,0,1)};
 }
}
export function drawGear(ctx,face,mode,alpha=1){
 if(!face||mode===0)return;
 ctx.save();ctx.globalAlpha*=alpha;ctx.translate(face.center.x,face.center.y);ctx.rotate(face.ang);
 if(gearSheet.complete&&gearSheet.naturalWidth){
  if(mode===1){
   const width=Math.max(face.eye*1.38,face.width*1.26),height=width*.315;
   ctx.translate(limited(face.noseX*.30,-face.eye*.17,face.eye*.17),0);
   ctx.drawImage(gearSheet,65,74,895,265,-width/2,-height*.39,width,height);
  }else{
   const width=Math.max(face.eye*1.61,face.width*1.22);
   const ideal=(face.chinY+face.eye*.06)/.47,height=Math.max(width*1.10,Math.min(width*1.45,ideal));
   ctx.translate(limited(face.noseX*.32,-face.eye*.18,face.eye*.18),0);
   if(mode===3&&redHelmet.complete&&redHelmet.naturalWidth)ctx.drawImage(redHelmet,145,0,1005,1199,-width/2,-height*.39,width,height);else ctx.drawImage(gearSheet,57,402,910,1105,-width/2,-height*.39,width,height);
  }
 }else if(mode===1)goggles(ctx,face.eye);else{ctx.translate(face.noseX*.38,0);oxygen(ctx,face.eye,face)}
 ctx.restore()
}
