#include "cast.h"
#include "dock.h"
F youngBeat(F d){
return .78*accent(6.09+d,.205)-1.05*accent(6.53+d,.22)+.81*accent(6.96+d,.203)-.76*accent(7.31+d,.183)+.47*accent(7.66+d,.17)-.94*accent(8.09+d,.23)+.44*accent(8.55+d,.24);}
F dadBeat(F d){
return .66*accent(25.64+d,.23)-.81*accent(26.21+d,.29)+.85*accent(26.8+d,.31)-.56*accent(27.26+d,.25)+.32*accent(27.83+d,.21);}
F embrace(){return accent(31.85,.25)+.38*accent(32.57,.39);}
F bendDad(){return .058*accent(29.93,.36)-.047*embrace()+.016*easeAt(32.37,.66);}
void child(F x,F y,F scale,F run,F hug,F wave){
save();tr(x,y,scale);
F phase=(x-108)*.054,step=run*sin(phase);
steps(phase,run,-39,suit);
F prep=accent(4.77,.21),rise=accent(5.91,.36),rush=accent(31.6,.28);
tr(0,-3.6*run*sq(sin(phase))+.56*sin(t*3)+2*prep-1.8*rise+2.6*embrace(),1,.092*run+.088*hug-.044*prep+.048*rise+.033*easeAt(5.3,.7)*(1-easeAt(9,.5))-.028*youngBeat(-.14)+.056*rush-.039*embrace());
C coat=hexC(0x394160),dark=hexC(0x202038);
color(dark);M(-15,-72);Q(-20,-64,-14,-49,-25,-29);Q(-5,-21,9,-24,21,-30);D(14,-71);Q(9,-83,-11,-80,-15,-72);fillp();
color(coat);M(-5,-76);Q(15,-80,13,-63,20,-31);Q(14,-27,-2,-26,-14,-30);D(-10,-60);fillp();
color(rim);bez(11,-73,17,-66,14,-49,21,-30,1.5);
color(shadow);seg(8,-70,11,-29,.89);
for(int i=0;i<4;i++){color(rim);circ(6+i,-62+i*9,1.5);}
save();tr(0,-94,1);vintage(false,hug,-.1-.14*wave+.026*sin(t*2)+.25*hug-.07*accent(4.55,.25)+.055*embrace());back();
F open=sm((t-30.43)/1.03);
F upper=.02-.51*step,lower=.49+run*(.91-.52*sin(phase-.32));
F twist=.1;
if(t<9){
upper+=2.03*easeAt(4.82,1.05)-.23*prep+.109*youngBeat(-.1)-.085*accent(7.53,.33)+.116*rebound(5.76,9)+.095*easeAt(8.3,.56);
lower+=1.98*easeAt(5.01,.95)-.12*accent(4.96,.21)+.365*youngBeat(0)-.055*easeAt(5.28,.6)+.10*rebound(5.92,11)+.14*easeAt(8.25,.6);
twist=.34*easeAt(5.26,.76)+.287*youngBeat(.096)+.09*rebound(6,10)-.18*accent(5.41,.23);}
else{
upper+=(1.28-upper)*open+.31*hug+.09*embrace();
lower+=(1.72-lower)*open-.16*hug+.115*rebound(31.78,9);}
F lift= easeAt(5,.9)*(1-easeAt(9,.5)); F ax=-7+22*sin(upper)+4.6*lift,ay=-67+22*cos(upper)-lift*(3+1.3*youngBeat(-.14));
F wx=ax+19*sin(lower),wy=ay+19*cos(lower);
glove(wx,wy,pi-lower-twist);
sleeve(-7+2.9*lift,-67-2*lift,ax,ay,wx,wy,indigo,11.1);
color(maroon);seg(-13,-78,10,-77,11);color(scarlet);bez(-16,-80,-5,-76,6,-74,13,-80,6);
color(vermilion);bez(-13,-82,-9,-80,4,-78,11,-81,1);
for(int k=0;k<2;k++){color(k?scarlet:maroon);for(int j=0;j<68;j++){
F u=j/67.f,x=-14-u*(k?60:46),y=-79+(8+k*3)*u+sin(7*u-6*t+k)*7*u+6*(1-k);
seg(x,y,x-1.45,y+.18,8-u*3);}}
back();}
void sailor(F x,F y,F size,F wave,F hug){
save();tr(x,y,size);cairo_scale(ctx,-1,1);
F knee=sm((t-30.25)/1.27),hip=-87+39*knee;
F walk=t>28.5?sin(pi*sm((t-28.5)/2.65)):0;
for(int i:{1,-1}){
F fx=14*i+21*i*sin(t*9)*walk+knee*(i==1?28:-13);
F kx=.54*fx+5+knee*(i==1?17:33);
F ky=-47+(i==1?1:37)*knee,fy=-6-10*walk*max(0.f,i*cosf(t*9));
color(i==1?shadow:suit);seg(i*7,hip,kx,ky,19);seg(kx,ky,fx,fy,16);
color(indigo);seg(kx-5,ky,fx-5,fy,2);
shoes(fx,fy+6,0,1.28,hexC(0x54404a));}
F prep=accent(24.33,.18),salute=accent(25.38,.38);
tr(0,hip+sin(t*3)*.9+1.9*prep-1.2*salute,1,.26*knee+.14*hug+bendDad()-.036*prep+.046*salute+.012*dadBeat(-.14));
F reach=sm((t-29.1)/1.8);
F up,lo,wrist;
if(t<28.5){
up=.03-.15*prep+1.97*easeAt(24.32,1)+.072*dadBeat(-.09)+.13*rebound(25.3,9)-.19*easeAt(27.75,.76);
lo=.46-.13*accent(24.46,.21)+2.22*easeAt(24.48,.97)+.236*dadBeat(0)+.087*rebound(25.43,9);
wrist=pi-lo-.24*easeAt(24.98,.62)-.205*dadBeat(.135)+.23*accent(24.98,.27)-.106*rebound(25.56,10);
wave=easeAt(24.67,.74)*(.84+.13*dadBeat(.21));
}else{
up=.72+reach*.73-.37*hug;
lo=1.36+.44*reach-.76*hug;
wrist=pi-lo;}
F ex=9+33*sin(up),ey=-53+33*cos(up);
F depth=1-.77*sm((t-30.86)/.71); F wx=ex+31*depth*sin(lo),wy=ey+31*depth*cos(lo);
mariner(wx,wy,wrist,wave);
sleeve(9,-53,ex,ey,wx,wy,suit,15,true);
color(shadow);M(-24,5);D(-25,-49);Q(-25,-65,-13,-69,2,-67);Q(24,-66,25,-54,20,-37);D(22,4);fillp();
color(indigo);M(-5,-65);Q(32,-67,19,-43,21,0);D(-3,1);D(0,-16);D(-10,-42);fillp();
color(suit);M(-12,-53);D(-4,-35);D(0,-4);D(-16,-1);fillp();
color(bone);M(-16,-62);D(5,-35);D(20,-60);fillp();color(suit);M(-10,-60);D(5,-42);D(15,-62);fillp();
color(shadow);seg(5,-41,8,-24,4);seg(5,-41,2,-27,3);seg(-19,-2,20,-2,4);color(rim);box(3,-4,7,4);
save();tr(1,-81,1.08,.06+.43*hug-.17*wave);vintage(true,hug,.07*sin(t*2.9));back();
color(bone);bez(-15,-65,-4,-62,4,-56,6,-43,2.2);
if(t<28.5){
mariner(-5,2,2.74,0);
sleeve(-14,-53,-21,-24,-5,2,indigo,16,true);}
back();}
void pier(F y){
color(shadow);box(-8,y,977,130);color(rim);box(0,y,960,2);
for(int k=0;k<14;k++){color(shadow);box(k*84-10,y-33,16,33);seg(k*84-5,y-29,k*84+79,y-29,4);}}
void family(F now){
begin();F a=now;
if(a<4.2){
F op=sm(a/.72)*sm((4.2-a)*2.3);color(shadow,.79*op);box(0,0,960,540);color(paper,op);
txt(480,161,15,"T H E   H A R B O R   C H R O N I C L E",0,1);
seg(225,188,735,188,1);seg(225,191,735,191,.6);
txt(480,283,71,"Homeward",0,1,"DejaVu Serif");
seg(225,319,735,319,1);
txt(480,365,18,"After 312 days at sea",0,0,"DejaVu Serif");
}
if(a>=4.2&&a<9){
F u=(a-4.2)/4.8; pier(471);
child(316-20*u,470,2.02+.65*u,0,0,.29+.71*sm((a-4.8)/1.22));
color(shadow);box(745+94*u,19,9,462);seg(719+94*u,41,778+94*u,41,6);
}
if(a>=24&&a<28.5){
F u=(a-24)/4.5;
sailor(559-47*u,534,2.06+.38*u,.96*sm((t-24.18)/.76),0);
color(shadow);box(0,435,960,111);box(0,330,960,9);
for(int i=0;i<12;i++)box(i*93-100*u,336,6,103);
color(rim);box(0,329,960,2);box(0,435,960,4);}
if(a>=28.5){
F u=sm((a-28.5)/3.4),h=sm((a-31.24)/1.04),k=sm((a-32.2)/3.5);
save();tr(480,363,1+.99*k);tr(-480,-363);
pier(454);
sailor(739-215*u,453,1.095,.56*(1-sm(u*2.4)),h);
child(108+369*u,453,1.04,sin(u*pi),h,0);
F r=sm((a-29.1)/1.8),kneel=sm((a-30.25)/1.27);
F rot=.26*kneel+.14*h+bendDad();
F sx=739-215*u+1.095*(14*cos(rot)-53*sin(rot)),sy=453+1.095*(-87+39*kneel+sin(t*3)*.9-14*sin(rot)-53*cos(rot));
F wrap=sm((a-31.14)/1.1);
F up=.02+.99*r-1.01*wrap+.074*embrace(),lo=.62+1.12*r+.105*accent(32.51,.38)-.065*accent(31.93,.26);
F ex=sx-36*sin(up),ey=sy+36*cos(up),wx=ex-34*sin(lo),wy=ey+34*cos(lo);
mariner(wx,wy,lo-pi-.32*wrap+.14*rebound(32.09,8),.33*r*(1-.86*wrap));
sleeve(sx,sy,ex,ey,wx,wy,indigo,17,true);
back();
if(a>32.9){color(paper,sm(a-32.9));txt(480,88,34,"Home.",0,1,"DejaVu Serif");}}
if(a<9){color(shadow*.14);box(0,0,103,540);box(857,0,103,540);}
if(a>4.2){cairo_surface_flush(surface);for(int k=0;k<W*H;k++)if(rgba[k]){unsigned c=rgba[k];int r=c>>16&255,g=c>>8&255,b=c&255;F v=.31*r+.53*g+.16*b,am=r>g*2.1?.14:a<9?.93:.49;auto ch=[&](F u,F l){return min(255,max(0,int(u*(1-am)+v*am*l+(hash1(k+int(t*24)*117)-.5)*11)));};rgba[k]=(c&0xff000000)|(ch(r,1.15)<<16)|(ch(g,.99)<<8)|ch(b,.78);}}end();}
