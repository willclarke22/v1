#include "film.h"
#include "noise.h"
constexpr int A=640,B=360;
C canvas[B][A],tmp[B][A];
C rgb(int n){return C{float(n>>16),float(n>>8&255),float(n&255)}*(1/255.f);}
C night=rgb(0x0f1027),deep=rgb(0x191939),bark=rgb(0x41284a),mint=rgb(0x6bf4ca),warm=rgb(0xffb635),pink=rgb(0xff7997),cream=rgb(0xffefc9);
F cam,scale,base,day,hero,py,seedX,seedY;
F rnd(int n){return hash1(n*73637u+17);}
void point(int x,int y,C c){if(x>=0&&x<A&&y>=0&&y<B)canvas[y][x]=c;}
void box(int x,int y,int w,int h,C c){
int l=max(0,x),r=min(A,x+w);if(l>=r)return;
for(int j=max(y,0);j<min(y+h,B);j++)fill(canvas[j]+l,canvas[j]+r,c);}
void disc(int x,int y,int r,C c){
for(int j=-r;j<=r;j++){int a=sqrtf(r*r-j*j);box(x-a,y+j,2*a+1,1,c);}}
void beam(F a,F b,F x,F y,F w,C c){
int n=max(abs(x-a),abs(y-b))+1;
for(int i=0;i<=n;i++)disc(round(a+(x-a)*i/n),round(b+(y-b)*i/n),max(0,int(w)),c);}
void glow(F x,F y,F r,C c,F h=1){
for(int j=max(0,int(y-r*h));j<min(B,int(y+r*h+1));j++)
for(int i=max(0,int(x-r));i<min(A,int(x+r+1));i++){
F d=sq((i-x)/r)+sq((j-y)/(r*h));if(d<1)canvas[j][i]=canvas[j][i]+c*(sq(1-d)/(1+10*d));}}
void star(int x,int y,int r,C c){box(x-r,y,2*r+1,1,c);box(x,y-r,1,2*r+1,c);disc(x,y,r/3,c);}
void blur(int r){
for(int k=0;k<2;k++)for(int j=0;j<B;j++)for(int i=0;i<A;i++){
C c={};for(int n=-r;n<=r;n++)c=c+(k?tmp[clamp(j+n,0,B-1)][i]:canvas[j][clamp(i+n,0,A-1)]);
(k?canvas[j][i]:tmp[j][i])=c*(1.f/(r*2+1));}}
void fir(int x,int y,int h,C shade,C edge,int id){
if(x<-h*.37||x>A+h*.37)return;
box(x-h/62,y-h+int(.055*h),max(1,h/31),int(.945*h),shade);
for(int k=0;k<9;k++){
F q=k*.09+.12;
int w=h*(.041+.182*q),t0=y-h+h*q;
for(int i=-w;i<=w;i++){
F r=abs(i)/float(w);
int b=t0+h*(r*.13+.037*rnd(id*68+i*7+k));
int a=t0+h*(r*.21-.085+.054*rnd(id*3+i/3+7*k));
box(x+i,a,1,b-a,shade);
box(x+i,a,1,min(1+int(h*.024*rnd(i+k)),max(0,b-a)),mix(shade,edge,.23+.58*rnd(i/4+k*8)));
if(rnd(i+k*84)>.93)box(x+i,b-1,1,1+h/38,shade);
}}}
F X(F x,F s=1){return 320+scale*s*(x-cam);}
F Y(F y,F s=1){return base+scale*(y*s+116*(s-1));}
void cabin(int x,int y,int w,int id){
int h=w*.73;box(x-w/2,y-h,w,h,deep);box(x+w/5,y-h-w/3,w/7,w/2,deep);
for(int i=-w*.66;i<=w*.66;i++){int q=y-h-w*.54+abs(i)*.81;box(x+i,q,1,y-h-q+2,bark);box(x+i,q,1,3,rgb(0x927488));}
for(int i:{-1,1}){box(x+i*w/4-2,y-h+4,4,6,warm);glow(x+i*w/4,y-h+6,w*.77,warm*(.42+.22*sin(t*2+id)));}
for(int k=0;k<7;k++){F a=fmod(t+k*.53,3.71);glow(x+w/4+a*a*2,y-h-w/3-9*a,3+a*4,cream*(.12-.032*a));}}
void bot(){
F z=scale,leg=sin(t*13),walk=sm((t-1.8)*2)*(1-sm((t-10.85)*2)),bob=walk*abs(leg)*2;
F bend=sm((t-11.7)*1.8)*(1-sm((t-13.4)*1.7));
F x=X(hero),y=Y(py);int s=max(1,int(z+.51));
auto R=[&](int i,int j,int w,int h,C c){box(round(x+z*i),round(y+z*j),round(x+z*(i+w))-round(x+z*i),round(y+z*(j+h))-round(y+z*j),c);};
C shell=rgb(0xfde6ad),shadow=rgb(0xbc7565),scarf=rgb(0xe33438);
for(int i:{-1,1}){
int f=i*(4+leg*walk*4),d=-3-3*walk*max(0.f,i*cosf(t*13));
R(f-2,d-7,4,8,night);R(f-2,d,7,3,night);R(f-1,d,5,1,shadow);}
y+=z*(bend*4-bob);
R(-6,-16,12,11,night);R(-5,-15,9,8,shadow);R(-1,-14,5,6,shell);R(-9,-15,4,9,night);R(-8,-14,2,6,rgb(0x778ba0));
R(-7,-16,14,4,scarf);R(-5,-16,11,1,warm);
for(int i=0;i<19;i++){
int a=-16-2.2*sin(i*.31-t*7)-.15*i*walk;
R(-7-i,a,1,4-i/8,i>12?rgb(0xb82341):scarf);R(-7-i,a,1,1,rgb(0xff7340));}
x+=z*3*bend;
R(-3,-33,1,7,night);R(-4,-34,3,3,warm);
R(-8,-28,17,12,night);R(-6,-30,13,15,night);R(-7,-27,15,10,shadow);R(-5,-29,11,11,shell);R(-3,-28,10,11,shell);
R(-4,-26,13,8,night);R(-3,-25,11,6,rgb(0x193345));
int blink=fmod(t,4.1)<.13?1:4;
for(int i:{0,5}){R(i,-24,2,blink,mint);glow(x+(i+1)*z,y-22*z,6*z,mint*.35);}
R(-8,-24,3,5,rgb(0x72434e));R(-7,-23,2,3,warm);
R(-5,-29,10,1,white);R(3,-13,4,6,night);R(6,-11,6,4,shadow);R(9,-12,3,4,shell);
}
void branch(F x,F y,F len,F a,int level,int id,F start){
F f=sm((t-start)/1.2);if(f<=0)return;
F endx=x+len*f*sin(a),endy=y-len*f*cos(a);
F w=(level*level*.31+.67)*scale*f;
beam(x,y,endx,endy,w,deep);beam(x-w*.36,y,endx-w*.36,endy,w*.56,bark);beam(x+w*.54,y,endx+w*.54,endy,w*.2,rgb(0xe07768));
if(level){
for(int k=-1;k<2;k++)branch(endx,endy,len*(.72+.14*rnd(id*2+k)),a+k*(.44+.51*rnd(id+k))+.18*(rnd(id*7)-.5),level-1,id*3+k,start+.69+.23*rnd(id+k));}
if(level>3)return;
F bloom=sm((t-start-.44-level*1.02)/1.47);
if(bloom<=0)return;
F r=(14+13*rnd(id))*scale*bloom*(level==3?1.17:level?.92:1);
F xp=endx+sin(1.8*t+endx*.012)*1.25*scale,yp=endy-.22*r;
if(level==2)yp-=r*.29;if(level==3)yp-=r*.51;
for(int i=0;i<10;i++){
F a=2.4*i,d=sqrt(i/10.f),cx=xp+cos(a)*d*r,cy=yp+sin(a)*d*r*.65;
F h=.46+.19*rnd(id+i);
F light=sat(.43-.36*sin(a)*d+.16*rnd(id*61+i)-.056*level);
C mid=mix(rgb(0xa22159),pink,light);
disc(cx,cy,r*h,mid*.89);
for(int k=0;k<26;k++){
int key=197*id+63*i+7*k;
F z=k*2.4,dist=r*h*sqrt(k/26.f),dx=dist*cos(z),dy=dist*sin(z);
F v=sat(light-.32*dy/max(.1f,h*r)+.25*(rnd(key)-.5));
C c=mix(rgb(0xa22159),pink,v);
disc(cx+dx,cy+dy,r*(.08+.085*rnd(key+9)),c);
if(k%3==0)box(cx+dx,cy+dy,3,1,c*1.13);
if(k==22&&v>.47)box(cx+dx,cy+dy,2,2,cream);
}}
glow(xp,yp,2*r,pink*.095);}
void frame(){
day=sm((t-14.7)/7.4);
F walk=sm((t-1.5)/10);
hero=-526+502*walk;
py=7-46*max(0.f,1-sq((t-6.18)/.68));
seedX=hero+11+13*sm((t-12)/1.44);seedY=py-14+10*sm((t-12)/1.5);
F lift=sm((t-14)/6.4);
scale=1.45+.62*sm(t/5)-.62*sm((t-4.5)/1.33)+1.89*sm((t-8)/3.8)-2.32*lift-.18*sm((t-20)/4);
cam=hero+55-31*sm((t-9)/2.8)+8*sin(t*.74);
base=246+139*(1-sm(t/3.6))+48*lift-24*sm((t-20)/4);
F mx=445-.21*cam,my=base*.62-108;
for(int j=0;j<B;j++)for(int i=0;i<A;i++){
F h=sat(j/float(B)),u=i*.006+t*.038;
C sky=mix(rgb(0x100f38),rgb(0x5485a0),h)+pink*(day*.47*h);
F n=cloud(u,j*.025);
sky=sky+rgb(0x996bcd)*(.31*sm((n-.5)*6));
F w=ga((j-92-33*sin(u*1.7+t*.32))*.023);
sky=sky+mint*(w*(.12+.19*noise(u*5,t*.2)));
canvas[j][i]=sky;}
for(int i=0;i<760;i++){
int x=fmod(870*rnd(i)-cam*.112+830,810.f)-72,y=rnd(i+749)*224+base*.36-140;
F b=.3+.7*sq(sin(t*1.8+i));
if(i%18)point(x,y,cream*b);else star(x,y,2,cream*b);}
glow(mx,my,164,cream*.54);disc(mx,my,34,cream);for(int k=0;k<16;k++)disc(mx+39*rnd(k)-20,my+41*rnd(k+17)-21,1+5*rnd(k+2),rgb(0xffdda9));
for(int k=0;k<3;k++){
for(int i=0;i<A;i++){
F d=i-cam*(-.12-k*.11);
int h=base*.61+44+34*k-89*noise(d*.009,k*3.1)-27*noise(d*.037,k*9.13);
C c=mix(rgb(0x56548c),rgb(0x182b49),k*.41)+pink*(day*.18);
box(i,h,1,B,c);box(i,h,1,2,c+white*.07);}
for(int i=0;i<120;i++){int x=i*9-294-cam*(.13+.1*k);fir(x,base*.6+52+k*22,33+52*rnd(i*7+k),mix(rgb(0x414570),rgb(0x1e304b),k*.5),rgb(0x755780),i);}}
for(int i=0;i<17;i++)cabin(i*65-364-cam*.33,base*.63+89-24*rnd(i+3),21+rnd(i)*18,i);
int water=base*.63+91;
for(int j=water;j<B;j++)for(int i=0;i<A;i++){
F n=noise(i*.07+t*.61,j*.44+t*.58);
C c=canvas[clamp(water-1-(j-water)/2,0,B-1)][clamp(i+int((n-.5)*25),0,A-1)];
canvas[j][i]=mix(c,deep,.29)+cream*(ga((i-mx)/28)*n*.43);}
for(int k=0;k<33;k++){
F x=X(-1160+63*k,.61),h=scale*(64+81*rnd(91+k));
if(k==15||k==16||k==17||k==18)continue;
fir(x,base-32,h,rgb(0x18203e),rgb(0x437674),k);}
blur(1);
for(int i=0;i<A;i++){
F xx=(i-320)/scale+cam;if(abs(xx+300)<22)continue;
int y=base+scale*(4+noise(xx*.15,3)*3);
box(i,y,1,B,night);
for(int j=y;j<B;j++){
F yy=(j-y)/scale;
F n=noise(xx*.053,yy*.049)+.42*noise(xx*.19,yy*.18);
C c=mix(night,rgb(0x41305b),floor(n*5)*.14);
if(yy<11+n*8)c=mix(rgb(0x164146),rgb(0x33a078),n*.62);
if(yy<3+n*4)c=mix(rgb(0x4da665),rgb(0xb1da72),n*.85);
canvas[j][i]=c;}}
for(int i=-720;i<=390;i++){
if(abs(i+300)<22||X(i)<-10||X(i)>A+10)continue;
F x=X(i),y=Y(7+2*sin(i*.28));
int h=int(1+6*rnd(i));
beam(x,y,x+sin(t*2+i)*2*scale,y-h*scale,.6*scale,mix(rgb(0x28715a),rgb(0x84c86e),rnd(i+731)));
if(rnd(3*i)>.923){disc(x,y-h*scale,1+scale,mix(pink,cream,rnd(i)));
point(x,y-h*scale,warm);}}
for(int k=0;k<55;k++){
F xx=-1060+30*k;
if(abs(xx)<147||abs(xx+300)<34)continue;
F x=X(xx);if(x<-200||x>A+200)continue;
fir(x,Y(0),scale*(55+90*rnd(k)),rgb(0x122038),rgb(0x387262),k*17);}
for(int i=0;i<A;i++){
F wx=(i-320)/scale+cam;
if(abs(wx+300)<22)continue;
for(int j=max(0,int(base-2*scale));j<min(B,int(base+13*scale));j++){
F wz=(j-base)/scale;
F u=wx-(i-320)*.0024*wz;
F g=noise(floor(u)*.27,floor(wz)*.74);
F b=noise(u*.035,wz*.2);
if(wz<2-b*3||wz>10+b*3)continue;
C c=mix(rgb(0x214d52),rgb(0x769052),g*.92);
if(abs(u)<12-b*3)c=mix(rgb(0x473344),rgb(0x765237),g);else if(wz>2+g&&wz<9+g*2){
F line=round((wz-2)/3),brick=(u+line*7)/13;
c=mix(rgb(0x39304a),rgb(0x846257),.68*rnd(int(floor(brick))+int(line*913))+.23*g);
if(abs(brick-round(brick))<.042||abs((wz-2)-line*3)>1.17)c=c*.59;
}
c=c+warm*(.63*ga((u-seedX)/16)*ga((wz-5)/6)*(1-day))+pink*(.27*day*ga(u/90));
if(py>=0)c=c*(1-.71*ga((u-hero+4)/12)*ga((wz-7)/1.9));
canvas[j][i]=c;}}
for(int j=0;j<B;j++)for(int i=0;i<A;i++){
F u=(i-mx)+.55*(j-my);F v=noise(u*.028+.17*t,.2);
canvas[j][i]=canvas[j][i]+C{.56,.75,1}*(.13*sq(v)*sm((j-my)/50)*sm((base-j)/108)*ga(u/139));}

F root=sm((t-14.07)/.93);
if(root>0){
for(int u=-22;u<=22;u++)for(int v=-3;v<=6;v++){
int x=X(u),y=Y(5+v);F f=root*sat(1-sq(u/22.f)-sq(v/6.f));
if(x>=0&&x<A&&y>=0&&y<B)box(x,y,ceil(scale),ceil(scale),canvas[y][x]*(1-.78*f));}}
branch(X(0),Y(4),62*scale,-.06,4,1,14.07);
if(root>0){
F z=root*scale;
for(int i=0;i<=16*z;i++){
F q=i/(16*z);int w=(5+9*q*q)*z, yy=Y(7)-16*z+i;
box(X(-.6)-w,yy,2*w+1,1,deep);box(X(-.6)-w*.76,yy,1.29*w,1,bark);
box(X(-.6)+w*.31,yy,max(1,int(.23*w)),1,rgb(0xb45057));}
for(int side:{-1,1})for(int m=0;m<3;m++){
F x=X(0)+side*(5+m*5)*z,y=Y(6)+(3-m)*z;
beam(X(0)+side*z,-3*z+Y(3),x,y,z*1.36,deep);
beam(X(0)+side*z,Y(3)-4*z,x,y-z,z*.53,bark);}
for(int m=0;m<64;m++){
F x=X(0)+(rnd(m*12)-.5)*42*z,y=Y(9)+rnd(12*m+1)*4*z;
beam(x,y,x+z*(rnd(m)-.5)*5,y-z*(1+rnd(198+m)*5),.6*z,mix(rgb(0x183534),rgb(0x90bb58),rnd(m+371)));
if(m%7==0)box(x,y-3*z,z*2,z,pink);}
}
bot();
F juice=1-sm((t-14.45)/1.1);
F x=X(seedX),y=Y(seedY);
if(juice>.01){
glow(x,y,52*scale,warm*(juice*.91));
disc(x,y,scale*4*juice,warm);star(x,y,scale*4*juice,white*1.6);}
glow(X(0),Y(0),scale*(45+110*sm((t-14)/2)),cream*(1.2*ga((t-14.18)*4)));
for(int k=0;k<249;k++){
F a=rnd(k*21)*pi*2+t*.34,r=rnd(k)*170;
F xx=X(cos(a)*r),yy=Y(-119+sin(a)*r*.55);
if(t>18+k*.007){
F q=sm((t-18-k*.007)/1.5);xx+=scale*q*(t-18)*12;yy+=scale*q*12*(t-18);
box(xx,yy,1+(k%4)*scale,2*scale,cream*q+pink*(1-q));}
F fx=fmod(1510*rnd(k*27)-cam*.69+t*11,798.f)-90,fy=119+173*rnd(k+128)+15*sin(k+t);
F light=sq(sin(k+t*.94));
glow(fx,fy,6,mint*(.38*light));if(light>.59)point(fx,fy,mint*light);}
for(int i=0;i<46;i++){
F x=X(-910+i*32,1.26),y=Y(59,1.26);
int h=(29+39*rnd(i))*scale;
for(int k=-7;k<=7;k++){
F a=k*.156+.085*sin(t*1.6+i);
beam(x,y,x+sin(a)*h*.74,y-h*cos(a),scale*2,night*.79);
if(k%3==0)disc(x+sin(a)*h*.74,y-h*cos(a),2*scale,mix(rgb(0x322a59),rgb(0x965383),rnd(i*24+k)));}}
for(int i=0;i<9;i++){
F x=X(-1030+i*151,1.41);
if(i>=3&&i<=7)continue;
fir(x,base+173,scale*299,night*.6,rgb(0x182441),i*14);}
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F x=i*float(A)/W,y=j*float(B)/H;
int a=x,b=y;
C c=canvas[b][a];
F k=sm((y-287)/38);
if(k>0)c=mix(c,(canvas[b][max(0,a-2)]+canvas[b][min(A-1,a+2)]+canvas[min(B-1,b+2)][a]+canvas[b-2][a])*.25,k*.86);
pix[j*W+i]=c*(1-.29*sq(x/320-1)-.21*sq(y/180-1));}}
