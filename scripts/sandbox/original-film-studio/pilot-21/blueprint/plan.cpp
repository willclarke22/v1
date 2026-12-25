#include "film.h"
#include "noise.h"
#include "pen.h"
C chalk{.93,.979,.95},chalk2{.41,.82,.98},yellow{1,.786,.28},blue{.029,.19,.365},ice{.65,.915,1};
double ramp(double a,double d=1){return sm((t-a)/d);}
void cross(double x,double y,double r){seg(x-r,y,x+r,y,.7);seg(x,y-r,x,y+r,.7);}
void arrow(double x,double y,double a,double w=4){save();tr(x,y,1,a);M(0,0);D(-w*2,w*.49);D(-w*2,-w*.49);fillp();back();}
void span(double x,double y,double x2,double y2,string name){
double len=hypot(x2-x,y2-y);save();tr(x,y,1,atan2(y2-y,x2-x));color(ice,.9);
seg(0,-6,0,18,.7);seg(len,-6,len,18,.7);seg(0,0,len,0,.6);arrow(0,0,pi);arrow(len,0,0);txt(len/2,-7,10,name);back();}
void call(double x,double y,double a,double b,string text,double op,bool right=true){
int dir=right?1:-1;color(chalk,op);circ(x,y,2.2);M(x,y);D(a,b);D(a+dir*(text.size()*6.5+9),b);stroke(.77);txt(a+dir*4,b-5,10.4,text,right?-1:1);}
void screws(double r,int n,double rot=0){
for(int i=0;i<n;i++){save();tr(0,0,1,i*2*pi/n+rot);circ(r,0,3.6,.9);seg(r-2,1.4,r+2,-1.4,.9);back();}}
void ticks(double r,int n,double w,double reveal=1){
for(int i=0;i<n*reveal;i++){double a=i*2*pi/n;double b=r+(i%10==0?11:i%5==0?7:3.2);seg(r*cos(a),r*sin(a),b*cos(a),b*sin(a),w);}}
void iris(double s,double rot,double op){
save();tr(0,0,s,rot);
color(chalk,op);
for(int r:{150,146,137,112,108,101,95})circ(0,0,r,r==150?2:.79);
screws(123,12);ticks(150,180,.72);
for(int i=0;i<12;i++){save();tr(0,0,1,i*pi/6);
double r=44+31*sin(t*1.25);M(r,0);Q(r,-39,61,-65,91,-26);stroke(1);
color(ice,op*.58);M(r+3,0);Q(r+2,-34,62,-63,90,-24);stroke(.54);color(chalk,op);back();}
circ(0,0,44+31*sin(t*1.25),1);back();}
void optics(){
double lift=1-ramp(10.1,3.22),spin=.13*t;
save();tr(473,253,1+.06*sin(t*1.35),-.16+.14*sin(.52*t));
double u=.355+.13*cos(.94*t);
for(int n=0;n<=8;n++){
double x=(n-4)*(25+48*lift),r=105+(n==0?11:n==8?4:0)-n*4.;
double w=(n==0||n==4||n==7)?14:(n==2||n==6)?44:6;
save();tr(x,0);
color(blue,.87);ellipse(0,0,r*u,r);box(0,-r,w,2*r);ellipse(w,0,r*u,r);
color(chalk);ellipse(0,0,r*u,r,.73);seg(0,-r,w,-r,1.32);seg(0,r,w,r,1.32);
if(w>12)for(int q=-18;q<19;q++){double b=q*.077;
color(ice,.72);seg(cos(b)*r*u,r*sin(b),cos(b)*r*u+w,r*sin(b),.78);}
color(blue,.98);ellipse(w,0,r*u,r);color(chalk);ellipse(w,0,r*u,r,1.55);
for(int k:{3,9,16})ellipse(w,0,(r-k)*u,r-k,.8);
if(n==3||n==5){color(chalk2,.23);ellipse(w,0,r*u,r);color(chalk);for(int k=0;k<11;k++)seg(w-14+k*2,-23-k*3,w+3+k*2,22-k*3,.54);}
for(int k=0;k<12;k++){double a=k*pi/6+spin;ellipse(w+(r-12)*u*cos(a),(r-12)*sin(a),1.5,2.5,.75);}
if(n==8){save();tr(w,0);cairo_scale(ctx,u,1);iris(.397,spin,1);back();}
back();}
color(ice,.81);for(int k=-385;k<380;k+=15)seg(k,0,k+9,0,.68);back();
double o=ramp(6.3,.58)*(1-ramp(9.93,.62));
double ang=-.16+.14*sin(.52*t),scale=1+.06*sin(t*1.35);
auto label=[&](int n,double h,double a,double b,string text,bool right){
double x=(n-4)*(25+48*lift)+6;
call(473+scale*(x*cos(ang)-h*sin(ang)),253+scale*(x*sin(ang)+h*cos(ang)),a,b,text,o,right);};
label(0,-53,85,115,"01   OBJECTIVE",true);
label(3,-40,366,91,"04   CROWN GLASS",false);
label(5,42,629,393,"06   FLINT GLASS",true);
label(8,28,812,252,"09   IRIS",true);
if(t<10.1)span(186,433,767,433,"EXPLODED VIEW    /    09 PARTS");
else{color(yellow,ramp(11.8));txt(480,428,13,"ASSEMBLY   /   LOCKED");}}
void bench(){
double adj=ramp(20,3.9),f=506+196*adj;
save();tr(0,0);double top=243;
color(chalk2,.62);
for(int i=67;i<888;i+=13)seg(i,top,i+8,top,.8);
for(int y:{118,362}){seg(160,y,716,y,1.5);seg(160,y+6,716,y+6,.77);
for(int j=165;j<711;j+=6)seg(j,y,j-5,y+6,.52);}
color(chalk);
for(int x:{154,180,258,288,634,717}){box(x,104,9,27,1.4);box(x,356,9,25,1.4);}
auto glass=[&](double x,double h,double d){
M(x,top-h);Q(x-d,top-h*.47,x-d,top+h*.47,x,top+h);Q(x+d,top+h*.47,x+d,top-h*.47,x,top-h);
color(chalk2,.21);fillp();M(x,top-h);Q(x-d,top-h*.47,x-d,top+h*.47,x,top+h);Q(x+d,top+h*.47,x+d,top-h*.47,x,top-h);color(chalk);stroke(1.7);
for(int k=-5;k<=5;k++)seg(x-7,top+k*h*.119,x+7,top+k*h*.119-17,.68);
};
glass(182,112,29);glass(272,109,15);
color(chalk);box(695,149,14,188,1.78);
for(int y=151;y<335;y+=6)seg(696,y,708,y+5,.62);
double correct=255+adj*130;
if(t>18){
double h=106*ramp(18,1.4);
if(h>1){double v=correct+54;
color(chalk);M(v-15,top-h);D(v+15,top-h);Q(v,top-h*.63,v,top+h*.63,v+15,top+h);D(v-15,top+h);Q(v,top+h*.63,v,top-h*.63,v-15,top-h);stroke(1.53);color(yellow,.96);seg(correct+54,115,correct+54,144,1);
box(correct+19,99,70,15,1);for(int i=2;i<68;i+=5)seg(correct+19+i,101,correct+19+i,113,.87);}}
for(int k=-4;k<=4;k++){
double y=top+22*k,cx=correct+54;
auto height=[&](double v){if(v<=182)return top+22*k;
if(v<=cx)return top+22*k*(506-v)/324.;
return top+22*k*(506-cx)/324.*(f-v)/(f-cx);};
double end=height(702);
double d=ramp(13.8+.071*(k+4),1.18),x=69+(702-69)*d;
color(yellow,.83);M(69,y);D(min(x,182.),y);
if(x>cx)D(cx,height(cx));if(x>182)D(x,height(x));
stroke(1.18);
double ax=69+fmod(t*169+k*6+800,618.);
if(ax<x){color(white);circ(ax,height(ax),1.9);}
if(d>=1){color(yellow);circ(702,end,2.1);}}
color(yellow);circ(f,top,6+3*sin(7*t),1.6);
color(ice);circ(814,243,70,1.5);circ(814,243,65,.69);cross(814,243,56);
for(int k=0;k<30;k++){double r=43*(1-adj)+1;color(yellow,.05);circ(814,243,r*(.82+.21*sin(k+t*3)));}
color(yellow);circ(814,243,43*(1-adj)+2.6,1.3);
if(adj>.96){cross(814,243,17);circ(814,243,3);}
color(chalk);txt(814,335,10,"TEST IMAGE");
span(182,423,702,423,"IMAGE PLANE");
color(yellow);txt(481,453,12,t<18?"TEST 01    /    OUT OF FOCUS":t<24?"REVISION B    /    ADJUST CORRECTOR":"TEST 02    /    IN FOCUS");
back();}
void planet(){
double u=ramp(25.9,3),r=(95+10*ramp(30,5))*u,rot=-.39+.08*sin(t*.7);
if(r<.02)return;save();tr(480,255,1,rot);
for(int i=0;i<26;i++){color(i%6==0?yellow:chalk,i%3?.75:1);ellipse(0,0,r*(1.3+.032*i),r*(.25+.009*i),i%4?.62:1.35);}
color(blue);circ(0,0,r);color(chalk);circ(0,0,r,1.8);
for(int i=-21;i<=21;i++){double y=r*i/22.,w=sqrt(r*r-y*y);color(ice,.83);
M(-w,y);Q(-w*.39,y+w*.24,w*.5,y+w*.22,w,y);stroke(i%4?.62:1.85);}
for(int k=0;k<26;k++){double w=r*(1.3+.032*k),h=r*(.25+.009*k);
color(blue);M(-w,0);Q(-w,h*1.34,w,h*1.34,w,0);stroke(3.4);color(k%5?chalk:yellow);M(-w,0);Q(-w,h*1.34,w,h*1.34,w,0);stroke(k%4?.7:1.48);}
double a=t*1.07;F x=239*cos(a),y=133*sin(a);
color(ice,.45);ellipse(0,0,239,133,.76);
if(y>0||abs(x)>r){color(chalk);circ(x,y,8);color(blue);circ(x+3,y-1,6);}
back();}
void frame(){
static vector<C> sheet;
if(sheet.empty()){sheet.resize(W*H);
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F x=i*960.f/W,y=j*960.f/W;
F d=.75+.22*ga((x-394)/360)*ga((y-267)/219)+.16*cloud(x*.009,y*.009);
F grid=ga(25*sin(pi*x/20))+ga(25*sin(pi*y/20))+.49*(ga(97*sin(pi*x/100))+ga(97*sin(pi*y/100)));
sheet[j*W+i]=C{.024,.194,.388}*d+ice*(.083*grid+.071*(hash1(j*W+i)-.5));}}
pix=sheet;begin();color(ice,.92);box(23,20,914,500,1.1);box(28,25,904,490,.55);
for(int k=0;k<18;k++){seg(30+50*k,20,30+50*k,29,.76);seg(30+50*k,511,30+50*k,520,.76);}
seg(28,473,932,473,1.1);seg(435,474,435,515,.87);seg(775,474,775,515,.87);
color(chalk);txt(48,502,19,"THE STARGAZER", -1,1);txt(458,499,11.6,"OPTICAL WORKS    /    FIELD TELESCOPE",-1);
int n=t<5.8?1:t<13.8?2:t<25.75?3:4;
txt(854,499,13,"PLATE  0"+to_string(n)+" / 04",0,1);
txt(49,55,11.7,n==1?"FIG. 01   /   APERTURE":n==2?"FIG. 02   /   LENS ASSEMBLY":n==3?"FIG. 03   /   OPTICAL BENCH":"FIG. 04   /   FIRST LIGHT",-1);
color(yellow);txt(910,55,11,n==3&&t<18?"FAULT  01":n<3?"REV. A":"REV. B",1);
if(n==1){
save();tr(480,247,.94+.07*sin(.73*t));color(ice,.7);double a=ramp(0,1.33);
seg(-322,0,-322+a*644,0,.78);seg(0,-180,0,-180+360*a,.78);
for(int k=0;k<6;k++){double s=ramp(.2+k*.18,1.47);if(s>0){color(k==2?yellow:ice,.79);circ(0,0,176-k*14,.88,-pi/2,-pi/2+s*2*pi);}}
ticks(177,180,.64,ramp(.45,1.95));iris(.995,.23*t,ramp(1.18,1.47));back();
call(355,174,263,115,"01   RETAINING RING",ramp(2.16,.5),false);call(528,241,682,155,"02   IRIS BLADES",ramp(2.67,.5));call(386,349,274,391,"03   FOCUS COLLAR",ramp(3.2,.5),false);
if(t>3.59)span(313,447,647,447,"FRONT ELEVATION");}
if(n==2)optics();
if(n==3)bench();
if(n==4){
save();tr(480,255);color(ice,.59);ticks(201,180,.8);circ(0,0,201,1.2);circ(0,0,193,.7);
for(int i=0;i<162;i++){
double a=hash1(i*83)*6.283+.012*t,r=sqrt(hash1(i*71))*184;double x=cos(a)*r,y=sin(a)*r;
color(chalk,.52+.4*sin(t*2+i));if(i%8) circ(x,y,.97);else cross(x,y,3);}
back();planet();
call(579,193,707,116,"RING SYSTEM",ramp(29,.75));call(407,287,266,361,"CLOUD BANDS",ramp(30.25,.64),false);
color(yellow,ramp(31.28));txt(757,384,14,"FIRST LIGHT",0,1);txt(757,405,10.5,"OBSERVATION  001");}
end();}
