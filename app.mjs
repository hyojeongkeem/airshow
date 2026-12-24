import {clamp,lerp,handState,FaceSwipe,PlaneMotion} from './flight.mjs?v=4';
import {drawAircraft} from './aircraft.mjs?v=3';
import {faceGeometry,FaceTracker,drawGear} from './gear.mjs?v=5';
import {AirshowGestures,AirshowAct,palmOrientation,handQuality,salutePose,SaluteGesture} from './gestures.mjs?v=6';
import {drawInstrument} from './instrument.mjs?v=1';
const $=id=>document.getElementById(id),canvas=$('stage'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera');
let W=1,H=1,DPR=1,live=false,busy=false,facing='user',stream=null,session=0,handModel=null,faceModel=null,modelPromise=null,lastHand=-Infinity,lastFace=-Infinity,lastHV=-1,lastFV=-1,lastFrame=0,face=null,faceAt=0,handTarget=null,handAt=0,mode=0,prevMode=0,wipeAt=-Infinity,wipeDir=1,plane=null,smoke=[],smokeAt=0,pointer=null,lastNotice=0,captureMode='photo',rec=null,recAt=0,result=null,resultURL=null,readyHand=false,readyFace=false;
const faceTracker=new FaceTracker(),swipe=new FaceSwipe(),salute=new SaluteGesture(),airGesture=new AirshowGestures(),stunts=new AirshowAct();
let wipeAxis='x',occludingHands=[],occlusionAt=0,oldTail=null,lastSeg=-Infinity,lastSV=-1,segModel=null,readySeg=false,maskAt=-Infinity,maskValid=false,depthScale=1,handActiveUntil=0;
const maskCanvas=document.createElement('canvas'),maskCtx=maskCanvas.getContext('2d'),foreground=document.createElement('canvas'),fg=foreground.getContext('2d');
function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;DPR=Math.min(1.5,devicePixelRatio||1,Math.sqrt(1900000/Math.max(1,W*H)));canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);if(!plane)plane=new PlaneMotion(W*.35,H*.30);else{plane.x=clamp(plane.x,0,W);plane.y=clamp(plane.y,0,H)}}
addEventListener('resize',()=>{resize();faceTracker.reset();face=null;faceAt=-Infinity;swipe.reset();salute.reset()});resize();
function notice(text){clearTimeout(lastNotice);$('notice').textContent=text;$('notice').hidden=false;lastNotice=setTimeout(()=>$('notice').hidden=true,4200)}
function cover(){const w=video.videoWidth||W,h=video.videoHeight||H,s=Math.max(W/w,H/h);return {x:(W-w*s)/2,y:(H-h*s)/2,w:w*s,h:h*s}}
function project(p,c){return {x:c.x+(facing==='user'?1-p.x:p.x)*c.w,y:c.y+p.y*c.h}}
function cycle(dir=1,axis='x'){prevMode=mode;mode=(mode+1)%4;wipeDir=dir;wipeAxis=axis;wipeAt=performance.now();handTarget=null;airGesture.clear()}
function drawSky(now){
 const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#17466c');g.addColorStop(.65,'#7ea8ba');g.addColorStop(1,'#d2d9d0');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // Soft hazy cloud banks, only on the opening screen.
 for(let i=0;i<9;i++){let x=((i*W*.24+now*.007)%(W*1.6))-W*.3,y=H*(.46+.12*Math.sin(i*1.8)),r=Math.min(W,H)*(.19+.06*Math.cos(i*3));let a=ctx.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,'#fff9');a.addColorStop(.4,'#fff4');a.addColorStop(1,'#fff0');ctx.fillStyle=a;ctx.fillRect(x-r,y-r,2*r,2*r)}
}
function drawCamera(target=ctx){const c=cover();target.save();if(facing==='user'){target.translate(W,0);target.scale(-1,1)}target.drawImage(video,c.x,c.y,c.w,c.h);target.restore()}
function trackSegment(now){
 if(!readySeg||!segModel||now-lastSeg<220||lastSV===video.currentTime)return;
 lastSeg=now;lastSV=video.currentTime;
 try{segModel.segmentForVideo(video,now,res=>{const m=res.categoryMask;if(!m)return;const data=m.getAsUint8Array(),w=m.width,h=m.height;if(maskCanvas.width!==w||maskCanvas.height!==h){maskCanvas.width=w;maskCanvas.height=h}const pix=maskCtx.createImageData(w,h);for(let i=0;i<data.length;i++)pix.data[i*4+3]=data[i]===0?0:255;maskCtx.putImageData(pix,0,0);maskAt=now;maskValid=true})}
 catch(e){console.warn(e);readySeg=false;maskValid=false;}
}
function drawForeground(){
 const factor=Math.min(1,900/Math.max(W,H)),w=Math.max(1,Math.round(W*factor)),h=Math.max(1,Math.round(H*factor));
 if(foreground.width!==w||foreground.height!==h){foreground.width=w;foreground.height=h}
 fg.setTransform(w/W,0,0,h/H,0,0);fg.globalCompositeOperation='source-over';fg.clearRect(0,0,W,H);drawCamera(fg);fg.globalCompositeOperation='destination-in';
 const c=cover();fg.save();if(facing==='user'){fg.translate(W,0);fg.scale(-1,1)}fg.imageSmoothingEnabled=true;fg.drawImage(maskCanvas,c.x,c.y,c.w,c.h);fg.restore();fg.globalCompositeOperation='source-over';ctx.drawImage(foreground,0,0,W,H);
}
function hull(pts){
 const a=[...pts].sort((a,b)=>a.x-b.x||a.y-b.y),cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);let l=[],u=[];
 for(const p of a){while(l.length>=2&&cross(l.at(-2),l.at(-1),p)<=0)l.pop();l.push(p)}
 for(const p of a.reverse()){while(u.length>=2&&cross(u.at(-2),u.at(-1),p)<=0)u.pop();u.push(p)}
 return l.slice(0,-1).concat(u.slice(0,-1))
}
function drawFace(now){
 const tracked=faceTracker.sample(now);if(!tracked)return;
 const visual=tracked.face,alpha=tracked.alpha;
 const t=clamp((now-wipeAt)/380,0,1);
 if(t>=1)drawGear(ctx,visual,mode,alpha);
 else{
  drawGear(ctx,visual,prevMode,alpha);ctx.save();ctx.beginPath();
  if(wipeAxis==='y'){const top=visual.boxY-visual.height*.75,bottom=visual.boxY+visual.height*.85,y=wipeDir>0?lerp(top,bottom,t):lerp(bottom,top,t);ctx.rect(0,wipeDir>0?0:y,W,wipeDir>0?y:H-y)}
  else{const left=visual.boxX-visual.width*.8,right=visual.boxX+visual.width*.8,x=wipeDir>0?lerp(left,right,t):lerp(right,left,t);ctx.rect(wipeDir>0?0:x,0,wipeDir>0?x:W-x,H)}
  ctx.clip();drawCamera();drawGear(ctx,visual,mode,alpha);ctx.restore()
 }
 // The user's hand stays in front of the gear while wiping across the face.
 if(now-occlusionAt<180)for(const points of occludingHands){
  const h=hull(points);if(h.length<3)continue;
  const mid=h.reduce((a,p)=>({x:a.x+p.x/h.length,y:a.y+p.y/h.length}),{x:0,y:0});
  ctx.save();ctx.beginPath();h.forEach((p,i)=>{const x=mid.x+(p.x-mid.x)*1.13,y=mid.y+(p.y-mid.y)*1.13;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.clip();drawCamera();ctx.restore();
 }
}
function trackFace(now){
 const interval=mode===0?105:72;
 if(!readyFace||!faceModel||now-lastFace<interval||lastFV===video.currentTime)return;
 lastFace=now;lastFV=video.currentTime;
 try{
  const r=faceModel.detectForVideo(video,now),l=r.faceLandmarks?.[0],blocked=now-occlusionAt<170&&occludingHands.length>0;
  const c=cover(),f=l?faceGeometry(l.map(p=>project(p,c))):null;
  if(faceTracker.update(f,now,blocked)){face=faceTracker.target;faceAt=now}
  else if(now-faceAt>880){face=null;swipe.reset()}
 }catch(e){console.warn(e);readyFace=false;face=null;faceTracker.reset();notice('얼굴 인식이 중단됐어요. 다시 연결해 주세요.')}
}
function trackHands(now){
 if(!readyHand||!handModel||now-lastHand<62||lastHV===video.currentTime)return;
 lastHand=now;lastHV=video.currentTime;
 try{const r=handModel.detectForVideo(video,now),c=cover();if(r.landmarks?.length)handActiveUntil=now+650;let near=null,actionHand=null,saluteCandidate=null;occludingHands=[];occlusionAt=now;
 for(const [i,l] of (r.landmarks||[]).entries()){
  const worlds=r.worldLandmarks?.[i],quality=handQuality(l,worlds),rawPose=handState(l,worlds),pose=quality.closed?'fist':rawPose==='point'||quality.point?'point':quality.open?'open':rawPose,p=project(l[9],c),tip=project(l[8],c),wrist=project(l[0],c),pip=project(l[6],c),size=Math.max(Math.hypot(wrist.x-p.x,wrist.y-p.y),Math.hypot(project(l[5],c).x-project(l[17],c).x,project(l[5],c).y-project(l[17],c).y)),screen=l.map(v=>project(v,c));
  // Let a swipe start before the palm has reached the face. Use the more
  // stable palm center rather than a fingertip for wipe recognition.
  const nearFace=face&&now-faceAt<1500&&Math.abs(p.y-face.boxY)<face.height*1.12&&Math.abs(p.x-face.boxX)<face.width*1.30;
  if(nearFace&&pose!=='point'&&pose!=='fist'){near={p,pose};if(Math.abs(p.x-face.boxX)<face.width*.64&&Math.abs(p.y-face.boxY)<face.height*.68)occludingHands.push(screen)}
  const orient=palmOrientation(l,worlds);
  if(!saluteCandidate&&face&&now-faceAt<940)saluteCandidate=salutePose(screen,face,quality.open&&pose!=='fist'&&pose!=='point');
  if(!actionHand)actionHand={pose,x:p.x,y:p.y,tip,upIndex:tip.y<wrist.y-size*.07&&tip.y<pip.y+size*.22,pointCandidate:quality.point||pose==='point'||(pose==='other'&&tip.y<wrist.y-size*.12&&tip.y<pip.y+size*.12),closedSure:quality.closed&&pose==='fist',size,front:orient.front,up:orient.up,now,nearFace:false}

 }
 const greeting=salute.update(saluteCandidate,now);
 if(greeting.claim){swipe.reset();airGesture.clear();if(greeting.fire&&face)stunts.begin('salute',plane,now,W,H,{x:face.boxX,y:face.center.y,width:face.width,height:face.height});return}
 if(near){const d=swipe.update({x:near.p.x,y:near.p.y,faceX:face.boxX,faceY:face.boxY,width:face.width,height:face.height,pose:near.pose,now});if(d){cycle(d,swipe.axis);return}}
 if(!swipe.prev||now-swipe.prev.now>480)swipe.reset();
 // A fist-to-open gesture and a forward push may start below or in front of
 // the face. A confirmed swipe takes precedence, and a gesture fires once.
 if(actionHand){const action=airGesture.update(actionHand);if(action&&stunts.begin(action,plane,now,W,H,{x:actionHand.x,y:actionHand.y})&&action==='formation')tails.clear()}

 }catch(e){console.warn(e);readyHand=false;notice('손 인식이 중단됐어요. 카메라를 다시 연결해 주세요.')}
}
function updateSmoke(now,dt){
 for(let i=smoke.length-1;i>=0;i--){const p=smoke[i];if(now-p.at>6800){smoke.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt}
}
function drawSmoke(now,rear){
 for(const p of smoke){if(p.rear!==rear)continue;const age=(now-p.at)/1000,radius=p.r+age*1.55,alpha=Math.pow(Math.max(0,1-age/6.8),1.6)*p.alpha;const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);g.addColorStop(0,'rgba('+p.color+','+alpha+')');g.addColorStop(.47,'rgba('+p.color+','+alpha*.58+')');g.addColorStop(1,'rgba('+p.color+',0)');ctx.fillStyle=g;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2)}
}
const tails=new Map();
function addSmoke(now,scale,controlled,jet=plane,rear=false,id=0){
 const prev=tails.get(id);if(prev&&now-prev.at<30||jet.speed<10)return;
 const x=jet.x-Math.cos(jet.angle)*scale*.76,y=jet.y-Math.sin(jet.angle)*scale*.76,sideX=-Math.sin(jet.angle),sideY=Math.cos(jet.angle),colors=id?[id%2?'230,73,66':'70,133,218']:['225,73,66','242,244,235','73,125,200'];
 const previous=prev&&now-prev.at<100&&prev.rear===rear?prev:{x,y},d=Math.hypot(x-previous.x,y-previous.y),count=clamp(Math.ceil(d/Math.max(5,scale*.16)),1,4);
 for(let j=1;j<=count;j++)for(let i=0;i<colors.length;i++){let s=(i-(colors.length-1)/2)*scale*.14;smoke.push({x:lerp(previous.x,x,j/count)+sideX*s,y:lerp(previous.y,y,j/count)+sideY*s,at:now,r:Math.max(2.6,scale*(id?.13:.085)),vx:(Math.random()-.5)*4,vy:-1.5-Math.random()*2,color:colors[i],rear,alpha:controlled?.66:.30})}
 tails.set(id,{x,y,at:now,rear});if(smoke.length>620)smoke.splice(0,smoke.length-620)
}
function frame(now){
 requestAnimationFrame(frame);const dt=clamp((now-lastFrame)/1000||.016,.001,.055);lastFrame=now;ctx.setTransform(DPR,0,0,DPR,0,0);
 const min=Math.min(W,H),s=clamp(min*.086,30,87),t=now*.00045,cam=live&&video.readyState>=2,autoRear=!stunts.action&&Math.sin(t)>.02;
 if(cam){
  // Avoid queuing all three synchronous inference models in the same frame.
  const due=[];
  if(readyHand&&lastHV!==video.currentTime&&now-lastHand>=62)due.push([(now-lastHand)/(now<handActiveUntil?60:75),trackHands]);
  if(readyFace&&lastFV!==video.currentTime&&now-lastFace>=(mode===0?105:72))due.push([(now-lastFace)/(mode===0?125:85),trackFace]);
  if(readySeg&&lastSV!==video.currentTime&&now-lastSeg>=(now<handActiveUntil?470:240)&&(autoRear||Math.sin(t)>-.25||smoke.some(p=>p.rear)))due.push([(now-lastSeg)/245,trackSegment]);
  due.sort((a,b)=>b[0]-a[0]);if(due.length)due[0][1](now);
  drawCamera();
 }else drawSky(now);
 const action=stunts.step(plane,now,dt),auto={x:W*(.5+.37*Math.cos(t)),y:H*(.42+.23*Math.sin(t))};
 if(!action)plane.step(auto,dt,Math.max(W,H));
 const rear=cam&&autoRear&&!action&&maskValid&&now-maskAt<650;
 depthScale=lerp(depthScale,rear?.63:1,1-Math.exp(-dt*5.5));const scale=s*(action?action.scale:depthScale);
 updateSmoke(now,dt);
 if(action?.visible!==false){addSmoke(now,scale,!!action,plane,rear,0);for(const [i,j] of (action?.copies||[]).entries())addSmoke(now,scale,true,j,false,i+1)}
 if(cam&&maskValid&&now-maskAt<650&&(rear||smoke.some(p=>p.rear))){drawSmoke(now,true);if(rear&&action?.visible!==false)drawAircraft(ctx,plane,scale);drawForeground()}
 else drawSmoke(now,true);
 if(cam)drawFace(now);
 drawSmoke(now,false);if(!rear&&action?.visible!==false)drawAircraft(ctx,plane,scale);
 for(const j of action?.copies||[])drawAircraft(ctx,j,scale);
 if(cam)drawInstrument(ctx,W,H,plane);
 if(rec?.state==='recording'){$('clock').textContent='00:'+String(Math.min(30,Math.floor((now-recAt)/1000))).padStart(2,'0');if(now-recAt>=30000)rec.stop()}
}
async function models(){
 if(modelPromise)return modelPromise;
 modelPromise=(async()=>{const {FilesetResolver,HandLandmarker,FaceLandmarker,ImageSegmenter}=await import('./vendor/vision_bundle.mjs'),v=await FilesetResolver.forVisionTasks('./vendor/wasm');async function create(cls,o){try{return await cls.createFromOptions(v,o)}catch{ o.baseOptions.delegate='CPU';return cls.createFromOptions(v,o)}}
 if(!handModel){try{handModel=await create(HandLandmarker,{baseOptions:{modelAssetPath:'./vendor/hand_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.45})}catch(e){console.warn(e)}}readyHand=!!handModel;
 if(!faceModel){try{faceModel=await create(FaceLandmarker,{baseOptions:{modelAssetPath:'./vendor/face_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.45})}catch(e){console.warn(e)}}readyFace=!!faceModel;
 if(!segModel){try{segModel=await create(ImageSegmenter,{baseOptions:{modelAssetPath:'./vendor/selfie_multiclass_256x256.tflite',delegate:'GPU'},runningMode:'VIDEO',outputCategoryMask:true,outputConfidenceMasks:false})}catch(e){console.warn(e)}}readySeg=!!segModel;
 })();try{await modelPromise}finally{modelPromise=null}
}
async function start(){
 if(busy)return;busy=true;const token=++session;$('start').disabled=true;$('start').textContent='연결 중…';
 try{stream?.getTracks().forEach(t=>t.stop());stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}});video.srcObject=stream;await video.play();live=true;face=null;faceAt=-Infinity;faceTracker.reset();handTarget=null;pointer=null;smoke=[];tails.clear();maskValid=false;maskAt=-Infinity;swipe.reset();salute.reset();airGesture.clear();stunts.action=null;lastHV=lastFV=lastSV=-1;$('intro').hidden=true;$('tools').hidden=false;$('controls').hidden=false;$('loading').textContent='인식 준비 중';$('loading').hidden=false;await models();if(token===session){$('loading').hidden=true;if(!readyHand||!readyFace)notice('일부 인식 기능을 불러오지 못했어요. 카메라를 다시 연결해 주세요.')}}
 catch(e){console.warn(e);live=false;stream?.getTracks().forEach(t=>t.stop());$('intro').hidden=false;$('tools').hidden=true;$('controls').hidden=true;notice('카메라 권한을 확인해 주세요.')}
 finally{busy=false;$('start').disabled=false;$('start').textContent='시작'}
}
$('start').onclick=start;$('flip').onclick=()=>{if(busy||rec?.state==='recording')return;facing=facing==='user'?'environment':'user';start()};$('filter').onclick=()=>cycle();$('help').onclick=()=>$('manual').showModal();$('closeHelp').onclick=()=>$('manual').close();
function selectMode(v){if(rec?.state==='recording')return;captureMode=v;$('photo').classList.toggle('selected',v==='photo');$('movie').classList.toggle('selected',v==='movie');$('shutter').classList.toggle('movie',v==='movie')}
$('photo').onclick=()=>selectMode('photo');$('movie').onclick=()=>selectMode('movie');
function preview(blob,movie=false){if(!blob)return;result=blob;if(resultURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(blob);$('picture').hidden=movie;$('clip').hidden=!movie;(movie?$('clip'):$('picture')).src=resultURL;$('preview').showModal()}
$('closePreview').onclick=()=>{$('clip').pause();$('preview').close()};
$('save').onclick=async()=>{if(!result)return;const ext=result.type.includes('mp4')?'mp4':result.type.includes('webm')?'webm':'png',f=new File([result],'airshow.'+ext,{type:result.type});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}const a=document.createElement('a');a.href=resultURL;a.download=f.name;a.click()};
$('shutter').onclick=()=>{if(captureMode==='photo'){$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),85);canvas.toBlob(b=>preview(b),'image/png');return}if(rec?.state==='recording'){rec.stop();return}try{const media=canvas.captureStream(30),mime=['video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));const chunks=[];rec=new MediaRecorder(media,mime?{mimeType:mime}:{});rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{const b=new Blob(chunks,{type:rec.mimeType||'video/webm'});media.getTracks().forEach(t=>t.stop());rec=null;$('clock').hidden=true;$('shutter').classList.remove('recording');if(b.size)preview(b,true);else notice('영상을 저장하지 못했어요.')};rec.start(250);recAt=performance.now();$('clock').hidden=false;$('shutter').classList.add('recording')}catch{notice('이 브라우저에서는 영상 촬영이 지원되지 않아요.')}};
addEventListener('pagehide',()=>{stream?.getTracks().forEach(t=>t.stop())});requestAnimationFrame(frame);
