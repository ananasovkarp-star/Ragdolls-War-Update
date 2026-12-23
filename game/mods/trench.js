/* МОД: КАРТА «TRENCH» (из Trench_9300_autosave.glb). Мастерская -> вкл/выкл. */
(function(){
  (window.MAP_SIZES=window.MAP_SIZES||{})[5]={HX:46,HZ:36,SPZ:32,G:[-32,-16,0,16,32],LZ:[22,11,0,-11,-22]};
  let cache=null;
  function parse(){
    const bin=Uint8Array.from(atob(window.DW_TRENCH_GLB),c=>c.charCodeAt(0));
    const dv=new DataView(bin.buffer),n=dv.getUint32(12,true);
    const J=JSON.parse(new TextDecoder().decode(bin.subarray(20,20+n))),base=28+n;
    const T={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},S={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
    const attr=i=>{
      const a=J.accessors[i],v=J.bufferViews[a.bufferView],C=T[a.componentType],k=S[a.type],B=C.BYTES_PER_ELEMENT;
      const step=v.byteStride||k*B,start=base+(v.byteOffset||0)+(a.byteOffset||0),out=new C(a.count*k);
      const u=new Uint8Array(out.buffer);
      for(let e=0;e<a.count;e++)u.set(bin.subarray(start+e*step,start+e*step+k*B),e*k*B);
      return new THREE.BufferAttribute(out,k,!!a.normalized);
    };
    const mats=(J.materials||[]).map(m=>{
      const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],e=m.emissiveFactor;
      const o=new THREE.MeshLambertMaterial({side:m.doubleSided?THREE.DoubleSide:THREE.FrontSide});
      o.color.setRGB(c[0],c[1],c[2]);if(e)o.emissive.setRGB(e[0],e[1],e[2]);return o;
    });
    const meshes=J.meshes.map(m=>m.primitives.map(p=>{
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',attr(p.attributes.POSITION));g.setAttribute('normal',attr(p.attributes.NORMAL));
      if(p.attributes.COLOR_0!==undefined)g.setAttribute('color',attr(p.attributes.COLOR_0));
      if(p.indices!==undefined)g.setIndex(attr(p.indices));
      let mat=mats[p.material]||new THREE.MeshLambertMaterial();
      if(g.attributes.color){mat=mat.clone();mat.vertexColors=true;}
      return{g,mat};
    }));
    const by=new Map(),trees=[];let ter=null;
    for(const nd of J.nodes){
      if(nd.mesh===undefined)continue;
      const M=new THREE.Matrix4().compose(new THREE.Vector3(...(nd.translation||[0,0,0])),new THREE.Quaternion(...(nd.rotation||[0,0,0,1])),new THREE.Vector3(...(nd.scale||[1,1,1])));
      if(!by.has(nd.mesh))by.set(nd.mesh,[]);by.get(nd.mesh).push(M);
      if(nd.name==='Terrain')ter={id:nd.mesh,M};
      if(/_Tree/.test(nd.name))trees.push(nd.translation||[0,0,0]);
    }
    /* карта высот из Terrain, шаг 0.5 м */
    const W=185,H=145,h=new Float32Array(W*H).fill(-1e9),a=new THREE.Vector3(),b=a.clone(),c=a.clone();
    for(const{g}of meshes[ter.id]){
      const P=g.attributes.position,I=g.index,N=I?I.count:P.count;
      for(let t=0;t<N;t+=3){
        [a,b,c].forEach((v,k)=>v.fromBufferAttribute(P,I?I.getX(t+k):t+k).applyMatrix4(ter.M));
        const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-9)continue;
        const x0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)+46)*2)),x1=Math.min(W-1,Math.floor((Math.max(a.x,b.x,c.x)+46)*2));
        const z0=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)+36)*2)),z1=Math.min(H-1,Math.floor((Math.max(a.z,b.z,c.z)+36)*2));
        for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
          const x=i/2-46,z=j/2-36,u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;
          if(u<-.001||v<-.001||u+v>1.001)continue;
          const y=u*a.y+v*b.y+(1-u-v)*c.y,q=j*W+i;if(y>h[q])h[q]=y;
        }
      }
    }
    const sorted=Array.from(h).filter(v=>v>-1e8).sort((x,y)=>x-y),y0=sorted[sorted.length>>1];
    const hf=(x,z)=>{
      const fx=Math.max(0,Math.min(W-1.001,(x+46)*2)),fz=Math.max(0,Math.min(H-1.001,(z+36)*2)),i=fx|0,j=fz|0,u=fx-i,v=fz-j;
      const g=(i,j)=>{const y=h[j*W+i];return y<-1e8?0:y-y0};
      return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v;
    };
    return{meshes,by,trees,hf,y0};
  }
  window.T13=function(){
    cache=cache||parse();
    HOLES=[];lamps=0;gnd.visible=false;window.DWHF=cache.hf;
    const off=new THREE.Matrix4().makeTranslation(0,-cache.y0,0),M=new THREE.Matrix4();
    for(const[id,list]of cache.by)for(const{g,mat}of cache.meshes[id]){
      const im=new THREE.InstancedMesh(g,mat,list.length);
      list.forEach((m,i)=>im.setMatrixAt(i,M.multiplyMatrices(off,m)));
      im.frustumCulled=false;im.receiveShadow=true;im.castShadow=list.length<100;scene.add(im);
    }
    for(const t of cache.trees)box(t[0],t[2],.5,.5,6,null,false);
  };
  const _b=build;build=function(k){window.DWHF=null;return _b(k);};
  /* боты не видят сквозь насыпи */
  const _los=los;los=function(ax,ay,az,bx,by,bz){
    const f=window.DWHF;
    if(f){const n=Math.ceil(Math.hypot(bx-ax,bz-az));
      for(let i=1;i<n;i++){const t=i/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
        if(ay+(by-ay)*t+f(ax,az)*(1-t)+f(bx,bz)*t<f(x,z))return false;}}
    return _los(ax,ay,az,bx,by,bz);
  };
  /* точки спавна: по 5 на команду, внутри карты (команда 0 - сторона +Z, 1 - сторона -Z) */
  const SPAWN=[0,1].map(t=>[-28,-14,0,14,28].map(x=>[x,t?-30:30]));
  function place(team){
    const list=SPAWN[team?1:0],[x,z]=list[Math.random()*list.length|0],s=team?1:-1;
    /* ищем рядом свободное и не слишком крутое место */
    for(let i=0;i<60;i++){
      const r=i*.15,px=x+Math.cos(i*2.4)*r,pz=z+Math.sin(i*2.4)*r*.5,h=window.DWHF(px,pz);
      if(!hit(px,pz,.7)&&Math.abs(window.DWHF(px,pz+s)-h)<.6)return[px,pz];
    }
    return[x,z];
  }
  const _sp=spawnP;spawnP=function(){
    const r=_sp.apply(this,arguments);
    if(window.DWHF){[P.x,P.z]=place(P.team);
      if(typeof NET!=='undefined'&&NET.on&&NET.state==='play')NET.send({t:'resp',x:+P.x.toFixed(2),z:+P.z.toFixed(2),yaw:+P.yaw.toFixed(3)});}
    return r;
  };
  const _sb=spawn;spawn=function(b){
    const r=_sb.apply(this,arguments);
    if(window.DWHF&&!b.bike){[b.x,b.z]=place(b.team);
      if(b.pts&&b.prv){tgt(b,b.pts,0,0);b.pts.forEach((p,i)=>b.prv[i].copy(p));}}
    return r;
  };
  /* мастерская */
  const W=window.DW_WORKSHOP;
  if(W&&W.register){
    const btn=()=>[...document.querySelectorAll('#menu button')].find(b=>b.textContent.trim()==='Trench');
    const show=on=>{const b=btn();if(b)b.style.display=on?'':'none';};
    W.register({id:'trench',type:'map',name:'Trench',ver:'1.0',author:'Ragdolls War Workshop',
      svg:'<svg viewBox="0 0 300 110"><path d="M0 40H70L95 85H140L160 45L185 85H230L250 40H300V110H0Z" fill="#6a5a3e"/></svg>',
      tags:['Карта','Окопы'],desc:'Окопы с блиндажами, мешками с песком и лесом, 92 × 72 м.',
      how:'Включить мод, затем меню → «Карта» → «Trench».',onChange:show});
    show(W.isOn('trench'));
  }
})();
