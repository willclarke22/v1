#include "cast.h"
#include "palette.h"
F kx15,ky15,ka15,lineX,lineY;
void figure(F x,F y,F s,int side,bool girl,F reach,F walk){
save();tr(x,y,s);cairo_scale(ctx,side,1);
F phase=girl?(x-307)*.071:(755-x)*.071;
F swing=walk*sin(phase);
F look=girl?(t<10?sm(t/3):sm((t-29.4)/2)):(t<25?1-sm((t-20)/3.4):sm((t-29.4)/3.2));
F worry=sm((t-6.4)/2)*(1-sm((t-20)/3));
C bright=girl?hexC(0xffc334):hexC(0x289990),dark=girl?hexC(0xb95224):hexC(0x12395b),edge=girl?hexC(0xffeb85):hexC(0x81ded1);
color(ink,.47);ellipse(-6,0,26,3);
steps(phase,walk,-41,girl?hexC(0x52203c):navy);
F bob=-2.8*swing*swing+.55*sin(3*t),tilt=.049*walk+.036*sin(2*t)*walk;
F pull=accent(1.81,.43)+.66*accent(4.25,.48)+1.05*accent(7.9,.58);
F take=accent(23.43,.23),offer=accent(29.24,.52),push=accent(29.79,.28);
if(girl){
tilt+=.038*accent(.88,.35)-.065*pull+.055*rebound(8.59,7)+.065*offer-.061*accent(30.41,.45);
bob+=1.95*pull+1.8*offer-1.91*push;
}else{
tilt-=.043*accent(20.85,.44);tilt+=.068*accent(22.89,.43)-.065*take+.036*rebound(23.45,7)+.068*offer-.041*accent(30.14,.4);
bob+=2.32*accent(20.97,.36)-2*accent(22.89,.43)+3.86*take+2.06*offer-1.69*push;}
tr(0,bob,1,tilt);
F guard=girl?(t<10?.39+.13*sin(2*t)+.23*accent(8.5,.56):sm((t-28)/1.3)*(1-sm((t-30)/2))):sm((t-21.8)/1.6)*(1-sm((t-28.6)/1.13));
F aa=.15+.39*swing+.16*guard,bb=.26+.34*swing+1.59*guard;
aa+=girl?.19*pull+.21*offer-.13*accent(30.14,.4):.22*take+.087*offer;
bb+=girl?.42*pull+.26*offer-.17*rebound(8.64,7):.33*accent(22.99,.37)-.2*take+.14*rebound(23.47,9);
F fe=6+21*sin(aa),fh=-69+21*cos(aa),fx=fe+18*sin(bb),fy=fh+18*cos(bb);


F support=girl?easeAt(28.82,.57)*(1-easeAt(29.71,.59)):easeAt(22.53,.71)*(1-easeAt(28.75,.64));
F dx0=side*(kx15-28.6*sin(ka15)-x)/s,dy0=(ky15+28.6*cos(ka15)-y)/s-bob;
F px=dx0*cos(tilt)+dy0*sin(tilt)-9,py=dy0*cos(tilt)-dx0*sin(tilt)+1.6;
fx+=(px-fx)*support;fy+=(py-fy)*support;
F span=hypot(fx-6,fy+69),ang0=atan2(fx-6,fy+69);
F inner=acos(clamp(span/40.f,.01f,1.f));
fe+=(3+fx*.5-20*cos(ang0)*sin(inner)-fe)*support;
fh+=((fy-69)*.5+20*sin(ang0)*sin(inner)-fh)*support;
F palm=(pi-bb+.21+.085*sin(t*4))*(1-support)+1.49*support;
sleeve(6,-69,fe,fh,fx,fy,dark,10);pinch(fx,fy,palm,girl,-1-support);
color(dark);M(-5,-80);Q(15,-83,16,-69,14,-54);D(19,-35);Q(0,-26,-25,-33,-22,-37);D(-15,-69);fillp();
color(bright);M(-3,-79);Q(12,-79,15,-74,15,-53);D(19,-35);D(-13,-36);D(-8,-54);fillp();
if(girl){
F flap=6*sin(6*t)+8*walk;
color(dark);M(-15,-55);Q(-19,-42,-27+flap,-34,-35+flap,-32);Q(-17,-23,8,-25,23,-30);D(13,-55);fillp();
color(bright);M(-13,-56);Q(-16,-43,-23+flap,-33,-31+flap,-32);Q(-7,-27,6,-27,21,-31);D(13,-56);fillp();
for(int i=0;i<7;i++){
F m=i/6.f;color(i%2?edge:ochre,.63);bez(-11+22*m,-53,-14+24*m,-42,-8+24*m,-41,-27+flap+(46-flap)*m,-32,1.5+i%3);}
color(edge);bez(-30+flap,-32,-13,-27,6,-29,21,-32,1.7);
color(dark);box(-14,-55,28,3);
}else{
color(cream);M(1,-75);D(11,-74);D(13,-35);D(5,-34);fillp();
color(navy);for(int j=0;j<6;j++)seg(4,-68+j*6,11,-68+j*6,1.6);
color(edge);seg(1,-70,3,-35,2.5);seg(12,-73,14,-37,1.7);
color(dark);bez(-18,-47,-26,-50,-26,-74,-18,-74,8);color(ochre);box(-28,-73,11,26);color(lemon);seg(-28,-66,-17,-66,2.1);}
if(girl){
for(int i=0;i<12;i++){F d=sin(t*5+i*.34);
color(i%4==0?rim:(i%2?hexC(0x92272a):hexC(0xc74016)));
bez(-9,-94,-28,-86+i*.78,-30,-92+d*4,-42-i*.88,-79+7*d,3.5);}
color(vermilion);seg(-20,-89,-17,-81,4);}
save();tr(-1,-94,1,-.36*look+.028*sin(t*3)+.075*offer+.067*take-.049*push+.14*worry);
portrait(girl,worry);back();
color(girl?scarlet:cream);bez(-16,-77,-10,-72,6,-70,13,-76,5);
if(girl)for(int i=0;i<2;i++)bez(-9,-77,-27,-78+4*i,-31,-64+sin(t*6)*6,-49,-71+7*sin(t*6+i),3.5);
else{color(dark);bez(-14,-76,3,-66,2,-47,3,-36,2.5);}
F catchup=girl?reach:sm((t-21.14)/1.88)*(1-sm((t-29.84)/1.36));
F relaunch=sm((t-29.32)/1.64);
F twitch=girl?1.15*sin(2.8*t)+.58*sin(4.4*t)+4.9*pull-3.55*accent(1.23,.32)+6.5*rebound(8.62,8):0;
F holdX=girl?x+35-4.5*pull+twitch*.29:kx15+18*cos(ka15)+4*sin(ka15);
F holdY=girl?y-81+twitch:ky15+18*sin(ka15)-4*cos(ka15);
if(girl&&t>25){holdX=x+30+5*relaunch+2*offer-3*accent(30.52,.41);holdY=y-76-11*relaunch+twitch-2.8*push+2.6*rebound(29.94,7);}
if(!girl&&t<23.24){F f=sm((t-22.74)/.50);holdX=(1-f)*(x-35)+f*holdX;holdY=(1-f)*(y-91)+f*holdY;}
if(!girl&&t>29.59){F f=sm((t-29.59)/.44);holdX=(1-f)*holdX+f*(x-37);holdY=(1-f)*holdY+f*(y-92);}
F tx=side*(holdX-x)/s,ty=(holdY-y)/s-bob;
F hx=tx*cos(tilt)+ty*sin(tilt),hy=-tx*sin(tilt)+ty*cos(tilt);
F goalAngle=atan2(hx+7,hy+67),goalDist=hypot(hx+7,hy+67);
F rest=.12-.33*swing+.05*sin(2*t);
rest-=girl?.16*accent(27.84,.22):.23*accent(21.1,.27)+.097*rebound(31.1,7);
F angle=rest+(goalAngle-rest)*catchup;
F armRest=40.2-3*walk-(girl?4*accent(27.95,.29):5*accent(21.34,.38)+2*accent(30.52,.45));
F dist=armRest+(min(42.65f,goalDist-6.3f)-armRest)*catchup;
F wx=-7+sin(angle)*dist,wy=-67+cos(angle)*dist;
F bend=acos(clamp(dist/43.f,.01f,.999f));
F ex=-7+21.5*sin(angle-bend),ey=-67+21.5*cos(angle-bend);
F wrist=pi-angle-bend*(.84-.53*catchup);
if(girl){
F wristTurn=.11*sm((t-28.45)/.72)*(1-sm((t-29.55)/.77));wrist-=.39*bend*catchup+wristTurn+.084*pull-.101*accent(1.1,.29)+.203*rebound(8.67,8)+.166*rebound(29.96,9); F rx=wx+9*sin(wrist)-7*cos(wrist),ry=wy-9*cos(wrist)-7*sin(wrist);
lineX=x+rx*cos(tilt)-ry*sin(tilt);lineY=y+bob+rx*sin(tilt)+ry*cos(tilt);}

if(!girl){
kiteWristX=x-s*(wx*cos(tilt)-wy*sin(tilt));
kiteWristY=y+s*(bob+wx*sin(tilt)+wy*cos(tilt));
closeGrip=sm((t-23.02)/.29)*(1-sm((t-29.48)/.34));
F dx=kiteWristX-(kx15+19*cos(ka15)+4.5*sin(ka15));
F dy=kiteWristY-(ky15+19*sin(ka15)-4.5*cos(ka15));
F align=sm((t-22.9)/.39)*(1-sm((t-29.57)/.31));
kiteHandAngle=tilt-wrist-.18*accent(22.41,.37)+.154*rebound(29.79,9);
kiteHandAngle+=align*clamp(remainderf(-atan2(dx,dy)-kiteHandAngle,2*pi),-.59f,.59f);
wrist=tilt-kiteHandAngle;
}
sleeve(-7,-67,ex,ey,wx,wy,bright,11.2);if(girl)pinch(wx,wy,wrist,true,1);
color(edge);bez(-11,-71,-1,-75,ex-7,ey-5,ex,ey-4,1.7);
color(dark,.6);seg(ex-4,ey+4,ex+3,ey+4,1.68);
for(int i=0;i<11;i++){F u=i*.089; color(i%3?edge:dark,.47);seg(-10+u*(ex+7),-70+u*(ey+67),-6+u*(ex+8),-68+u*(ey+67),1.3);seg(ex+u*(wx-ex)-3,ey+u*(wy-ey)-3,ex+u*(wx-ex)+1,ey+u*(wy-ey)-1,1.2);}

back();}
void pigment(){
cairo_surface_flush(surface);
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
int k=j*W+i;
if(!rgba[k])continue;
F u=(i-px)/Z,v=(j-py)/Z;
F n=noise(u*.63+v*.32,v*.22-u*.12),m=noise(u*.44,v*.39);
int a=clamp(i+int(Z*(n-.5f)*.94),0,W-1),b=clamp(j+int(Z*(m-.5f)*1.32),0,H-1);
unsigned c=rgba[b*W+a];if(!c)c=rgba[k];
F alpha=(c>>24)/255.f;
C pigment=C{float(c>>16&255),float(c>>8&255),float(c&255)}*(1/255.f);
Paint &p=view.data[k];
p.c=p.c*(1-alpha)+pigment*(.73+.33*n+.22*m)+cream*(.048*alpha*ga(13*(n-.66)));
p.z=p.z*(1-alpha)+(.14+.44*n+.29*m+.089*ga(16*(n-.74)))*alpha;}
cairo_destroy(ctx);cairo_surface_destroy(surface);}
