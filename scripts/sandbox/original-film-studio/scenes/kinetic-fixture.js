// Original MyWay technical qualification fixture, not one of the final artistic demos.
// Deterministic procedural geometry. No publisher/reference media, imported assets, fonts, narration or audio.
(() => {
 const c=document.getElementById('stage'),g=c.getContext('2d',{alpha:false});
 const W=c.width,H=c.height,TAU=Math.PI*2;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function circle(x,y,r,fill,stroke,w=1){g.beginPath();g.arc(x,y,r,0,TAU);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}}
 function render(time){
  const t=clamp(time,0,4),p=t/4,centerX=W/2+120*Math.sin(p*TAU),centerY=H/2-50*Math.cos(p*TAU);
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
  const bg=g.createRadialGradient(centerX,centerY,0,W/2,H/2,W*.68);bg.addColorStop(0,'#23475d');bg.addColorStop(.48,'#112331');bg.addColorStop(1,'#050a13');g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.strokeStyle='#1e3c4c';g.lineWidth=1;g.globalAlpha=.7;
  for(let i=-10;i<=10;i++){const x=W/2+i*108-30*Math.sin(p*TAU);g.beginPath();g.moveTo(x,-40);g.lineTo(x+180,H);g.stroke();}
  for(let y=0;y<H;y+=95){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  g.globalAlpha=1;
  g.save();g.translate(centerX,centerY);g.rotate(-.22+.24*Math.sin(p*TAU));
  for(let i=0;i<4;i++){
   const r=145+i*61,angle=t*(.42+i*.18)+i*.9;g.beginPath();g.ellipse(0,0,r*1.3,r,.16*i,0,TAU);g.lineWidth=7-i;g.strokeStyle=['#edc17e','#7ad9e4','#577f9c','#536a8a'][i];g.stroke();
   g.beginPath();g.ellipse(0,0,r*1.3,r,.16*i,angle,angle+.76);g.lineWidth=17-i*2;g.strokeStyle='#e5f1e8';g.stroke();
   const x=r*1.3*Math.cos(angle),y=r*Math.sin(angle);g.save();g.rotate(.16*i);circle(x,y,19,'#eef9ef','#81e1e8',4);g.restore();
  }
  const grad=g.createRadialGradient(-30,-25,0,0,0,115);grad.addColorStop(0,'#ecf7e0');grad.addColorStop(.38,'#83e4da');grad.addColorStop(1,'#184753');circle(0,0,112,grad,'#b3f9dd',3);
  for(let i=0;i<7;i++){const ang=i*TAU/7+t*.55;const rad=74+12*Math.sin(t*2+i);circle(rad*Math.cos(ang),rad*Math.sin(ang),9,'#144453','#d3f5dc',2);}
  g.restore();
  for(let i=0;i<16;i++){const x=120+i*112;circle(x,965,4+i%3,'#577987');if(i===Math.min(15,Math.floor(p*16)))circle(x,965,17,'#edc17e');}
  g.fillStyle='#7f9ca7';g.fillRect(120,1012,1680,2);g.fillStyle='#c0ebde';g.fillRect(120,1010,1680*p,6);
 }
 window.MyWayOriginalFilm=Object.freeze({render});
})();
