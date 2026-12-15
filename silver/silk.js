export function mountSilk(banner) {
  const canvas = banner.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  const image = new Image();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, active = false, last = 0, pointer = .7, light = .7;
  const fabric = document.createElement('canvas');
  const texture = fabric.getContext('2d');
  let W, H, top, ratio;
  function resize() {
    if (!image.naturalWidth) return;
    ratio = Math.min(devicePixelRatio,1.5);
    W = canvas.width = Math.round(banner.clientWidth * ratio);
    H = canvas.height = Math.round(banner.clientHeight * ratio);
    if(!W || !H)return;
    const mobile = banner.clientWidth <= 590;
    const size = Math.min(Math.max(W * 1.02, H * 3.1),H * (mobile ? 3.13 : 3.73));
    const scale = size / image.naturalWidth;
    const start = W * (mobile ? .765 : .5 + Math.min(.222, 278 / banner.clientWidth)) - size * .72;
    fabric.width = W;
    fabric.height = Math.round(image.naturalHeight * scale);
    top = (H-fabric.height) / 2;
    // Keep the embroidered medallion round and extend only the fabric to either side.
    const source = [0, .595, .85, 1].map(v=>Math.round(v*image.naturalWidth));
    const dest = source.map(v=>Math.round(start+v*scale));
    dest[0]=Math.min(dest[0],0);
    dest[3]=Math.max(dest[3],W);
    for(let i=0;i<3;i++){
      texture.drawImage(image,source[i],0,source[i+1]-source[i],image.naturalHeight,
        dest[i],0,dest[i+1]-dest[i],fabric.height);
    }
    draw(performance.now());
  }
  function draw(now){
    if (!W || !H) return;
    const t = motion.matches ? 0 : now * .00068;
    const strip = Math.ceil(3*ratio);
    for(let x=0; x<W; x+=strip){
      const y = top + H*(.009*Math.sin(6*x/W+t)+.004*Math.cos(13*x/W-1.2*t));
      ctx.drawImage(fabric,x,0,strip,fabric.height,x,y,strip,fabric.height);
    }
    light+=(pointer-light)*.055;
    const mid=(.54+.19*Math.sin(t*.65)+.34*(light-.5))*W;
    const glint=ctx.createLinearGradient(mid-.23*W,0,mid+.18*W,H);
    glint.addColorStop(0,'#ffffff00');
    glint.addColorStop(.53,'#ffffff15');
    glint.addColorStop(1,'#ffffff00');
    ctx.fillStyle=glint;
    ctx.fillRect(0,0,W,H);
  }
  function tick(now){
    if(now-last>40){draw(now);last=now;}
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(!image.naturalWidth)return;
    if(active&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick);
    else draw(0);
  }
  banner.addEventListener('pointermove',e=>pointer=e.clientX/innerWidth);
  banner.addEventListener('pointerleave',()=>pointer=.7);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  image.onload=()=>{
    resize();
    new ResizeObserver(resize).observe(banner);
    new IntersectionObserver(([entry])=>{active=entry.isIntersecting;sync()}).observe(banner);
  };
  image.src=new URL('./standard.png',import.meta.url).href;
}
