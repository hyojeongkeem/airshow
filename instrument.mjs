const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

export function instrumentLayout(w,h){
 const width=Math.min(148,Math.max(76,w*.255),h*.255);
 const height=width*.79;
 return {x:Math.min(16,w*.035),y:h-height-Math.max(28,Math.min(52,h*.06)),width,height};
}
export function instrumentReading(plane){
 const roll=Number.isFinite(plane?.roll)?plane.roll:(plane?.bank||0);
 return {bank:clamp(roll,-.72,.72),pitch:clamp(-Math.sin(plane?.angle||0),-1,1)};
}
export function drawInstrument(ctx,w,h,plane){
 const {x,y,width,height}=instrumentLayout(w,h);
 const {bank,pitch}=instrumentReading(plane);
 ctx.save();
 ctx.translate(x,y);ctx.scale(width/120,height/95);
 const rr=(x,y,w,h,r)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r)};
 const bezel=ctx.createLinearGradient(0,0,0,95);
 bezel.addColorStop(0,'#62665a');bezel.addColorStop(.12,'#383e36');bezel.addColorStop(.8,'#292c26');bezel.addColorStop(1,'#171b18');
 ctx.shadowColor='rgba(0,0,0,.42)';ctx.shadowBlur=8;ctx.shadowOffsetY=3;
 rr(0,0,120,95,9);ctx.fillStyle=bezel;ctx.fill();
 ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle='#181c18';ctx.lineWidth=1.2;ctx.stroke();
 rr(3,3,114,89,7);ctx.strokeStyle='#81837466';ctx.lineWidth=.7;ctx.stroke();
 for(const [sx,sy] of [[8,8],[112,8],[8,87],[112,87]]){
  ctx.beginPath();ctx.arc(sx,sy,2.5,0,Math.PI*2);ctx.fillStyle='#20251f';ctx.fill();
  ctx.strokeStyle='#909184';ctx.lineWidth=.55;ctx.stroke();ctx.beginPath();ctx.moveTo(sx-1.2,sy+1.2);ctx.lineTo(sx+1.2,sy-1.2);ctx.stroke();
 }
 rr(14,9,92,77,8);ctx.fillStyle='#0d1510';ctx.fill();ctx.strokeStyle='#171b15';ctx.lineWidth=2;ctx.stroke();
 ctx.save();rr(16,11,88,73,6);ctx.clip();
 const glass=ctx.createRadialGradient(60,46,4,60,46,57);
 glass.addColorStop(0,'#203c2b');glass.addColorStop(.72,'#142b1d');glass.addColorStop(1,'#0a1c12');
 ctx.fillStyle=glass;ctx.fillRect(16,11,88,73);
 ctx.save();ctx.translate(60,47.5);ctx.rotate(-bank);ctx.translate(0,pitch*16);
 ctx.strokeStyle='#90d7a0';ctx.lineWidth=1.1;ctx.lineCap='round';
 ctx.shadowColor='#6ed88a';ctx.shadowBlur=3;
 ctx.beginPath();ctx.moveTo(-64,0);ctx.lineTo(64,0);ctx.stroke();
 for(let j=-3;j<=3;j++){if(!j)continue;const l=j%2?7:12,yy=j*9;ctx.beginPath();ctx.moveTo(-l,yy);ctx.lineTo(l,yy);ctx.stroke()}
 ctx.shadowBlur=0;ctx.fillStyle='#6fbe8412';ctx.fillRect(-70,0,140,100);ctx.restore();
 // Fixed aircraft reference and small bank scale.
 ctx.strokeStyle='#b6f3b4';ctx.lineWidth=1.6;ctx.lineJoin='round';ctx.lineCap='round';
 ctx.shadowColor='#99ed9d';ctx.shadowBlur=3;
 ctx.beginPath();ctx.moveTo(32,48);ctx.lineTo(50,48);ctx.lineTo(56,53);ctx.lineTo(60,45);ctx.lineTo(64,53);ctx.lineTo(70,48);ctx.lineTo(88,48);ctx.stroke();
 ctx.beginPath();ctx.moveTo(60,44);ctx.lineTo(60,58);ctx.stroke();
 ctx.shadowBlur=0;
 ctx.strokeStyle='#81cf916f';ctx.lineWidth=.8;
 for(let i=-3;i<=3;i++){const a=-Math.PI/2+i*.19,r=32;ctx.beginPath();ctx.moveTo(60+Math.cos(a)*r,48+Math.sin(a)*r);ctx.lineTo(60+Math.cos(a)*(r-(i===0?5:3)),48+Math.sin(a)*(r-(i===0?5:3)));ctx.stroke()}
 ctx.fillStyle='#02090524';for(let j=12;j<85;j+=3)ctx.fillRect(16,j,88,.7);
 ctx.restore();rr(16,11,88,73,6);ctx.strokeStyle='#779b663d';ctx.lineWidth=.8;ctx.stroke();ctx.restore();
}
