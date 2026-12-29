// Spherical fields are evaluated on unit normals. All tiers sample the same continuous design.
const colors=[
 '071440 164bbe 03dbdf c6ffb6 f5fff0',
 '210c43 632596 e0458f ffad67 fff0c9',
 '090d28 292374 9a4cbd ff8d37 fff6bf',
 '151858 344ec6 a088ff 59f4ee fff9d5',
 '351434 9c2853 ef6463 ffb281 fff4d0',
 '111d2b 25435b 619792 f08b48 ffe1a4',
 '051646 3146a8 6b9efd fda451 fffad2',
 '2d1249 99265c f87e55 4be4bc fffacb',
 '072f39 06666b 27c299 f9c759 fffcd3',
 '101945 235ca2 2bdcca f2a096 fff8be'
].map(row=>row.split(' ').map(s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16))));
const {sin,cos,abs,sqrt,PI,min,max}=Math;
const sat=x=>max(0,min(1,x));
const line=(d,w)=>{const a=sat(1-abs(d)/w);return a*a*(3-2*a)};
export function surface102(id,w){
 if(!/^surface102-[0-9]-[0-9a-f]{8}-[0-9a-f]{8}$/.test(id)||![256,512,1024,2048,4096].includes(w))throw Error('Invalid surface request');
 const [,family,u,v]=id.split('-'),k=Number(family),p=parseInt(u,16)/4294967296*2*PI,q=parseInt(v,16)/4294967296*2*PI;
 const [night,mid,sea,gold,white]=colors[k],height=w/2,out=new Uint8ClampedArray(4*w*height);
 const tilt=.55*sin(p)+.42*cos(q),ct=cos(tilt),st=sin(tilt),freq=4.2+1.6*cos(q);
 const angles=Array.from({length:w},(_,i)=>{const a=((i+.5)/w-.5)*2*PI+p;return [cos(a),sin(a)]});
 let at=0;
 for(let j=0;j<height;j++){
  const phi=PI*(j+.5)/height,r=sin(phi),b=cos(phi);
  for(let i=0;i<w;i++){
   const a=r*angles[i][0],x=a*ct-b*st,y=a*st+b*ct,z=r*angles[i][1];
   const f=sin(freq*x+q+1.5*sin(3*y+z))+cos(4*y+2*z+p)+.48*sin(9*z-5*x+2*y);
   const grain=sin(37*x+21*y+13*z)*sin(17*x-48*y+23*z);
   const g=f+.19*sin(16*y-7*z+3*f)+.08*grain;
   let tone=.46+.24*g,vein=0,fire=0,spark=0;
   const h=y+.13*sin(4*x+2*z+q)+.04*g;
   switch(k){
    case 0:{
     const flux=7*h+2*sin(3*z-4*x+p);
     tone=.43+.24*sin(flux)+.13*g;vein=line(sin(flux*3),.28);
     fire=line(sin(flux),.12);spark=line(sin(41*h+4*x),.12)*vein;break
    }
    case 1:{
     const da=sin(5*x+2*g+3*z),db=cos(7*y-5*z+q+.7*f);
     const d=da*da+db*db;
     vein=line(da,.13)+line(db,.11);fire=1/(1+13*d);spark=line(d,.035);tone=.4+.17*f+.36*fire;break
    }
    case 2:{
     const ring=y+.18*sin(3*x+p)*z;
     const orbit=abs(ring);
     tone=.17+.09*g+.27*line(orbit,.52);
     fire=line(orbit,.28)*(.64+.34*sin(95*ring+4*f));
     vein=line(orbit-.31,.023)+.44*line(sin(38*ring),.16)*line(orbit,.65);
     spark=line(ring,.052);break
    }
    case 3:{
     const wave=8*y+2.6*sin(4*x+q+3*z),other=7*z+2*cos(4*y+p);
     tone=.42+.23*cos(wave)+.19*sin(other);vein=line(sin(4*wave),.21)*.8;
     fire=line(sin(wave),.15);spark=fire*line(sin(other),.45);break
    }
    case 4:{
     const shell=10*h+2*sin(4*z+f);
     tone=.48+.18*g+.22*sin(shell);fire=line(sin(shell),.28);
     vein=.8*line(cos(5*shell),.3);spark=line(sin(shell),.06);break
    }
    case 5:{
     const d=sqrt(x*x+y*y),gear=d+.021*sin(28*Math.atan2(y,x)+q);
     tone=.27+.12*f+.27*cos(24*d);vein=line(sin(38*d),.26);
     fire=line(gear-.68,.052)+line(d-.36,.04)+line(z,.12);
     spark=line(d-.57,.045)*line(sin(9*Math.atan2(y,x)),.36);break
    }
    case 6:{
     const m=sin(18*x+2*f),n=cos(20*z-4*y+q);
     tone=.36+.2*f+.14*m*n;vein=line(m,.09)*.5+line(n,.08)*.5;
     fire=line(m*m+n*n,.36);spark=line(m*m+n*n,.055);break
    }
    case 7:{
     const l=sin(15*h+2.2*sin(6*x+q)),m=cos(13*z-6*y+f);
     tone=.42+.21*l+.23*m;fire=line(l,.38)*(.6+.4*m);vein=line(m,.34);spark=line(l,.12)*line(m,.6);break
    }
    case 8:{
     const steps=4*x+3*z+2*sin(y*3+q);
     tone=.48+.3*cos(steps)*sin(y*7)+.08*g;
     vein=line(sin(steps*3),.17);fire=line(sin(y*21),.16);spark=fire*vein;break
    }
    default:vein=line(sin(9*g),.19);fire=line(g,.23);spark=line(g,.045)
   }
   const dust=sin(143*x+53*y+31*z+p)*cos(64*x-39*y+159*z+q);
   spark=sat(spark+.84*line(1-dust,.015));tone=sat(tone+.04*grain+.025*dust);
   const low=sat(tone*1.9),high=sat(1.9*tone-.8+.4*vein),glow=sat(fire+.31*vein);
   for(let c=0;c<3;c++){
    let value=night[c]+(mid[c]-night[c])*low;
    value+=(sea[c]-value)*high;value+=(gold[c]-value)*glow;
    out[at++]=value+(white[c]-value)*spark
   }
   out[at++]=255
  }
 }
 return out
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=async({data:{id,width}})=>{
 try{
  const canvas=new OffscreenCanvas(width,width/2);
  canvas.getContext('2d',{alpha:false}).putImageData(new ImageData(surface102(id,width),width,width/2),0,0);
  self.postMessage(await canvas.convertToBlob({type:'image/jpeg',quality:.92}))
 }catch{self.postMessage(null)}
}
