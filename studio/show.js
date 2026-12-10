'use strict';
const FX={opacity:[0,1,1,.01],volume:[0,1,.8,.01],speed:[.25,4,1,.05],zoom:[.2,3,1,.01],panX:[-1,1,0,.01],panY:[-1,1,0,.01],rotate:[-180,180,0,1],hue:[-180,180,0,1],saturation:[0,3,1,.05],brightness:[0,2,1,.05],contrast:[0,3,1,.05]};
const BLENDS=['source-over','screen','lighter','multiply','overlay','difference'];
const PRESETS=['Helix','Embers','Lattice','Tide','Orbit','Prism'];
const mapping=()=>[[0,0],[100,0],[100,100],[0,100]];
function baseLayer(n){return {name:'Layer '+n,clips:Array(8).fill(null),active:-1,blend:'source-over',fit:'cover',loop:true,muted:false,...Object.fromEntries(Object.entries(FX).map(([k,v])=>[k,v[2]]))};}
function demo(){
 const a=baseLayer(1),b=baseLayer(2),c=baseLayer(3);
 PRESETS.forEach((p,i)=>a.clips[i]={kind:'generator',name:p});a.active=0;
 b.clips[0]={kind:'generator',name:'Orbit'};b.clips[2]={kind:'generator',name:'Tide'};b.blend='screen';b.opacity=.45;
 c.clips[1]={kind:'generator',name:'Lattice'};c.blend='lighter';c.opacity=.35;
 return {version:1,layers:[a,b,c],width:1280,bpm:120,quant:0,fade:.5,master:1,corners:mapping()};
}
const bounded=(n,min,max,def)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):def;
function validMap(points){
 if(!Array.isArray(points)||points.length!==4||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=100)))return false;
 return points.every((a,i)=>{let b=points[(i+1)%4],c=points[(i+2)%4];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])>10;});
}
function normalize(input){
 if(input.version!==1||!Array.isArray(input.layers)||!input.layers.length||input.layers.length>8)throw Error('Invalid show.');
 const out=demo();
 out.layers=input.layers.map((l,i)=>{const n=baseLayer(i+1);n.name=String(l.name||n.name).slice(0,28);
 if(!Array.isArray(l.clips)||l.clips.length!==8)throw Error('Invalid clip slots.');
 n.clips=l.clips.map(c=>!c?null:c.kind==='generator'&&PRESETS.includes(c.name)?{kind:'generator',name:c.name}:c.file&&c.id&&['audio','video','image'].includes(c.kind)?c:null);
 n.active=Number.isInteger(l.active)&&n.clips[l.active]?l.active:-1;
 for(const [k,[min,max,def]] of Object.entries(FX))n[k]=bounded(l[k],min,max,def);
 n.blend=BLENDS.includes(l.blend)?l.blend:n.blend;n.fit=['contain','cover','stretch'].includes(l.fit)?l.fit:n.fit;n.loop=l.loop!==false;n.muted=l.muted===true;return n;});
 out.width=[640,1280,1920].includes(input.width)?input.width:1280;out.master=bounded(input.master,0,1,1);out.bpm=bounded(input.bpm,30,300,120);
 out.quant=[0,1,4].includes(input.quant)?input.quant:0;out.fade=[0,.25,.5,1,2].includes(input.fade)?input.fade:.5;out.corners=validMap(input.corners)?input.corners:mapping();return out;
}
