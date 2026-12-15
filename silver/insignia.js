import * as T from './three/three.module.min.js';

// Distances are in CSS pixels, so the seal stays circular across the full width of the mast.
export async function mountInsignia(banner, button, context) {
  const canvas = context.canvas;
  const renderer = new T.WebGLRenderer({canvas, context, antialias:true, alpha:false});
  const loader = new T.TextureLoader();
  const [fabric, mark] = await Promise.all(['./standard.png','../assets/guild-emblem.png'].map(
    path=>loader.loadAsync(new URL(path,import.meta.url).href)
  ));
  mark.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const camera = new T.OrthographicCamera(0,1,1,0,.1,3000);
  camera.position.z = 1200;
  const scene = new T.Scene();
  const time = {value:0}, cursor = {value:new T.Vector2(0,0)};
  const size = {value:new T.Vector2(0,0)};
  const center = {value:new T.Vector3()};
  const background = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{cloth:{value:fabric},time,cursor,size,center},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform vec2 size, cursor;
      uniform vec3 center;
      uniform sampler2D cloth;
      uniform float time;
      void main(){
        vec2 p=coord*size;
        vec2 local=(p-center.xy)/center.z;
        float u=coord.x;
        float v=coord.y;
        float wave=sin(8.*u-2.2*v-1.1*time);
        float drift=cos(11.*u+4.2*v-.75*time);
        // Use the unembroidered portion of the same cloth texture behind the metalwork.
        vec2 clothUV=vec2(.025+u*.534,.09+v*.82);
        clothUV.y+=.032*wave+.012*drift+.032*cursor.y;
        clothUV.x+=.008*drift+.01*cursor.x;
        float weave=texture2D(cloth,clothUV).r;
        float fold=clamp(.7+.21*wave+.13*drift,.35,1.);
        vec3 color=vec3(weave*fold+.018);
        color+=vec3(.07,.14,.065)*smoothstep(.05,.8,weave)*(.5+.5*sin(6.*u-2.*v-time));
        float shadow=1.-smoothstep(.82,1.23,length(local+vec2(.06,.13)));
        color*=1.-.89*shadow;
        gl_FragColor=vec4(color,1.);
      }`
  }));
  background.frustumCulled=false;
  background.renderOrder=-1;
  scene.add(background);
  const seal = new T.Group();
  scene.add(seal);
  // A shared studio reflection across the embossed face, reeded edge and raised rims.
  function silver(face, tone=1) {
    return new T.ShaderMaterial({
      defines:face?{FACE:1}:{},
      uniforms:{art:{value:mark},time,cursor,tone:{value:tone}},
      vertexShader:`varying vec2 coord;varying vec3 n;varying vec3 pos;
        void main(){coord=uv;n=normalMatrix*normal;pos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D art;uniform float time,tone;
        uniform vec2 cursor;
        varying vec2 coord;varying vec3 n;varying vec3 pos;
        float heightAt(vec2 p){return smoothstep(.46,.77,texture2D(art,p).r);}
        void main(){
          vec3 normal=normalize(n);
          float base=.65;
          #ifdef FACE
            vec2 p=(coord-.5)*.914+vec2(.495,.514);
            vec2 d=vec2(.0035,0.);
            vec2 slope=vec2(heightAt(p-d)-heightAt(p+d),heightAt(p-d.yx)-heightAt(p+d.yx));
            normal=normalize(normal+vec3(slope*.78,0.));
            base=texture2D(art,p).r;
            base=mix(base*.55,base,smoothstep(.32,.87,base));
          #endif
          vec3 eye=vec3(0.,0.,1.);
          vec3 r=reflect(-eye,normal);
          float a=r.x*.85+r.y*.38+pos.x*.58+pos.y*.19-cursor.x*.25+.18*sin(time*.85);
          float soft=.5+.5*cos(4.8*a-.5);
          float spec=pow(max(0.,cos(6.*a+.3)),34.);
          float line=pow(max(0.,cos(8.*a-2.4)),48.);
          float rim=pow(1.-abs(normal.z),1.7);
          float lamp=clamp(dot(normal,normalize(vec3(-.55,.8,.85))),0.,1.);
          vec3 tint=mix(vec3(.84,.9,.98),vec3(1.,.98,.92),soft);
          vec3 color=base*tint*(.42+.37*lamp+.34*soft)+(.15+.35*base)*spec+.18*line;
          color+=rim*vec3(.17,.22,.2);
          gl_FragColor=vec4(color*tone,1.);
        }`
    });
  }
  const bright=silver(false,1.11), dark=silver(false,.56);
  function piece(geometry,material,z){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.z=z;seal.add(mesh);return mesh;
  }
  piece(new T.CylinderGeometry(1,1,.14,128),dark,0).rotation.x=Math.PI/2;
  piece(new T.CircleGeometry(.979,128),silver(true),.072);
  piece(new T.CircleGeometry(.979,128),silver(true),-.072).rotation.y=Math.PI;
  for(const side of [-1,1]){
    piece(new T.TorusGeometry(.982,.021,12,150),bright,side*.068);
    piece(new T.TorusGeometry(.884,.006,8,140),bright,side*.075);
  }
  const flutes=new T.InstancedMesh(new T.BoxGeometry(.012,.016,.103),bright,160);
  const transform=new T.Object3D();
  for(let i=0;i<flutes.count;i++){
    const a=2*Math.PI*i/flutes.count;
    transform.position.set(Math.cos(a),Math.sin(a),0);
    transform.rotation.z=a;
    transform.updateMatrix();flutes.setMatrixAt(i,transform.matrix);
  }
  seal.add(flutes);
  let frame=0,last=0,onscreen=false,spin=-1.28,velocity=0,start=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const target=new T.Vector2(0,0);
  function render(now) {
    const w=banner.clientWidth,h=banner.clientHeight;
    if(!w||!h)return;
    const dt=Math.min(.055,(now-last)/1000);
    last=now;
    if(reduced.matches){cursor.value.set(0,0);spin=0;velocity=0;}
    else {
      cursor.value.lerp(target,1-Math.exp(-dt*7));
      velocity+=(-95*spin-18*velocity)*dt;
      spin+=velocity*dt;
    }
    const t=time.value=reduced.matches?0:(now-start)/1000;
    const angle=-.19+.105*Math.sin(1.36*t)+.53*cursor.value.x;
    seal.rotation.set(.095+.085*Math.sin(1.1*t)-.36*cursor.value.y,angle+spin,Math.sin(.92*t)*.033,'YXZ');
    seal.position.y=h*.5+Math.sin(t*1.45)*h*.016;
    renderer.render(scene,camera);
    canvas.style.opacity='1';
  }
  function resize(){
    const w=banner.clientWidth,h=banner.clientHeight;
    if(!w||!h)return;
    const r=Math.min(h*.399,w*.194);
    const x=w<600?w*.761:w*.5+Math.min(.222*w,278);
    button.style.cssText='width:'+2*r+'px;height:'+2*r+'px;left:'+(x-r)+'px;top:'+(h*.5-r)+'px';
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,2100/w));
    renderer.setSize(w,h,false);
    camera.right=w;camera.top=h;camera.updateProjectionMatrix();
    size.value.set(w,h);center.value.set(x,h/2,r);
    seal.scale.setScalar(r);seal.position.x=x;
    render(performance.now());
  }
  function loop(now){
    if(now-last>30)render(now);
    frame=requestAnimationFrame(loop);
  }
  function resume(){
    cancelAnimationFrame(frame);
    if(!onscreen||document.hidden||context.isContextLost())return;
    if(reduced.matches)render(performance.now());
    else frame=requestAnimationFrame(loop);
  }
  banner.addEventListener('pointermove',e=>{
    const b=banner.getBoundingClientRect();
    target.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
  });
  banner.addEventListener('pointerleave',()=>target.set(0,0));
  button.addEventListener('click',()=>{
    if(!reduced.matches&&Math.abs(spin)<.1){spin=-Math.PI*2;velocity=0;}
  });
  function onMotion(){button.hidden=reduced.matches;resume()}
  canvas.addEventListener('webglcontextlost',()=>{canvas.style.opacity='0';button.hidden=true;resume()});
  canvas.addEventListener('webglcontextrestored',()=>{resize();onMotion()});
  new ResizeObserver(resize).observe(banner);
  new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting;resume()}).observe(banner);
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',onMotion);
  resize();onMotion();
}
