/* МОД: КАРТА «МОЙ ГОРОД» (из Blender) */
(function(){
if(window.MYCITY_ON)return;window.MYCITY_ON=true;
const K=6,NAME='Мой город';
const SIZE={HX:268,HZ:218,SPZ:110,G:[-100,-60,-20,20,60,100],LZ:[80,48,16,-16,-48,-80]};
MAPS.push([NAME,0x6f6a55,0x9a9a98]);
let cache=null,mine=false;
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
function parse(){
  const D=window.MYCITY;
  const mats=D.mats.map(m=>{const o=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});o.color.setRGB(...m.c);o.emissive.setRGB(...m.e);o.flatShading=true;return o});
  return D.parts.map(([m,v,i,big])=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Int16Array(bytes(v)),3));
    g.setIndex(new THREE.BufferAttribute(new (big?Uint32Array:Uint16Array)(bytes(i)),1));
    g.computeVertexNormals();g.computeBoundingSphere();
    return{g,mat:mats[m]};
  });
}
function draw(){
  cache=cache||parse();
  HOLES=[];lamps=0;
  for(const{g,mat}of cache){const o=new THREE.Mesh(g,mat);o.scale.setScalar(.01);o.receiveShadow=true;o.castShadow=false;scene.add(o)}
  for(const w of window.MYCITY.walls)box(w[0],w[1],w[2],w[3],w[4],null,false);
}
const _b=build;
build=function(k){
  mine=k===K;
  gnd.visible=true;gnd.position.y=mine?-.06:0;
  if(!mine){return _b(k)}
  const oS=MAP_SIZES[5],oM=MAPS[5],oT=window.T13;
  MAP_SIZES[5]=SIZE;MAPS[5]=MAPS[K];window.T13=draw;
  try{_b(5)}finally{MAP_SIZES[5]=oS;MAPS[5]=oM;window.T13=oT}
  scene.fog.density=.004;
};
function free(x,z){
  for(let i=0;i<600;i++){const r=i*.12,a=i*2.4,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(!hit(px,pz,1.2))return[px,pz]}
  return[x,z];
}
const _sp=spawnP;spawnP=function(){const r=_sp.apply(this,arguments);if(mine){[P.x,P.z]=free(P.x,P.z);if(typeof NET!=='undefined'&&NET.on&&NET.state==='play')NET.send({t:'resp',x:+P.x.toFixed(2),z:+P.z.toFixed(2),yaw:+P.yaw.toFixed(3)})}return r};
const _s=spawn;spawn=function(b){const r=_s.apply(this,arguments);if(mine&&!b.bike){[b.x,b.z]=free(b.x,b.z);if(b.pts&&b.prv){tgt(b,b.pts,0,0);b.pts.forEach((p,i)=>b.prv[i].copy(p))}}return r};
/* кнопка в меню и Мастерская */
const old=[...document.querySelectorAll('#menu button')].find(b=>b.textContent.trim()==='Trench');
let btn=null;
if(old){btn=old.cloneNode(false);btn.textContent=NAME;btn.classList.remove('sel');old.parentNode.appendChild(btn);
  btn.onclick=()=>{[...btn.parentNode.querySelectorAll('button')].forEach(x=>x.classList.toggle('sel',x===btn));selMap=K}}
const W=window.DW_WORKSHOP;
if(W&&W.register){
  const show=on=>{if(btn)btn.style.display=on?'':'none';if(!on&&selMap===K){selMap=0}};
  W.register({id:'mycity',type:'map',name:NAME,ver:'1.0',author:'Makar',
    svg:'<svg viewBox="0 0 300 110"><path d="M0 110V60H40V30H90V70H120V15H170V55H210V40H260V75H300V110Z" fill="#8a857a"/></svg>',
    tags:['Карта','Город'],desc:'Город из Blender: пятиэтажки, десятиэтажки, школа, больница, частные дома.',
    how:'Включить мод, затем меню → «Карта» → «Мой город».',onChange:show});
  show(W.isOn('mycity'));
}
})();
