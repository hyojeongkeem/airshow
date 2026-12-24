// Original, low-poly miniature airshow jet, projected and shaded in three dimensions.
const polygons=[];
function face(v,c){polygons.push({v,c})}
function skin(rings,color,N=10){
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<N;j++){
  const ring=(r,i)=>[r[1]*Math.cos(i/N*6.283),r[0],r[3]+r[2]*Math.sin(i/N*6.283)];
  face([ring(rings[k],j),ring(rings[k],j+1),ring(rings[k+1],j+1),ring(rings[k+1],j)],color);
 }
}
function slab(outline,z,thickness,c){face(outline.map(([x,y])=>[x,y,z]),c);face(outline.map(([x,y])=>[x,y,z-thickness]).reverse(),c);for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];face([[...a,z],[...b,z],[...b,z-thickness],[...a,z-thickness]],c)}}
for(const side of [-1,1]){
 const map=a=>a.map(([x,y])=>[x*side,y]);
 slab(map([[.12,.29],[.67,-.18],[.78,-.35],[.26,-.31],[.13,-.58]]),-.035,.042,[169,181,188]);
 slab(map([[.15,-.49],[.44,-.67],[.46,-.83],[.13,-.77]]),.045,.035,[135,151,164]);
 // fin is swept up and outward
 face([[side*.15,-.43,.02],[side*.27,-.67,.34],[side*.29,-.85,.31],[side*.16,-.79,.02]],[119,139,155]);
 face([[side*.15,-.43,.02],[side*.16,-.79,.02],[side*.31,-.85,.31],[side*.29,-.67,.34]],[173,188,198]);
}
skin([[-.94,.10,.10,0],[-.76,.15,.13,0],[-.34,.21,.14,0],[.35,.15,.13,0],[.73,.07,.085,0],[1.02,.008,.012,0]],[167,179,191]);
skin([[.04,.075,.035,.115],[.25,.112,.083,.12],[.45,.088,.069,.105],[.64,.021,.017,.07]],[33,59,81]);
// Thin red and blue airshow wing flashes.
for(const side of [-1,1]){face([[side*.48,-.06,-.027],[side*.63,-.18,-.027],[side*.73,-.29,-.027],[side*.60,-.26,-.027]],[160,48,43]);face([[side*.32,-.055,-.026],[side*.43,-.15,-.026],[side*.53,-.23,-.026],[side*.43,-.22,-.026]],[46,69,116])}
const normal=(a,b,c)=>{const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]};
export function drawAircraft(ctx,p,scale){
 const cos=Math.cos(p.angle),sin=Math.sin(p.angle),rb=(p.roll??p.bank*.95)+.14,cr=Math.cos(rb),sr=Math.sin(rb);
 function project(v){let [x,y,z]=v;const xx=x*cr-z*sr,zz=x*sr+z*cr;const forward=y*.88-zz*.40,side=xx;return [p.x+(forward*cos-side*sin)*scale,p.y+(forward*sin+side*cos)*scale,zz*.88+y*.40];}
 const faces=polygons.map(({v,c})=>{const pts=v.map(project),n=normal(...pts.slice(0,3).map(q=>[q[0]/scale,q[1]/scale,q[2]])),h=Math.hypot(...n)||1,lit=Math.abs((n[0]*-.21+n[1]*-.4+n[2]*.85)/h);return {pts,depth:pts.reduce((s,q)=>s+q[2],0)/pts.length,c:c.map(v=>Math.round(Math.min(255,v*(.66+lit*.55)+12)))}}).sort((a,b)=>a.depth-b.depth);
 ctx.save();ctx.lineJoin='round';
 for(const f of faces){ctx.beginPath();f.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+f.c.join(',')+')';ctx.fill();ctx.lineWidth=.45;ctx.strokeStyle=ctx.fillStyle;ctx.stroke()}
 ctx.restore()
}
