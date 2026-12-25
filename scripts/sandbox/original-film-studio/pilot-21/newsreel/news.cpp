#include "film.h"
#include "noise.h"
F S,L,T;
C ink{.059,.074,.148},slate{.16,.173,.264},rust{.63,.24,.19},hot{1.52,.81,.37},paper{1,.83,.62};
void origin(F x=0,F y=0,F sc=1){L=x*W/960;T=y*W/960;S=sc*W/960;}
void blend(int x,int y,C c,F a){if(x>=0&&x<W&&y>=0&&y<H)pix[y*W+x]=mix(pix[y*W+x],c,sat(a));}
void rect(F x,F y,F w,F h,C c){
int x0=max(0,int(round(L+x*S))),x1=min(W,int(round(L+(x+w)*S)));
if(x0>=x1)return;
for(int j=max(0,int(round(T+y*S)));j<min(H,int(round(T+(y+h)*S)));j++)fill(pix.begin()+j*W+x0,pix.begin()+j*W+x1,c);}
void line(F x,F y,F a,F b,F r,C c){
x=L+x*S;y=T+y*S;a=L+a*S;b=T+b*S;r=max(.42f,r*S*.5f);
bool sw=abs(b-y)>abs(a-x);if(sw){swap(x,y);swap(a,b);}if(a<x){swap(x,a);swap(y,b);}
F slope=(b-y)/max(.001f,a-x);
for(int i=max(0,int(x));i<=min((sw?H:W)-1,int(a));i++){
F v=y+slope*(i-x);for(int j=int(v-r-1);j<=v+r+1;j++)blend(sw?j:i,sw?i:j,c,r+.5-abs(j-v));}}
void oval(F x,F y,F r,F h,C c,F alpha=1,F blur=0){
x=L+x*S;y=T+y*S;r*=S;h*=S;
for(int j=max(0,int(y-h));j<=min(H-1,int(y+h));j++){F dy=sq((j-y)/h);
for(int i=max(0,int(x-r));i<=min(W-1,int(x+r));i++){F d=dy+sq((i-x)/r);if(d<1)blend(i,j,c,alpha*sat((1-d)/max(.001f,blur)));}}}
void lamp(F x,F y,F r){oval(x,y,r*6,r*6,hot,.18,1);oval(x,y,r*2,r*2,hot,.66,1);oval(x,y,r,r,white*1.62);}
void crane(C c){
for(int e:{-1,1}){line(e*25,0,e*7,-68,5,c);line(e*23,-5,-e*8,-55,2,c);}
rect(-20,-74,38,18,c);rect(-8,-93,14,23,c);rect(-36,-83,44,7,c);
for(int i=0;i<4;i++)rect(-17+i*5,-71,3,5,hot);
line(-19,-79,0,-134,3,c);line(12,-78,0,-134,3,c);line(-35,-80,0,-134,1,c);
line(0,-134,90,-111,1,c);line(0,-134,78,-107,1,c);
for(int i=0;i<10;i++){F x=9*i,y=-83-2.8*i;line(x,y,x+9,y-2.8,2,c);line(x,y+6,x+9,y+3.2,1.5,c);line(x,y+6,x+9,y-2.8,1,c);}
for(int i:{83,86})line(i,-107,i,-37,.77,c);rect(81,-39,7,6,c);lamp(0,-135,1.3);}
void ship(){
for(int i=0;i<44;i++){F x=i*.56;line(-189+x,-44+i,202-x*.77,-44+i,1.6,i<3?hot:i>35?rust:ink);}
line(-184,-36,195,-36,1,slate);line(-178,-12,182,-12,1,slate);
for(int i=-16;i<17;i++)oval(i*10,-28,1.34,1.34,i%4?hot:slate);
for(int m:{-137,134}){
line(m,-44,m,-158,2.3,ink);line(m-16,-136,m+16,-136,2,ink);
line(m,-151,m*.51,-46,.7,ink);line(m,-148,m*1.35,-46,.8,ink);line(m,-123,m*1.22,-44,.75,ink);
line(m,-150,0,-119,.62,ink);line(m,-139,0,-114,.5,ink);
for(int k=1;k<10;k++)line(m-3,-95-4*k,m+3,-95-4*k,1,ink);
lamp(m,-158,1.42);}
for(int i=-1;i<=1;i++){F y=-152+sin(8*t+i)*1.3;line(134,-153+i*2,111,y+i*2,2.2,i==0?paper:rust);}
for(int i=0;i<3;i++){int y=-61-i*17,x=-108+i*20,w=208-i*27;
rect(x,y,w,17,i==2?paper:C{.72,.46,.34});rect(x,y,w,4,slate);rect(x-4,y-2,w+9,2,ink);
for(int n=x+4;n<x+w-4;n+=9){rect(n,y+5,6,7,ink);if(hash1(n+19*i)>.36)rect(n+.4,y+5,4.7,5.6,hot);}
line(x,y+16,x+w,y+16,1.6,ink);}
for(int i:{-45,4}){
rect(i,-137,25,41,ink);rect(i+2,-127,21,26,rust);rect(i+16,-127,5,26,hot);rect(i+3,-127,7,26,slate);rect(i-1,-139,27,3,ink);
line(i,-112,i+24,-112,2,ink);line(i-2,-96,i-2,-131,1,ink);
for(int k=0;k<7;k++)line(i-4,-102-k*4,i,-102-k*4,.6,ink);}
rect(49,-113,30,18,ink);rect(46,-115,36,3,hot);for(int x=52;x<77;x+=6)rect(x,-110,4,7,hot);
lamp(80,-114,2);
for(int i:{-116,103}){oval(i,-58,23,5,rust);line(i-20,-61,i+20,-61,1.5,paper);}
for(int i=-180;i<198;i+=7)line(i,-45,i,-52,.78,ink);
line(-180,-52,198,-52,1,ink);line(-180,-48,198,-48,.55,ink);
for(int i=-3;i<=3;i++){line(154+i*3,-42,154+i*3,-32,.65,slate);}
oval(176,-33,3,3,slate);lamp(194,-53,1.4);}

void tower(F lift,F open){
C steel=ink*.81;
for(int e:{-1,1}){
rect(e*21-3,-277,7,292,steel);
line(e*17,-277,e*17,0,1.1,slate);
rect(e*21,-274,1.35,274,rust);
}
for(int k=0;k<8;k++){
F y=-k*32;
line(-18,y,18,y-32,3,steel);line(18,y,-18,y-32,3,steel);
rect(-20,y-2,40,4,steel);}
rect(-31,-287,62,28,steel);
for(int n=-4;n<=4;n++)rect(n*6-2,-281,4,9,n%3?paper:rust);
rect(-36,-290,72,5,steel);
rect(-29,-265,58,3,slate);
line(-17,-290,-17,-309,1.5,ink);
lamp(-17,-310,2);
for(int i:{-1,1}){
F x=i*11;
line(x-7,-254,x-7,-lift,.9,ink);
line(x+7,-254,x+7,-252+lift,1,ink);
rect(x+4,-252+lift,7,26,ink);
oval(x,-255,9,9,ink);oval(x,-255,7,7,slate);
for(int j=0;j<6;j++){F a=j*pi/3+lift*.14;line(x,-255,x+7*cos(a),-255+7*sin(a),1.3,ink);}
}
rect(-36,-5,72,24,ink);rect(-41,14,82,12,ink);
if(S<W/960.f*.9)return;
rect(-36,-102,14,67,ink);
rect(-59,-107,34,64,ink);
rect(-57,-105,30,60,slate);rect(-55,-103,26,55,ink);
rect(-61,-109,38,5,ink);
for(int e:{0,1}){
F b=e?open:1-open;C col=e?C{.11,1.6,.68}:C{1.8,.096,.034};
oval(-42,-90+27*e,10,10,ink+col*b);
oval(-42,-90+27*e,41,41,col,.41*b,1);
oval(-42,-90+27*e,5,5,white,b);}
}
#include "family.h"
void frame(){
F now=t;bool channel=now>=9&&now<24;
t=now<4.2?19+(now*.5):now<9?19+(now-4.2)*.81:now<13?(now-9)*1.25:now<18?5+(now-13)*1.30:now<24?11.5+(now-18)*1.166666:now<28.5?19+(now-24):18.5+(now-28.5)*.67;

F op=sm((t-5.3)/6),green=sm((t-10.61)*5),lift=29+op*181;
F z,tx,ty,bx,by,scale,horizon,sun,sy,R,u;
if(t<5){u=t/5;z=1.07;tx=621-54*u;ty=395;bx=25+218*u;scale=.92;}
else if(t<11.5){u=(t-5)/6.5;z=1.85+.58*sin(u*pi);tx=709-81*u;ty=478+119*sin(pi*u);bx=tx-522+58*u;scale=1.61;}
else if(t<18.5){u=(t-11.5)/7;z=.96;tx=632-392*u;ty=387;bx=342+245*u;scale=.94;}
else{u=(t-18.5)/5.5;z=.93;tx=-176;ty=342;bx=331+288*u;scale=1.53-.63*sm(u);}
if(now<9){bx=now<4.2?350+now*34:565+(now-4.2)*26;scale=now<4.2?1:.64;ty=344;}
if(now>=24){bx=-720;ty=now<28.5?413:369;}
horizon=ty-63*z;sun=t<5?414-42*u:t<11.5?369-128*u:t<18.5?854-87*u:659-54*u;
sy=horizon-(t<5?142:t<11.5?304:110)+u*19;R=t<5?55:t<11.5?133:64;by=ty+2*sin(t*2.3);
if(now>=24){sun=now<28.5?738-63*(now-24):451+11*(now-28.5);sy=now<28.5?191:221;R=now<28.5?88:104;}
F pan=0;
if(channel){
F approach=sm((now-8.1)/5.3),go=sm((now-17.13)/8.08);
pan=34*approach+338*sm((now-17.58)/6.84);
tx=548-pan;ty=421;z=1;scale=.755;bx=60+248*approach+847*go-pan;by=386+1.14*sin(t*2.3);
op=sm((now-12.82)/4.09);green=sm((now-17.14)/.16);lift=42+181*op;
horizon=342;sun=370-pan*.31;sy=172-19*go;R=74;
}
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F x=i*960.f/W,y=j*960.f/W,d=hypotf(x-sun,y-sy)/R;
F f=sm(1-y/horizon),n=cloud(x*.003+t*.018,y*.014);
C c=mix(C{1.15,.62,.27},C{.17,.19,.395},f);
c=c+C{.33,.052,.043}*(sin(pi*f))+gold*(.86*ga(d*.78));
F v=sm((n-.505-.09*f)*16);
c=mix(c,mix(C{.98,.36,.25},C{.18,.145,.32},f),v*.81);
c=c+gold*(.24*ga((n-.503-.09*f)*65)*(1-f));
if(d<1)c=mix(white*1.26+gold*.5,c,.32*v);
pix[j*W+i]=c;}
origin();
for(int k=0;k<3;k++)for(int i=0;i<W;i++){
F x=i*960.f/W,xx=x+t*(4+k*3),y=horizon-(1.3-.29*k)*(24+90*cloud(xx*.006,k*4.2));
C c=mix(C{.55,.265,.34},slate,k*.34)+gold*(.35*ga((x-sun)/129));for(int j=max(0,int(y*W/960));j<H;j++)pix[j*W+i]=c;}
F track=channel?pan*.34:t<5?54*u:t<11.5?82*u:t<18.5?240*u:148*u;
for(int k=0;k<2;k++){
for(int m=-2;m<78;m++){F x=m*23-track*(1+k*.35),h=11+hash1(m+k*386)*54*(1-.41*k);
if(x>970||x<-55)continue;
C c=mix(slate,C{.41,.23,.32},.55-k*.46)+gold*(.27*ga((x-sun)/117));rect(x,horizon-h,28,h,c);rect(x+6,horizon-h-5,11,6,c);
if(m%6==0){rect(x+4,horizon-h-36,6,40,c);lamp(x+7,horizon-h-36,1);}
for(int n=3;n<h-2;n+=5)for(int a=2;a<21;a+=4)if(hash1(m*593+n*31+a)>.52)rect(x+a,horizon-n,2.2,1.6,hot*.82);}}
for(int i=0;i<11;i++){F x=20+i*193-track*1.62;if(x<-180||x>1040||(channel&&x>12&&x<885))continue;origin(x,horizon,.68+.61*hash1(i*36));crane(slate*.81+gold*(.16*ga((x-sun)/140)));}
origin();rect(0,horizon-5,961,6,ink);
for(int i=0;i<96;i++)if(i%5)lamp(i*11-fmod(track,11.f),horizon-6,1.1);
if(channel){
// Atmospheric perspective keeps distant harbor cranes and buildings off the foreground truss.
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F y=j*960.f/W;F mist=sm((y-124)/171)*.63;
pix[j*W+i]=mix(pix[j*W+i],C{.99,.64,.388},mist);}
origin();
F farX=tx+273, farY=324;
rect(farX,farY-38,980,9,ink);rect(farX,farY-39,980,1.4,hot);
for(int k=1;k<12;k++){rect(farX+70*k,farY-30,11,47,ink);line(farX+70*k,farY-29,farX+70*k+24,farY-13,3,ink);}
origin(farX,farY,.86);
tower(lift,green);}
origin(bx,by,scale);
for(int i:{-45,4})for(int k=89;k>=0;k--){
F age=fmod(k*.051f+t,4.59f),x=i+11-age*73,y=-139-26*age-6*sin(3*age+t),r=4+age*12;if(channel){r*=.67;y+=age*13;}
oval(x,y,r*1.3,r,slate,.28*(1-age/4.59),.77);oval(x,y-r*.51,r*.84,r*.5,paper,.084*(1-age/4.59),1);}
ship();
int base=round(horizon*W/960);
auto orig=pix;
#pragma omp parallel for
for(int j=base;j<H;j++)for(int i=0;i<W;i++){
F x=i*960.f/W,y=(j-base)*960.f/W,dy=by-horizon;
F n=noise(x*.048+t*.91,y*.57-1.23*t),m=noise(x*.016-t*.53,y*.23+t*.8),w=.63*n+.37*m;
F offset=(w-.5)*(13+y*.54);
bool hull=y<dy&&abs(x-bx+offset*.3)<scale*(182-13*y/dy);
if(hull)continue;
F ref=abs(x-bx+offset)<171*scale?2*dy:0;
int a=clamp(int(i+offset*W/960),0,W-1),b=clamp(int(base+(ref-y*.85+offset)*W/960),0,H-1);
C c=mix(C{.086,.135,.24},orig[b*W+a],.28+.35*w)+C{.38,.17,.14}*(m*.58);
F glow=ga((x-sun+offset*2)/(32+y*.24));
c=c+hot*(glow*(.14+2.1*sm((w-.51)*6)))+paper*(sm((w-.72)*9)*.34);
if(y>dy-3&&x<bx+181*scale&&y<dy+3+(.12*(bx+180*scale-x)))c=c+paper*(sm((n-.50)*6)*.57);
pix[j*W+i]=c;}
origin();
for(int k=0;k<(channel?2:8);k++){F x=fmod(273*k+84*t,1370.f)-185,y=sy-44+61*sin(k*5+.35*t),r=3+hash1(k)*13,v=r*.63*sin(t*5.6+k);
for(int e:{-1,1}){line(x,y,x+e*r*.4,y-3-v*.8,r*.14,ink);line(x+e*r*.4,y-3-v*.8,x+e*r,y-v,r*.083,ink);}}
if(channel){
origin(tx,ty,1);
F w=273,y=-lift,y2=-97-.86*lift;
auto height=[&](F x){return y+(y2-y)*x/w;};
// A single continuous span with a pale underside and riveted bays.
for(int i:{0,1}){
F x=i?255:19;
for(int d:{-4,4}){
F top=i?-97-.86*256:-256;
line(x+d,top,x+d,height(x)-23,1.85,ink);
line(x+d+1.4,top,x+d+1.4,height(x)-23,.6,paper);}
rect(x-5,height(x)-29,13,8,ink);}
for(int k=0;k<13;k++){
F a=k*21,b=a+21,ya=height(a),yb=height(b);
line(a,ya-6,b,yb-25,3,ink);line(a,ya-25,a,ya-6,3,ink);
line(a,ya-25,b,yb-6,1.75,ink);
rect(a-2,ya-27,5,5,ink);
if(k%2)lamp(a,ya-26,1.7);}
for(int i=0;i<10;i++)line(0,y-i,w,y2-i,1.8,ink);
line(0,y-25,w,y2-25,4,ink);line(0,y-28,w,y2-28,1.3,hot);
line(0,y-2,w,y2-2,1.9,hot);
for(int i=0;i<12;i++){F a=i*21+10;rect(a,height(a)-7,3,2,paper);}
for(int d:{0,1}){F x=d?250:25;rect(x-5,height(x)-10,10,12,ink);lamp(x,height(x)-6,2.4);}
tower(lift,green);
}
if(false){origin(-345*u,515+23*u,1.3);for(int i=0;i<24;i++){F y=-7+hash1(i*37)*4;rect(i*49,y,13,67,ink*.48);line(i*49,y,i*49+12,y,1,hot);for(int n=0;n<18;n++){F a=n/18.f,b=(n+1)/18.f;line(i*49+6+a*49,-1+17*sin(a*pi),i*49+6+b*49,-1+17*sin(b*pi),1.6,ink);}}}
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F x=i*960.f/W,y=j*960.f/W;
C c=pix[j*W+i]+hot*(.19*ga(hypotf(x-sun,y-sy)/108));
F mono=.31*c.r+.56*c.g+.13*c.b;
F archive=1-sm((now-17.3)/4.9);
F tone=sat((mono-.065)*1.21);
F fx=hash1(int(t*24)*371);
C sepia=C{1.16,1,.75}*(tone*(.97+.06*fx)+.038);
if(channel)sepia=mix(sepia,c,.96*sm((45-hypotf(x-tx+42,y-ty+76))/22));
F scratch=ga(4*(x-734-1.3*sin(21*t)))+ga(6*(x-243-2*sin(14*t)));
sepia=sepia+white*(.14*scratch*fx+(hash1(j*W+i+int(24*t)*277)-.5)*.052);
c=mix(c,sepia,archive);
F crop=sm((abs(x-480)-(480-105*archive)+16*powf(abs(y-270)/270,8)*archive)/4);
c=c*(1-crop*sm(archive*4));
pix[j*W+i]=c*(1-.21*sq(x/480-1)-.14*sq(y/270-1))+white*((hash1(j*W+i+int(t*24)*737)-.5f)*.021f);}
t=now;family(now);
}
