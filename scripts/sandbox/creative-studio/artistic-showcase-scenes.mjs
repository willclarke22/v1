// Original fictional scenes. All imagery is procedural, with no imported pictures,
// logos, soundtrack, actual historical incident, or historical film composition.
// Each function is serialized into an isolated offline browser frame.
function tools(g){
 const tau=Math.PI*2,rand=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)},clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
 function line(points,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
 function poly(points,c,stroke=null,w=1){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}}
 function oval(x,y,rx,ry,c,stroke=null,w=1,a=0){g.beginPath();g.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),a,0,tau);g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}}
 function text(s,x,y,size,c='#f5f1e8',weight=500,align='left',family='Arial, sans-serif'){g.fillStyle=c;g.font=weight+' '+size+'px '+family;g.textBaseline='alphabetic';g.textAlign=align;g.fillText(s,x,y);}
 function gradient(x1,y1,x2,y2,stops){const v=g.createLinearGradient(x1,y1,x2,y2);stops.forEach(([p,c])=>v.addColorStop(p,c));return v;}
 function glow(x,y,r,c,edge='transparent'){const v=g.createRadialGradient(x,y,0,x,y,r);v.addColorStop(0,c);v.addColorStop(1,edge);return v;}
 function vignette(a=.5){const v=g.createRadialGradient(480,250,165,480,250,570);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,'+a+')');rect(0,0,960,540,v);}
 function grain(n=3800,a=.11,seed=1){g.save();for(let i=0;i<n;i++){const x=rand(i*7+seed)*960,y=rand(i*7+1+seed)*540;g.globalAlpha=a*rand(i*7+2);rect(x,y,.8+2*rand(i*3),.6+rand(i*5),i%3?'#e8dfc7':'#121723');}g.restore();}
 function arc(x,y,r,a,b,c,w=1){g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke();}
 function panel(x,y,w,h,c='#162735',edge='#536571'){rect(x,y,w,h,c);g.strokeStyle=edge;g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1);}
 return {tau,rand,clamp,ease,rect,line,poly,oval,text,gradient,glow,vignette,grain,arc,panel};
}
// Atmospheric wet street, original architecture and geometric vehicle designs.
function city(g,t){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,gradient,glow,rand,vignette,grain}=S;
 rect(0,0,960,540,gradient(0,0,0,540,[[0,'#14233e'],[.46,'#51637b'],[.76,'#b47869'],[1,'#182334']]));
 rect(0,0,960,420,glow(665,216,340,'#e0a18a77'));
 const drift=t*7;for(let layer=0;layer<3;layer++){const base=352-layer*0,step=layer===0?42:layer===1?66:86;for(let i=-2;i<Math.ceil(960/step)+3;i++){
 const a=i+40*layer,x=i*step-(drift*(layer+1))%step,h=55+rand(a+8)*150+layer*40,w=step-8+rand(a+2)*10,y=base-h;
 const c=['#35465b','#26354b','#1b2e43'][layer];rect(x,y,w,h,c);
 poly([[x+w,y],[x+w+11,y+7],[x+w+11,base],[x+w,base]],['#263648','#1f2b3d','#152536'][layer]);
 if(rand(a+22)>.66){rect(x+w*.43,y-20,3,20,c);rect(x+w*.43,y-22,5,3,'#ffc38a');}
 const n=Math.floor((h-14)/(layer===2?20:16));for(let r=0;r<n;r++)for(let k=0;k<Math.max(2,Math.floor(w/14));k++){const z=rand(a*83+r*11+k);rect(x+6+k*14,y+10+r*(layer===2?20:16),layer===2?7:5,layer===2?11:7,z>.70?'#ead29d':z>.45?'#6c8791':'#19283b');}
 }}
 rect(0,352,960,188,gradient(0,352,0,540,[[0,'#1a2433'],[1,'#070e19']]));
 poly([[420,352],[543,352],[960,540],[0,540]],'#172331');
 for(let i=0;i<80;i++){const x=rand(i*5)*960,y=356+rand(i*5+1)*184;rect(x,y,5+rand(i*5+3)*100,1+rand(i*5+4)*3,i%3?'#a07d6350':'#537d9570');}
 for(let i=0;i<7;i++){let y=356+((i/7+t*.12)%1)**2*184,w=(y-350)*.12;rect(480-w/2,y,w,Math.max(1,w*.12),'#d4b98b');}
 for(let i=0;i<4;i++){const f=((t*.11+i*.26)%1),y=370+f*f*145,x=510+f*190,size=8+f*58;
 poly([[x-size,y],[x+size,y],[x+size*.7,y-size*.45],[x-size*.65,y-size*.45]],'#223b4b','#8295a2',1);rect(x-size*.8,y-2,13*f+3,3+f*4,'#ff684f');rect(x+size*.55,y-2,13*f+3,3+f*4,'#ff684f');
 rect(x-size,y+5,size*2,Math.max(3,size*.8),gradient(x,y+4,x,y+size,[[0,'#ff72556c'],[1,'#ff725500']]));}
 for(let i=0;i<4;i++){const x=75+i*247;line([[x,356],[x,270],[x+17,254]],'#283747',4);oval(x+17,254,4,2,'#ffe6b6');rect(x-10,240,50,36,glow(x+17,254,25,'#ffd99566'));}
 for(let i=0;i<180;i++){const x=(rand(i*17)*960+t*79)%960,y=(rand(i*17+1)*540+t*140)%540;line([[x,y],[x-6,y+16]],'#c2d8e526',.65);}
 grain(2300,.12,12);vignette(.38);
}
// Fictional storm/wind study, editorial captions use the existing engine.
function caption(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,vignette,grain}=S;
 g.save();g.scale(2,2);
 rect(0,0,960,540,gradient(0,0,0,540,[[0,'#12324a'],[.55,'#638d98'],[1,'#ddd3aa']]));
 for(let l=0;l<3;l++)for(let i=0;i<25;i++){const x=rand(i*7+l*81)*1100-80+t*(l+1)*3,y=35+l*74+rand(i*4)*64;oval(x,y,45+rand(i)*80,12+rand(i+3)*24,['#496b7a88','#9aadb088','#c6c3a85c'][l]);}
 poly([[0,282],[110,205],[191,236],[314,165],[472,252],[612,192],[790,270],[960,214],[960,540],[0,540]],'#54777d');
 poly([[0,340],[200,269],[358,321],[530,239],[705,307],[960,241],[960,540],[0,540]],'#3f656b');
 poly([[0,404],[198,330],[410,389],[613,337],[960,369],[960,540],[0,540]],'#294e54');
 for(let i=0;i<6;i++){const x=100+i*150,y=335-(i%3)*26,h=95+(i%2)*30;line([[x,y],[x,y-h]],'#ece6d4',4);oval(x,y-h,5,5,'#f1e8d4');for(let k=0;k<3;k++){const a=t*.95+k*2.094;poly([[x,y-h],[x+Math.cos(a-.055)*43,y-h+Math.sin(a-.055)*43],[x+Math.cos(a+.075)*50,y-h+Math.sin(a+.075)*50]],'#eee7d5');}}
 rect(0,356,960,184,gradient(0,356,0,540,[[0,'#152b3100'],[1,'#0b171bef']]));
 for(let i=0;i<8;i++){const y=166+i*18;g.globalAlpha=.20;line([[30,y],[180+t*14,y-7],[328+t*10,y-13]],'#ecf0dc',1.3);g.globalAlpha=1;}
 grain(2600,.15,11);vignette(.30);g.restore();
 H.lowerThird(t,0,'FIELD NOTES','Illustrated wind study',100,700);
 H.capCard([0,8,'Reading|{the wind}','A landscape in motion',.82],t);
}
function countdown(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,panel,arc,vignette,grain}=S;
 rect(0,0,960,540,gradient(0,0,960,540,[[0,'#091828'],[.55,'#152a3c'],[1,'#060b14']]));
 for(let i=0;i<3;i++){const x=34+i*307;panel(x,52,278,304,'#0c1c29','#4e6978');rect(x,52,278,3,i===1?'#f1b762':'#68b3bd');text(['UPLINK','ATTITUDE','POWER'][i],x+16,80,12,'#99bec6',700);}
 // central orbital radar
 const cx=480,cy=202;for(let i=0;i<4;i++)arc(cx,cy,26+i*28,0,Math.PI*2,'#355965',1);
 for(let k=0;k<8;k++){const a=k*Math.PI/4;line([[cx,cy],[cx+110*Math.cos(a),cy+110*Math.sin(a)]],'#355965',.8);}
 poly([[cx,cy],[cx+112*Math.cos(t),cy+112*Math.sin(t)],[cx+112*Math.cos(t-.7),cy+112*Math.sin(t-.7)]],'#5bddc121');
 arc(cx,cy,69,0,Math.PI*2,'#7097a3',1.5);oval(cx+69*Math.cos(t*.36),cy+69*Math.sin(t*.36),5,5,'#ffce7e');
 for(let i=0;i<2;i++){const x=i?663:48;for(let k=0;k<5;k++)line([[x,105+k*42],[x+250,105+k*42]],'#263c49');for(let k=0;k<2;k++){const pts=Array.from({length:65},(_,j)=>[x+j*3.9,157+k*80+18*Math.sin(j*.24+t*(k+1)+i)+6*Math.sin(j*.71)]);line(pts,k?'#e9b36d':'#63c9c8',2);}
 for(let j=0;j<6;j++){rect(x+j*41,299,29,7+12*rand(j+i*6+t*.001),'#4b8c93');}}
 rect(32,386,896,112,'#0b131d');rect(32,386,5,112,'#e7b260');text('SIMULATION / SEQUENCE CLOCK',52,413,13,'#a5bdc5',700);
 H.slots(H.fmtT(-32+t*2.3,1),48,478,'bold 72px monospace','#ffd091');
 text('SYSTEMS CHECK',590,430,14,'#98c6c5',700);for(let i=0;i<14;i++)rect(592+i*21,451,15,18,i<Math.floor(4+t*1.1)?'#67c8b4':'#304553');
 grain(2000,.08,41);vignette(.35);
}
function kino(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,grain,rand}=S;
 rect(0,0,960,540,'#e5d3a9');H.band(405,285,1460,178,-.30,'#ac312a');H.band(560,420,1230,23,-.30,'#1c292d');
 H.withClip(H.slant(410,990,28,500,-.31),()=>{rect(332,0,628,540,'#24313a');
 const cx=692+t*6,cy=255;for(let i=0;i<28;i++){const a=i*Math.PI/14;poly([[cx,cy],[cx+720*Math.cos(a),cy+720*Math.sin(a)],[cx+720*Math.cos(a+.047),cy+720*Math.sin(a+.047)]],'#c5b99124');}
 oval(cx,cy,147,147,'#dfbe78','#e8dbac',3);oval(cx,cy,118,118,'#b94132');oval(cx,cy,83,83,'#282e31');
 for(let i=0;i<8;i++){const a=i*Math.PI/4+t*.25;oval(cx+61*Math.cos(a),cy+61*Math.sin(a),13,13,'#e2d2a8');}oval(cx,cy,22,22,'#e0c078');
 for(let i=0;i<15;i++)line([[412+i*45,520],[660+i*45,20]],'#e9d9a629',1);});
 text('THE',56,133,34,'#263236',900);text('AGE OF',52,199,70,'#222d2e',900);text('MOTION',48,290,90,'#eee0b7',900);
 H.band(295,333,430,15,-.30,'#bd3b30');
 text('MECHANICAL RHYTHM',62,449,19,'#29383d',800);text('An illustrated study',62,477,16,'#324047',500);
 for(let i=0;i<11;i++)rect(60+i*22,498,13,13,i%3?'#ad332c':'#24313a');
 grain(8500,.25,26);
}
function micro(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,vignette,grain}=S;
 rect(0,0,960,540,gradient(0,0,960,540,[[0,'#281634'],[.45,'#693d68'],[1,'#b57591']]));
 const cam=H.camAt(Math.min(2.4,t*.34));
 g.save();g.setTransform(cam.a[0],cam.a[1],-cam.a[1],cam.a[0],cam.b[0],cam.b[1]);
 for(let i=0;i<170;i++){const x=(i%16-7.5)*60+rand(i*9)*23-11,y=(Math.floor(i/16)-5)*57+rand(i*9+1)*18;const r=23+rand(i*9+2)*10;
 g.save();g.translate(x,y);g.rotate(rand(i*9+3)*Math.PI);
 const fill=glow(-r*.25,-r*.25,r*1.15,'#ffb0b3dd','#8c367d55');
 oval(0,0,r,r*.81,fill,'#e39ab3ac',1.3);oval(1,1,r*.76,r*.62,'#b7709d28','#f4b3c144',.65);
 for(let k=0;k<15;k++){const a=rand(i*100+k)*Math.PI*2,dist=rand(i*100+k+1)*r*.7;oval(Math.cos(a)*dist,Math.sin(a)*dist,1.1+rand(k+i)*1.8,.8+rand(k+i+1),k%3?'#f8bacd88':'#7c3b7588');}
 const nx=-3+rand(i+14)*7,ny=-2;oval(nx,ny,r*.31,r*.25,glow(nx-3,ny-3,r*.42,'#ad91c8','#4b275f'),'#d99abc',.6);
 for(let k=0;k<8;k++)oval(nx+(rand(i*80+k)-.5)*r*.34,ny+(rand(i*80+k+11)-.5)*r*.24,.8,.65,'#452958aa');
 g.restore();}
 g.restore();rect(0,0,960,540,glow(330,170,430,'#f0b3d322'));grain(5500,.16,82);vignette(.64);
 rect(30,445,235,61,'#23182ccc');text('SYNTHETIC TISSUE',44,470,14,'#ffe9ef',800);line([[45,488],[113,488]],'#f9e2e4',3);text('illustrative scale',126,493,11,'#eed4df');
}
function newsroom(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,arc,grain,vignette}=S;
 H.studioBg(t);
 g.save();g.scale(2,2);
 // Dimensional, original world-news graphic, no maps or external footage.
 const cx=657,cy=222,r=163;oval(cx,cy,r+24,r+24,'#d6b7560a','#a8b3c43d',1);
 oval(cx,cy,r,r,glow(cx-55,cy-60,r*1.65,'#4b6174','#151d2a'),'#d3b764',1.8);
 g.save();g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.clip();
 for(let i=0;i<10;i++){const a=i*19+(t*16)%19;oval(cx,cy,r*Math.abs(Math.sin(a*.029)),r,'#ffffff00','#a2b6bd4d',1);}
 for(let i=-3;i<=3;i++)oval(cx,cy+i*40,Math.sqrt(Math.max(0,r*r-(i*40)**2)),12,'#ffffff00','#a2b6bd4d',1);
 for(let i=0;i<100;i++){const a=rand(i*10)*6.28+t*.14,rad=rand(i*10+1)*r;oval(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,1.4,1.2,i%4?'#d3b76699':'#fff1a4');}
 g.restore();
 for(let i=0;i<4;i++)arc(cx,cy,r+13+i*7,1+t*.1+i*.48,3.2+t*.1+i*.48,i%2?'#c7d1d14d':'#ebc95cba',2);
 poly([[0,68],[465,68],[408,392],[0,392]],'#101b26e8');rect(42,83,6,51,'#ebc956');text('THE DAILY',63,112,35,'#f3dc8e',800);text('MOTION',58,206,77,'#f7f3e7',900);text('BRIEF',58,278,77,'#f7f3e7',900);line([[60,302],[357,302]],'#ebc956',3);text('A fictional global report',62,331,18,'#b7c6cf',500);g.restore();
 // Native-size flip tiles, used as moving program markers.
 for(let i=0;i<3;i++)H.flipTile(1040+i*170,884,148,116,String(i+1),String(i+4),1+i*.7,t,H.F.b8(79),H.C.paper);
 g.save();g.scale(2,2);rect(0,431,960,5,'#d9bb57');rect(0,436,960,104,'#101720');text('WORLD IN MOTION',42,477,22,'#f2d46c',800);text('Science  /  Culture  /  Discovery',42,506,16,'#c7d2d7',500);grain(2100,.10,8);vignette(.32);g.restore();
}
function harbor(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,grain}=S;
 rect(0,0,960,540,gradient(0,0,0,540,[[0,'#bdb9a9'],[.58,'#e4d9c2'],[1,'#605f55']]));
 for(let i=0;i<35;i++)oval(rand(i*6)*1100-60,62+rand(i*6+1)*90,65+rand(i)*95,12+rand(i+1)*17,'#e5dfd03d');
 for(let i=0;i<14;i++){const x=i*75-t*2,h=35+rand(i+19)*86;rect(x,288-h,64,h,'#8a8578');for(let j=0;j<4;j++)rect(x+j*15+5,300-h,5,13,'#b8b09d');}
 rect(0,290,960,250,gradient(0,290,0,540,[[0,'#858177'],[1,'#333b3b']]));
 for(let i=0;i<150;i++){const x=rand(i*5)*960,y=295+rand(i*5+1)*245;line([[x,y],[x+15+rand(i*5+2)*86,y+1]],i%3?'#e0d5b343':'#201d1a5a',1+rand(i+7));}
 // fictional cargo vessel and harbor cranes
 const x=120+t*16,y=306;poly([[x,y],[x+455,y],[x+407,y+47],[x+80,y+47]],'#282d2b');rect(x+60,y-21,330,21,'#3e4240');
 for(let i=0;i<5;i++){rect(x+94+i*51,y-43-(i%2)*14,48,30+(i%2)*14,['#70685b','#4b504d','#878072'][i%3]);for(let j=0;j<6;j++)line([[x+99+i*51+j*7,y-39-(i%2)*14],[x+99+i*51+j*7,y-22]],'#b7ae9577',.7);}
 rect(x+333,y-83,58,62,'#d2c8ac');rect(x+356,y-102,20,22,'#555950');for(let i=0;i<4;i++)rect(x+341+i*12,y-77,8,11,'#454a45');
 for(let i=0;i<3;i++){const a=620+i*119;line([[a,297],[a,113],[a-96,170],[a+52,170]],'#5a5b50',5);line([[a-96,170],[a+34,126]],'#676759',2);line([[a-75,169],[a-75,249+i*9]],'#57594d',1.5);rect(a-85,249+i*9,20,8,'#4e5149');}
 rect(0,392,960,148,gradient(0,392,0,540,[[0,'#191c1b00'],[1,'#101210d9']]));
 text('THE WORKING HARBOR',480,463,42,'#e9dec4',700,'center','Georgia, serif');text('An imagined industrial chronicle',480,493,16,'#d0c8b4',500,'center','Georgia, serif');
 grain(10000,.31,2);H.filmLook(Math.floor(t*24),.7);
}
function sports(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,arc,vignette,grain}=S;
 rect(0,0,960,540,'#172b27');rect(44,50,872,442,'#1f513e');
 for(let i=0;i<10;i++)rect(44+i*87.2,50,87.2,442,i%2?'#326047':'#2b563f');
 g.strokeStyle='#a4bda8';g.lineWidth=2;g.strokeRect(60,66,840,410);line([[480,66],[480,476]],'#a4bda8',2);arc(480,270,65,0,Math.PI*2,'#a4bda8',2);oval(480,270,3,3,'#bed2c0');
 for(const x of [60,762])g.strokeRect(x,154,138,232);
 for(const x of [60,850])g.strokeRect(x,221,50,98);
 const blue=[[170,280],[280,150],[355,365],[485,195],[630,250],[716,144]],red=[[245,215],[400,150],[460,335],[580,282],[690,360],[780,205]];
 function player(p,i,color){const x=p[0]+Math.sin(t*.7+i)*10,y=p[1]+Math.cos(t*.6+i)*8;oval(x+4,y+6,15,9,'#082c24a8');oval(x,y,11,11,color,'#e6e4d4',1.2);text(String(i+1),x,y+4,10,'#142e31',800,'center');return [x,y];}
 const b=blue.map((p,i)=>player(p,i,'#99d9ee'));red.forEach((p,i)=>player(p,i,'#ef9b81'));
 const k=Math.min(1,t/2.6);H.ring(b[0][0],b[0][1]+10,34,'#ffce68',Math.min(1,t+.15),t,{beam:false});
 H.marker(H.wob(H.bez(b[0],[370,90],b[3]),1.6,4),k,'#ffce68',6,{arrow:true});
 H.marker(H.wob(H.bez(b[3],[600,96],b[5]),1.8,8),Math.min(1,Math.max(0,(t-1.3)/2.6)),'#a7e7f7',6,{arrow:true});
 text('PASSING LANES',46,33,16,'#e5e9d8',800);text('OVERHEAD STUDY',914,33,12,'#bbd1cc',700,'right');grain(4800,.08,7);vignette(.26);
}
function investigate(g,t,H){
 const S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,gradient,glow,rand,grain,panel}=S;
 rect(0,0,960,540,gradient(0,0,960,540,[[0,'#101c26'],[1,'#080d14']]));
 text('SIGNAL / MATERIAL ANALYSIS',32,36,17,'#f2e9d8',800);text('Fictional specimen study',930,36,13,'#a6bbca',500,'right');
 function specimen(x,y,w,h,z){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();rect(x,y,w,h,gradient(x,y,x+w,y+h,[[0,'#344753'],[1,'#0c1923']]));
 const xx=x+w*.5,yy=y+h*.48,r=Math.min(w,h)*.34*z;
 oval(xx,yy,r,r*.77,glow(xx-r*.35,yy-r*.3,r*1.4,'#afc1b9','#394c55'),'#a0c8c6',1.2);
 for(let i=0;i<38;i++){const a=rand(i*7)*6.28,rr=rand(i*7+1)*r;line([[xx+Math.cos(a)*rr,yy+Math.sin(a)*rr*.77],[xx+Math.cos(a+.35)*(rr+12),yy+Math.sin(a+.35)*(rr+12)*.77]],i%3?'#aec4c18c':'#4b6269',.8);}
 for(let i=0;i<20;i++){const a=i*.31;oval(xx+Math.cos(a)*r*.68,yy+Math.sin(a)*r*.52,2,2,'#b1ddd2');}g.restore();}
 panel(30,56,557,326,'#14232d','#425b68');specimen(42,69,533,269,1.18);H.ring(309,204,82,Math.min(1,t/1.7),null);line([[367,147],[449,98],[554,98]],'#ff6e54',1.8);text('SURFACE DETAIL',449,91,12,'#ffc3a9',700);text('A / PRIMARY VIEW',45,366,13,'#b3c8ca',700);
 panel(607,56,323,156,'#14232d','#425b68');specimen(620,66,296,108,2.3);text('B / MAGNIFIED REGION',622,198,13,'#b3c8ca',700);
 panel(607,224,323,158,'#14232d','#425b68');text('C / COMPARATIVE TRACE',622,248,12,'#b3c8ca',700);
 for(let j=0;j<4;j++)line([[624,267+j*25],[914,267+j*25]],'#35515c',.7);
 for(let k=0;k<2;k++)line(Array.from({length:80},(_,i)=>[624+i*3.65,300+k*27+16*Math.sin(i*.23+t*.5+k)+8*Math.sin(i*.83)]),k?'#e9a26e':'#7bc8c1',1.5);
 panel(30,400,900,107,'#101c25','#405963');text('SYNTHETIC SIGNAL',43,426,12,'#a9bdce',700);H.wave('demo',43,468,870,54,Math.min(.99,t/7));
 grain(2000,.12,25);
}
function threeSetup(stage,options={}){
 const T=window.THREE, scene=new T.Scene(),r=new T.WebGLRenderer({canvas:stage,antialias:true,preserveDrawingBuffer:true});
 r.setSize(960,540,false);r.setPixelRatio(2);
 r.shadowMap.enabled=!!options.shadows;r.shadowMap.type=T.PCFSoftShadowMap;
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
 scene.background=new T.Color(options.bg||'#203144');
 const camera=new T.PerspectiveCamera(options.fov||39,16/9,.08,2000);
 scene.add(new T.HemisphereLight(options.sky||'#f1eeff',options.bounce||'#4b5266',1.7));
 function light(color,intensity,x,y,z,shadow=false){const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);if(shadow){l.castShadow=true;l.shadow.mapSize.set(1024,1024);const d=options.shadowSize||15;Object.assign(l.shadow.camera,{left:-d,right:d,top:d,bottom:-d,near:.5,far:100});l.shadow.bias=-.0004;}scene.add(l);return l;}
 light(options.key||'#ffe0b0',2.7,-7,12,8,!!options.shadows);light('#a1cdfd',1.9,8,5,-9);
 const mat=(color,metalness=0,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness});
 function mesh(geo,material,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
 const cyl=(rt,rb,h,m,x,y,z,p,n=48)=>mesh(new T.CylinderGeometry(rt,rb,h,n),m,x,y,z,p);
 function aim(x,y,z,tx=0,ty=0,tz=0){camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);}
 function studioEnv(){
  // Original procedural light cards, converted to a local environment map.
  const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
  g.fillStyle='#273342';g.fillRect(0,0,1024,512);
  for(const v of [[130,105,260,110,'#fff3d1'],[590,80,70,240,'#90cfff'],[870,135,120,185,'#ffd7b1']]){g.fillStyle=v[4];g.fillRect(v[0],v[1],v[2],v[3]);}
  const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
  const pm=new T.PMREMGenerator(r);const env=pm.fromEquirectangular(tex);scene.environment=env.texture;tex.dispose();pm.dispose();
 }
 return {T,scene,r,camera,mat,mesh,box,cyl,aim,studioEnv};
}
function brickTown(stage){
 const A=window.__mywayThreeSetup(stage,{bg:'#d6e4e5',shadows:true,shadowSize:15,fov:37}),{T,scene,r,camera,mat,mesh,box,cyl,aim}=A,B=window.__reviewed['styles/brick-toy/demo/bricks.js'];
 const palette=['#517c8f','#dba45b','#b6503f','#d9cbaf','#668b78'];
 function piece(w,d,h,c,x,y,z,parent=scene,plate=false){const m=plate?B.plate(w,d,c):B.brick(w,d,c,{h});m.position.set(x,y,z);m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});parent.add(m);return m;}
 box(200,.4,200,mat('#91a8ad'),0,-.65,0);
 piece(16,13,.4,'#ccb895',0,0,0,scene,true);
 box(5,.12,13,mat('#394c53'),0,.49,0);
 for(let i=-5;i<6;i+=2)box(.13,.035,.85,mat('#ead8ab'),0,.57,i);
 for(const x of [-3.2,3.2]){box(.7,.16,13,mat('#e8d8bf'),x,.58,0);for(let j=-5;j<=5;j+=2)box(.5,.05,.035,mat('#9c9384'),x,.68,j);}
 for(let side of [-1,1])for(let j=0;j<3;j++){
 const x=side*5.45,z=-4+j*4,h=3+(j+side+1)%3,color=palette[(j+(side+1)*2)%palette.length];
 for(let y=0;y<h;y++)piece(3,3,.8,y===0?'#dad0b8':color,x,.45+y*.8,z);
 piece(4,4,.4,side<0?'#c77952':'#49636c',x,.45+h*.8,z,scene,true);
 for(let y=0;y<h;y++)for(let k=0;k<2;k++){const wx=x-side*1.53, wz=z+(k-.5)*1.22;box(.08,.47,.72,mat('#233b46'),wx,.85+y*.8,wz);box(.10,.36,.56,mat((y+j+k)%3?'#e0c995':'#3a6677'),wx-side*.05,.85+y*.8,wz);}
 for(let k=0;k<2;k++)box(.48,.47,.08,mat('#446779'),x+(k-.5)*1.2,.85+h*.5,z+1.53);
 }
 for(const x of [-3.6,3.6])for(const z of [-5,0,5]){cyl(.14,.18,1.7,mat('#3d545f'),x,1.45,z);box(.62,.16,.24,mat('#e8c97b'),x+(x>0?-.21:.21),2.36,z);cyl(.22,.3,.2,mat('#ddd1ae'),x,.76,z);}
 // Original delivery vehicle and small park trees, built from modular blocks.
 const car=new T.Group();scene.add(car);piece(2,3,.65,'#d8aa55',0,.32,0,car);piece(2,1,.70,'#ede3ca',0,.96,-.5,car);box(1.7,.4,.08,mat('#416273'),0,1.26,-1.03,car);
 for(const x of [-1.05,1.05])for(const z of [-.94,.94]){const w=cyl(.38,.38,.26,mat('#283132'),x,.27,z,car,24);w.rotation.z=Math.PI/2;}
 const shuttle=new T.Group();scene.add(shuttle);piece(1,2,.5,'#497f95',0,.22,0,shuttle);piece(1,1,.6,'#eee0c2',0,.72,.1,shuttle);
 for(const z of [5.6,-5.6])for(const x of [-7.1,7.1]){cyl(.12,.19,.8,mat('#816047'),x,1,z);mesh(new T.DodecahedronGeometry(.68,0),mat('#527b59'),x,1.75,z);}
 window.render=t=>{car.position.set(-1.3,.56,-4+t*.9);shuttle.position.set(1.3,.56,5-t*1.10);aim(13-t*.48,12.5,17+t*.16,0,1.3,.3);r.render(scene,camera);};
}
function physical(stage){
 const A=window.__mywayThreeSetup(stage,{bg:'#182b3a',shadows:true,fov:37,shadowSize:12}),{T,scene,r,camera,mat,mesh,box,cyl,aim,studioEnv}=A,L=window.__reviewed['core/lib.js'];studioEnv();
 box(90,.4,90,mat('#1e3543',.32,.4),0,-.3,0);
 cyl(4.7,4.75,.32,mat('#927351',.3,.48),0,.14,0);cyl(4.48,4.48,.07,mat('#243e4b',.5,.28),0,.33,0);
 for(let k=0;k<48;k++){const a=k*Math.PI/24;const tick=box(k%4===0?.16:.07,.03,.18,mat('#d7ae73',.58),4.22*Math.cos(a),.42,4.22*Math.sin(a));tick.rotation.y=-a;}
 const levels=[7,10,14,12,18,23,21,28,32],columns=[];
 for(let i=0;i<levels.length;i++){const a=-1.30+i*.33;for(let lane=0;lane<2;lane++){const count=lane?Math.round(levels[i]*.63):levels[i],rad=lane?2.15:3.42,x=rad*Math.sin(a),z=rad*Math.cos(a);for(let k=0;k<count;k++){const col=k%5===4?'#dbb77a':lane?'#6cb6b9':'#c2d3db';const o=box(lane?.42:.49,.081,.52,mat(col,k%5===4?.7:.38,.24),x,.44+k*.085,z);o.rotation.y=a+.07*Math.sin(k*2+i);columns.push({o,y:o.position.y,i,k});}}}
 const core=cyl(.68,.88,.28,mat('#b38a52',.8,.27),0,.53,0);const orb=mesh(new T.IcosahedronGeometry(.55,2),mat('#a8d7d4',.62,.19),0,1.27,0);
 const halo=mesh(new T.TorusGeometry(1.08,.028,12,96),mat('#ecce96',.67),0,1.02,0);halo.rotation.x=Math.PI/2;
 window.render=t=>{for(const {o,y,i,k} of columns){const q=L.eo(L.clamp((t-.10*i-.022*k)/2.7));o.position.y=y+1.6*(1-q)**2;}orb.rotation.y=t*.4;core.rotation.y=t*.21;aim(6.1-t*.18,6.2,8.7+t*.16,0,.9,.2);r.render(scene,camera);};
}
function desktop(stage){
 const A=window.__mywayThreeSetup(stage,{bg:'#172c3d',fov:38}),{T,scene,r,camera,mat,mesh,box,aim}=A,K=window.__reviewed['styles/desktop-flythrough/demo/src/cards.js'];
 const white=mat('#94acb5',.16,.58);box(80,.3,80,mat('#233d4b'),0,-1.0,0);
 const dot=new T.CanvasTexture(K.dotTile());dot.wrapS=dot.wrapT=T.RepeatWrapping;dot.repeat.set(8,8);dot.colorSpace=T.SRGBColorSpace;
 const floor=mesh(new T.PlaneGeometry(26,26),new T.MeshStandardMaterial({map:dot,color:'#a3b1b6',roughness:.85}),0,-.81,0);floor.rotation.x=-Math.PI/2;
 const labels=['FIELD DATA','WATER SYSTEM','AIRFLOW','SIGNAL TRACE','MODEL VIEW','COMPARISON'],cards=[];
 for(let i=0;i<6;i++){
 const [c,g]=K.canvas(640,420,1);K.cardBase(g,640,420,labels[i],'',{bg:'#182b37',ink:'#e1eae9',sub:'#9eb8c0',rule:'#53717f',tagCol:'#a7ddd3'});
 g.fillStyle='#14252e';g.fillRect(28,88,584,300);g.strokeStyle='#35525e';g.lineWidth=1;
 for(let j=0;j<7;j++){g.beginPath();g.moveTo(48,105+j*45);g.lineTo(591,105+j*45);g.stroke();}
 if(i===1||i===4){g.save();g.translate(320,231);for(let j=0;j<7;j++){let a=j*Math.PI*2/7;g.beginPath();g.ellipse(0,0,110,37,a,0,Math.PI*2);g.strokeStyle='#7ec5c6';g.lineWidth=2;g.stroke();}g.fillStyle='#f1c981';g.beginPath();g.arc(0,0,30,0,6.28);g.fill();g.restore();}
 else if(i%2){for(let j=0;j<2;j++){g.beginPath();for(let k=0;k<90;k++){const x=48+k*6,y=220+j*65+43*Math.sin(k*.17+j+i)+13*Math.cos(k*.61);k?g.lineTo(x,y):g.moveTo(x,y);}g.strokeStyle=j?'#e3b67e':'#86c8cc';g.lineWidth=3;g.stroke();}}
 else for(let j=0;j<8;j++){g.fillStyle=['#7ec1d0','#dcb078','#9cc3a3'][j%3];g.fillRect(64+j*66,360-(j+1)*30,43,(j+1)*30);}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const card=mesh(new T.PlaneGeometry(3.9,2.56),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),0,0,0);card.position.set((i%3-1)*4.25,Math.floor(i/3)*2.70+.7,-(Math.floor(i/3))*1.2);card.rotation.y=(i%3-1)*-.14;cards.push({card,y:card.position.y});
 box(4.08,.10,.13,white,card.position.x,card.position.y-1.3,card.position.z);
 }
 window.render=t=>{cards.forEach(({card,y},i)=>card.position.y=y+.08*Math.sin(t*.75+i));aim(-3.5+t*.62,3.6,10.8-t*.17,-.9+t*.13,2.0,-.6);r.render(scene,camera);};
}
function glass(stage){
 const A=window.__mywayThreeSetup(stage,{bg:'#081423',fov:35}),{T,scene,r,camera,mat,mesh,box,cyl,aim,studioEnv}=A,G=window.__reviewed['styles/glass-product/demo/product.js'];studioEnv();
 scene.fog=new T.FogExp2('#101c2b',.012);box(100,.4,100,mat('#142635',.75,.17),0,-4.1,0);
 cyl(5,5.2,.55,mat('#38566c',.8,.18),0,-3.6,0);cyl(4.65,4.65,.08,mat('#8fa5b5',.85,.22),0,-3.28,0);
 const device=new T.Group();scene.add(device);device.rotation.z=-.48;device.position.y=1.0;
 const parts=[],add=(geo,m,y,offset)=>{const o=mesh(geo,m,0,y,0,device);parts.push({o,y,offset});return o;};
 const glass=G.glass({thickness:1.2,side:T.DoubleSide,roughness:.12});
 add(new T.SphereGeometry(2.15,64,32,0,Math.PI*2,0,Math.PI*.44),glass,1.15,2.8);
 add(new T.CylinderGeometry(1.9,1.9,.18,64),mat('#cbd9df',.73,.18),.65,1.35);
 const ringMat=G.guideMat(true),ring=add(new T.TorusGeometry(1.7,.12,24,100),ringMat,.37,.85);ring.rotation.x=Math.PI/2;
 add(new T.CylinderGeometry(1.5,1.5,.46,64),mat('#182e40',.47,.25),-.05,0.1);
 const lens=add(new T.SphereGeometry(1.12,64,32),G.glass({thickness:1,roughness:.12}),-.28,-.8);lens.scale.y=.35;
 add(new T.CylinderGeometry(1.9,2.04,.35,64),mat('#9eadb8',.78,.21),-.70,-1.45);
 const base=add(new T.CylinderGeometry(1.68,1.78,.68,64),mat('#263c4a',.67,.23),-1.05,-2.1);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;const b=mesh(new T.BoxGeometry(.19,.36,.14),mat('#c5b47c',.7,.19),1.62*Math.cos(a),.02,1.62*Math.sin(a),base);b.rotation.y=-a;}
 const rim=mesh(new T.TorusGeometry(4.7,.022,8,100),new T.MeshBasicMaterial({color:'#71b9dc'}),0,-3.23,0);rim.rotation.x=Math.PI/2;
 window.render=t=>{const e=.42+.38*Math.sin(Math.min(1,t/5)*Math.PI*.66);parts.forEach(({o,y,offset})=>o.position.y=y+e*offset);G.setPulses(ringMat,[{p:(t*.24)%1,w:.18,a:1.8,h:.25}]);device.rotation.y=t*.26;aim(8.5-t*.28,5.2,13.8+t*.12,0,.75,0);r.render(scene,camera);};
}
function board(stage){
 const B=window.__reviewed['styles/briefing-board/demo/kit/board.js'];
 const card=(x,y,w,h,rot,lines,paper='#ede4cf')=>({type:'card',xy:[x,y],w,h,rot,paper,lines,magnets:[[-w*.38,-h*.39,'graphite']],magnetR:24});
 const L=(text,x,y,size,color='graphite',font='sans')=>({text,x,y,size,color,font});
 const rule=(x,y,w,color='red')=>({rule:true,x,y,w,h:5,color});
 const cards=[
 card(870,395,740,310,-3,[L('FIELD DOSSIER',45,-65,56,'blue'),rule(45,-34,610),L('COASTAL CURRENT',45,34,38),L('OBSERVATION / HYPOTHESIS',45,91,25,'blue')]),
 card(1810,380,620,324,5,[L('01 / OBSERVATION',36,-79,44,'blue'),rule(36,-53,535,'blue'),L('Water level rises',36,15,39),L('Wind shifts offshore',36,73,34)]),
 card(580,1020,590,450,-7,[L('02 / TIMELINE',35,-143,40,'blue'),rule(35,-115,510,'blue'),L('06:00  Survey',35,-43,31,'graphite','mono'),L('09:30  Wind shift',35,25,31,'graphite','mono'),L('12:00  Peak flow',35,93,31,'graphite','mono'),L('Pattern repeats',35,162,32,'red','marker')]),
 card(1370,940,650,495,1,[L('CURRENT MAP',32,-173,45,'blue'),rule(32,-145,580,'blue'),L('North inlet',45,-51,34),L('West basin',45,59,34),L('Open water',45,169,34)]),
 card(2200,1030,650,455,7,[L('03 / NEXT TEST',40,-145,42,'red'),rule(40,-115,560),L('Compare direction',40,-30,38),L('Measure depth',40,44,38),L('Repeat at low tide',40,118,37)])
 ];
 const ink=(pts,color,t,d=1)=>({type:'ink',kind:'line',points:pts,color,lw:10,t,d,arrow:true});
 B.setScene({board:{w:3000,h:1740,texScale:.40,ghosts:38,tray:false},hand:0,cam:{x:1510,y:800,z:.63,roll:-1.2,moves:[{t:0,d:7,dx:48,dy:22,dl:.10}]},elements:[...cards,ink([[1210,460],[1450,610],[1650,530]],'red',.1,2),ink([[845,690],[730,770]],'blue',1,1),ink([[1680,850],[1870,930]],'red',1.7,2),{type:'ink',kind:'ring',c:[2200,1080],r:[302,91],color:'red',lw:10,t:2.1,d:1.5},{type:'magnet',xy:[1240,640],r:39,color:'red'}]});
 window.render=t=>{B.renderScene(stage,t);const g=stage.getContext('2d'),v=g.createRadialGradient(850,430,200,960,540,1250);v.addColorStop(0,'rgba(217,173,108,.08)');v.addColorStop(1,'rgba(27,22,26,.46)');g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle=v;g.fillRect(0,0,1920,1080);g.restore();};
}
function hologram(stage){
 const g=stage.getContext('2d'),D=window.__reviewed['styles/hologram-hud/demo/engine/hud.js'],T=D.theme(188,38),S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,text,arc,glow,gradient,rand}=S;
 window.render=t=>{D.background(g,960,540,T,{px:t*22});const cx=492,cy=258,R=153;
 rect(0,0,960,540,glow(cx,cy,340,'#20788830'));
 g.save();g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.clip();oval(cx,cy,R,R,glow(cx-54,cy-64,R*1.7,'#4ea6b6','#071e2d'));
 for(let la=-75;la<=75;la+=15){const q=la*Math.PI/180;oval(cx,cy-R*Math.sin(q),R*Math.cos(q),R*Math.cos(q)*.22,'#00152200','#9be7eb54',.7);}
 for(let i=0;i<13;i++){const a=i*Math.PI/13+t*.21;oval(cx,cy,R*Math.abs(Math.cos(a)),R,'#00152200','#92d9e94b',.8);}
 for(let i=0;i<240;i++){const a=rand(i*5)*Math.PI*2+t*.08,d=R*Math.sqrt(rand(i*5+1));if(Math.sin(a*7+Math.cos(d*.06)*2)>.22)oval(cx+Math.cos(a)*d,cy+Math.sin(a)*d,1.3+rand(i+3),1.1,'#96e9dd73');}g.restore();
 for(let i=0;i<5;i++){const a=.3+i*.53+t*.09;g.save();g.translate(cx,cy);g.rotate(a);oval(0,0,190+i*7,48+i*6,'#00000000','#5bdae294',1);oval((190+i*7)*Math.cos(t*.8+i),(48+i*6)*Math.sin(t*.8+i),3,3,'#effcff');g.restore();}
 D.targetBox(g,T,[300,70,684,445],1);D.leader(g,T,[625,160],[721,109],[905,109],1);
 text('ORBITAL SYSTEM',48,47,19,'#bff4ef',800);text('SYNTHETIC TELEMETRY',48,69,11,'#77a8b0',700);
 for(let j=0;j<3;j++){const y=127+j*103;D.plate(g,T,38,y,204,83,1);text(['TRACK','VECTOR','PHASE'][j],54,y+21,12,'#91cdd0',700);text(['08.46','+32.8','0.74'][j],54,y+58,30,'#c0f7ef',700);for(let k=0;k<12;k++)rect(148+k*6,y+60,4,8+18*rand(j*17+k),'#4da5ad');}
 text('SENSOR ARC',738,96,12,'#9cdee3',700);for(let i=0;i<4;i++)line([[735,167+i*36],[911,167+i*36]],'#245566');line(Array.from({length:55},(_,i)=>[735+i*3.2,230+24*Math.sin(i*.21+t)+8*Math.cos(i*.7)]),'#86dcdf',1.5);
 arc(827,338,45,-1.57,4.2,'#326d78',7);arc(827,338,45,-1.57,1.7+t*.08,'#67d8d4',7);text('SCAN',827,344,13,'#a2e6e4',700,'center');
 text('ORBITAL PATH / ILLUSTRATIVE DATA',480,503,12,'#83c4ca',700,'center');D.vignette(g,960,540,.36);
 };
}
function toon(stage){
 const T=window.__reviewed['styles/scifi-toon/demo/toon.js'],g=stage.getContext('2d'),S=window.__mywayShowcaseTools(g),{rect,line,poly,oval,gradient,glow,rand,grain}=S;
 T.init(stage);window.render=t=>{T.reset();T.frame(t);T.screenRect('#272544');g.save();g.scale(2,2);
 rect(0,0,960,540,gradient(0,0,0,540,[[0,'#282541'],[.56,'#635079'],[1,'#e5ad84']]));
 for(let i=0;i<100;i++)oval(rand(i*4)*960,rand(i*4+1)*260,.7+rand(i)*1.8,.7+rand(i)*1.8,'#f7e5bcaa');
 oval(748,145,78,78,glow(725,120,120,'#f7c6a0','#ab6d88'),'#e3a89e',2);
 g.save();g.translate(748,145);g.rotate(-.28);oval(0,0,135,19,'#00000000','#e9bbad99',7);g.restore();
 for(let i=0;i<3;i++){const b=325+i*65;const P=[[0,b]];for(let j=0;j<=12;j++)P.push([j*90-40,b-20-80*rand(i*50+j)-(i===0?45:0)]);P.push([960,540],[0,540]);poly(P,['#685978','#493e61','#34324b'][i],'#2e2c40',2);}
 for(let i=0;i<13;i++){const x=i*79-25,y=479+rand(i+7)*44;poly([[x-18,y],[x-14,y-42-rand(i)*45],[x+4,y-65-rand(i+4)*52],[x+18,y-27],[x+25,y]],'#536070','#292b42',2);}
 oval(490,456,140,17,'#181a2b70');grain(1600,.10,8);g.restore();
 // Engine's cel outlines and boil-aware paths draw the original scout craft.
 T.translate(750+t*64,570-70*Math.sin(t*.48));T.rotate(-.10+.08*Math.sin(t));
 T.shape(T.ell(0,50,276,70),{fill:'#1b2034',lw:9});
 T.shape(T.ell(0,5,280,94),{fill:'#63b7b1',lw:10});
 T.shape(T.ell(0,-62,115,104),{fill:'#ebcc88',lw:9});
 T.shape(T.ell(-26,-91,42,47),{fill:'#f9e8af',lw:6});
 T.shape(T.ell(0,27,206,30),{fill:'#426e83',lw:7});
 for(let i=0;i<5;i++)T.shape(T.ell(-156+i*78,62,22,13),{fill:i%2?'#ffd58f':'#dbedb0',lw:5});
 T.shape(T.ell(0,101,67,19),{fill:'#efb775',lw:6});
 };
}
function game(stage){
 const {el,tf,K,SO,stripes,dots,starPath,burst}=window.GameShow;
 const bg=el('g',{},stage);el('rect',{width:1920,height:1080,fill:'#241c48'},bg);stripes(bg,'#382859',145);dots(bg,'#77558f',130,5);
 // Colored spotlights and proscenium.
 const beams=el('g',{},stage);for(let i=0;i<4;i++)el('path',{d:'M '+(220+i*495)+' 0 L '+(30+i*505)+' 817 L '+(540+i*467)+' 817 Z',fill:['#7546a8','#348e9b','#955a72','#6c6aac'][i],opacity:.26},beams);
 el('path',{d:'M 0 865 Q 960 699 1920 865 L 1920 1080 L 0 1080 Z',fill:'#171c3d'},stage);
 el('ellipse',{cx:960,cy:868,rx:780,ry:120,fill:'#543d76',stroke:'#b68ac1','stroke-width':5},stage);
 el('rect',{x:420,y:56,width:1080,height:198,rx:38,fill:'#34265f',stroke:'#f6c968','stroke-width':11},stage);
 el('text',{x:960,y:185,'text-anchor':'middle','font-family':'Arial, sans-serif','font-size':102,'font-weight':900,fill:'#fae2a0'},stage).textContent='QUICK THINK';
 const colors=['#eac05e','#70c1b6','#8ba9ea'],pods=[];
 for(let i=0;i<3;i++){const x=300+i*660,p=el('g',{},stage);pods.push(p);
 el('path',{d:'M '+(x-230)+' 530 L '+(x+230)+' 530 L '+(x+185)+' 847 L '+(x-185)+' 847 Z',fill:'#322a56',stroke:'#15142c','stroke-width':10},p);
 el('rect',{x:x-239,y:339,width:478,height:265,rx:42,fill:colors[i],...SO},p);
 el('rect',{x:x-199,y:379,width:398,height:176,rx:26,fill:'#fff2ca',...SO},p);
 el('path',{d:starPath(6,70,29),fill:colors[i],transform:'translate('+x+' 466)',...SO},p);
 el('ellipse',{cx:x,cy:655,rx:90,ry:30,fill:'#3d2c5e',...SO},p);el('ellipse',{cx:x,cy:641,rx:64,ry:24,fill:colors[i],...SO},p);
 el('text',{x,y:769,'text-anchor':'middle','font-family':'Arial, sans-serif','font-size':65,'font-weight':900,fill:'#fbe9c5'},p).textContent=['A','B','C'][i];
 }
 const sparks=[burst(stage,300,465,1.1),burst(stage,960,465,3.55),burst(stage,1620,465,5.3)];
 window.render=t=>{pods.forEach((p,i)=>tf(p,0,18*Math.sin(t*1.25+i),1,0));tf(beams,12*Math.sin(t*.6),0,1,0);sparks.forEach(f=>f(t));};
}
export const artworkTools=tools;
export const threeTools=threeSetup;
export const compositions=Object.freeze({'brick-toy':brickTown,'briefing-board':board,'caption-news':caption,'city-symphony':city,'countdown':countdown,'data-physical':physical,'desktop-flythrough':desktop,'game-show':game,'glass-product':glass,'hologram-hud':hologram,'kino-montage':kino,'microscope':micro,'news-package':newsroom,'newsreel':harbor,'scifi-toon':toon,'telestrator':sports,'visual-investigation':investigate});
