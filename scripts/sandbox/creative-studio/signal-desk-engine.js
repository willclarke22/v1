// MyWay original procedural instrument desk, revision 1. No external assets.
// All geometry is in 960x540 logical units. Pure drawing helpers; host owns time and input.
(() => {
  const cv=document.getElementById('stage'),g=cv.getContext('2d');
  const W=960,H=540;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const colors=Object.freeze({ink:'#101e2b',deep:'#07111d',paper:'#e1f2f3',muted:'#88adb6',mint:'#6fe3c6',gold:'#ffc275',violet:'#b9a9ff',line:'#29485c'});
  function screen(){g.setTransform(1,0,0,1,0,0);}
  function path(x,y,w,h,r=14){g.beginPath();g.roundRect(x,y,w,h,Math.min(r,w/2,h/2));}
  function fill(x,y,w,h,r,color){g.fillStyle=color;path(x,y,w,h,r);g.fill();}
  function stroke(x,y,w,h,r,color,width=1){g.strokeStyle=color;g.lineWidth=width;path(x,y,w,h,r);g.stroke();}
  function label(text,x,y,{size=16,color=colors.paper,weight=500,align='left',mono=false}={}){
    g.save();g.font=weight+' '+size+'px '+(mono?'monospace':'Arial, sans-serif');g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(String(text),x,y);g.restore();
  }
  function line(points,color=colors.line,width=1,dash=[]){
    if(points.length<2)return;g.save();g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.setLineDash(dash);g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.stroke();g.restore();
  }
  function dot(x,y,r,color,glow=0){g.save();g.fillStyle=color;g.shadowColor=color;g.shadowBlur=glow;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.restore();}
  function backdrop(t=0){
    screen();const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#142a38');bg.addColorStop(.53,colors.deep);bg.addColorStop(1,'#161d2a');g.fillStyle=bg;g.fillRect(0,0,W,H);
    const light=g.createRadialGradient(280+Math.sin(t*.45)*80,70,20,280,70,580);light.addColorStop(0,'#3d777a40');light.addColorStop(1,'#07111d00');g.fillStyle=light;g.fillRect(0,0,W,H);
    g.save();g.globalAlpha=.35;
    for(let x=-360;x<=1320;x+=64)line([[480+(x-480)*.26,60],[x,540]],'#37556b',.7);
    for(let y=70;y<540;y+=Math.max(12,(y-35)*.19))line([[0,y],[W,y]],'#37556b',.7);
    g.restore();
  }
  function camera({x=480,y=270,zoom=1,tilt=0}={}){
    const z=clamp(zoom,.4,3);g.translate(W/2,H/2);g.scale(z,z);g.rotate(tilt);g.translate(-x,-y);
  }
  function screenToWorld(nx,ny,{x=480,y=270,zoom=1,tilt=0}={}){
    const z=clamp(zoom,.4,3),u=(nx*W-W/2)/z,v=(ny*H-H/2)/z,c=Math.cos(tilt),s=Math.sin(tilt);
    return {x:x+u*c+v*s,y:y-u*s+v*c};
  }
  function panel(x,y,w,h,{title='',accent=colors.mint,active=false}={}){
    g.save();g.shadowColor='#000a';g.shadowBlur=22;g.shadowOffsetY=12;fill(x,y,w,h,18,colors.ink);g.restore();
    const sheen=g.createLinearGradient(x,y,x+w,y+h);sheen.addColorStop(0,'#253f50');sheen.addColorStop(.7,'#102333');sheen.addColorStop(1,'#0c1b29');fill(x,y,w,h,18,sheen);stroke(x,y,w,h,18,active?accent:'#446475',active?1.6:1);
    if(title){fill(x+15,y+17,4,19,2,accent);label(title,x+27,y+26,{size:15,weight:700});line([[x+16,y+46],[x+w-16,y+46]],'#345366');}
  }
  function plot(x,y,w,h,series,{min=-1,max=1,accent=colors.mint,progress=1,grid=true}={}){
    const range=Math.max(.0001,max-min);g.save();path(x,y,w,h,8);g.clip();fill(x,y,w,h,8,'#081824');
    if(grid){for(let i=1;i<8;i++)line([[x+i*w/8,y],[x+i*w/8,y+h]],'#254252',.8);for(let i=1;i<5;i++)line([[x,y+i*h/5],[x+w,y+i*h/5]],'#254252',.8);}
    if(min<0&&max>0){const z=y+h-max/range*h;line([[x,z],[x+w,z]],'#60838c',1,[4,5]);}
    const n=Math.min(series.length,Math.max(0,Math.floor(clamp(progress)*series.length)));
    const pts=series.slice(0,n).map((v,i)=>[x+i*w/Math.max(1,series.length-1),y+h-clamp((v-min)/range)*h]);
    if(pts.length>1){g.save();g.shadowColor=accent;g.shadowBlur=12;line(pts,accent,3);g.restore();line(pts,accent,1.8);dot(...pts.at(-1),3.4,colors.paper,9);}g.restore();
  }
  function slider(x,y,w,value,{labelText='',accent=colors.gold}={}){
    const q=clamp(value);if(labelText)label(labelText,x,y-20,{size:13,color:colors.muted});
    fill(x,y-4,w,8,4,'#0b1924');fill(x,y-4,Math.max(1,w*q),8,4,accent);for(let i=0;i<=5;i++)line([[x+w*i/5,y+11],[x+w*i/5,y+16]],'#698795',1);
    g.save();g.shadowColor='#000a';g.shadowBlur=12;dot(x+w*q,y,9,colors.paper);g.restore();dot(x+w*q,y,5,accent);
  }
  function sliderValue(world,x,w){return clamp((world.x-x)/Math.max(1,w));}
  function contains(point,x,y,w,h){return point.x>=x&&point.x<=x+w&&point.y>=y&&point.y<=y+h;}
  function flow(points,phase,{accent=colors.mint}={}){
    line(points,'#456371',2);const p=clamp(phase)*(points.length-1),i=Math.min(points.length-2,Math.floor(p)),u=p-i;if(i<0)return;const a=points[i],b=points[i+1];dot(mix(a[0],b[0],u),mix(a[1],b[1],u),4,accent,18);
  }
  function dial(x,y,r,value,{accent=colors.violet}={}){
    const q=clamp(value),a=Math.PI*.77,b=Math.PI*2.23;g.save();g.lineWidth=9;g.lineCap='round';g.strokeStyle='#0b1924';g.beginPath();g.arc(x,y,r,a,b);g.stroke();g.strokeStyle=accent;g.beginPath();g.arc(x,y,r,a,mix(a,b,q));g.stroke();g.restore();const v=mix(a,b,q);dot(x+Math.cos(v)*r,y+Math.sin(v)*r,4,colors.paper,8);
  }
  function cursor(x,y,{accent=colors.gold,press=0}={}){
    g.save();g.translate(x,y);if(press>0){g.globalAlpha=clamp(1-press);g.strokeStyle=accent;g.lineWidth=2;g.beginPath();g.arc(0,0,8+press*22,0,Math.PI*2);g.stroke();g.globalAlpha=1;}
    g.fillStyle=colors.paper;g.strokeStyle='#091320';g.lineWidth=1.5;g.beginPath();g.moveTo(0,0);g.lineTo(2,19);g.lineTo(7,13);g.lineTo(14,22);g.lineTo(18,19);g.lineTo(11,10);g.lineTo(21,9);g.closePath();g.fill();g.stroke();g.restore();
  }
  window.SignalDesk=Object.freeze({W,H,g,colors,clamp,ease,mix,screen,fill,stroke,label,line,dot,backdrop,camera,screenToWorld,panel,plot,slider,sliderValue,contains,flow,dial,cursor});
})();
