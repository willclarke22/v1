#include "film.h"
#include "noise.h"
C rgb(int n){return C{float(n>>16),float(n>>8&255),float(n&255)}*(1.f/255);}
C navy=rgb(0x0c2242),sea=rgb(0x117992),sky=rgb(0x408cbb),cream=rgb(0xffe7b7),lemon=rgb(0xffbd36),rose=rgb(0xf06b46),red=rgb(0xdd1527),umber=rgb(0x6f263c),teal=rgb(0x084853),ink=rgb(0x10182b),jade=rgb(0x228274),ochre=rgb(0xb5672f);
unsigned seed=1;F randf(){return hash1(++seed);}
struct Paint{C c;F z;};
struct Board{
int w,h;vector<Paint> data;
void init(int a,int b){w=a;h=b;data.resize(a*b);}
};
Board art,view;Board* dest;
F Z,px,py;
void studio(Board &b,F z,F x,F y){dest=&b;px=x;py=y;Z=z;}
F grit[1024][128];
void brush(F x,F y,F X,F Y,F size,C c){
unsigned id=(++seed)%1024;
x=x*Z+px;y=y*Z+py;X=X*Z+px;Y=Y*Z+py;
F w=max(.65f,Z*size*.5f),dx=X-x,dy=Y-y,h=hypotf(dx,dy)+.001;
int W=dest->w,H=dest->h;
int l=max(0,int(min(x,X)-w*1.38f)),r=min(W-1,int(max(x,X)+w*1.38f));
int b=max(0,int(min(y,Y)-w*1.38f)),e=min(H-1,int(max(y,Y)+w*1.38f));
if(l>r||b>e)return;
F ca=dx/h,sa=dy/h,iw=1/w,ih=1/h,tilt=(hash1(id*717)-.5f)*.38f;
F thick=.48+.34*hash1(id)+.1*min(w/8,1.f);
for(int j=b;j<=e;j++){
F d=(l-x)*ca+(j-y)*sa,v=(j-y)*ca-(l-x)*sa;
for(int i=l;i<=r;i++,v-=sa,d+=ca){
F u=d*ih;if(abs(v)>w*1.24||d< -w||d>h+w)continue;
F a=v*iw+tilt*u*(1-u),q=abs(a);
if(q>1.09)continue;
int k=clamp(int(57+51*a+2.3*u),0,127);
F tooth=grit[id][k];
F width=.93f+tilt*(u-.5f)+.046f*grit[id][int(45+32*u)&127];
F cut=min<F>((width-q)*w,min(d,h-d)+w*(.58-.58*q*q+tooth*.17));
if(cut<0)continue;
auto &p=dest->data[j*W+i];
F edge=sat(cut+.34),ridge=ga((cut-.94)*1.33f);
F height=thick*(.44+.26*(1-q*q)+.27*ridge+.14*tooth+.075*grit[id][(k/6)*6]);
p.z=p.z*(1-.88*edge)+height*edge;
p.c=mix(p.c,c*(1+.068*tooth+.075*a+.06*u)+cream*(.052*ridge),edge);
}}}
void daub(F x,F y,F r,C c){brush(x-r*.5,y-r*.12,x+r*.5,y+r*.16,r*1.63,c);}
void make(){
for(int i=0;i<1024;i++)for(int j=0;j<128;j++)grit[i][j]=randf()*2-1;
art.init(3080,1620);studio(art,2,580,530);
for(auto&p:art.data)p={sky,.1};
for(int j=0;j<12000;j++){
F x=randf()*1550-300,y=randf()*660-277,v=sat((y+210)/535);
C c=mix(rgb(0x152c5f),sky,sm(v*1.48));
c=mix(c,cream,sm((v-.53)*2));c=mix(c,lemon,.42*ga((x-660)/186)*v);
F m=cloud(x*.003+5,y*.008+3),k=sm((m-.46)*8);
c=mix(c,mix(rgb(0x7e9abd),rgb(0xffedcb),v*.81+randf()*.16),k*.89);
F a=.21*sin(.008*x+.017*y)+.14*(randf()-.5);
brush(x,y,x+23+randf()*48,y+46*a,4+randf()*25,c*(.82+.3*randf()));}
for(int i=0;i<600;i++){
F a=randf()*pi*2,r=randf()*135;
brush(670+r*cos(a),180+r*sin(a),670+r*cos(a+.37),180+r*sin(a+.37),3+randf()*12,mix(cream*1.35,lemon,sat(r/110)*randf()));}
daub(670,180,49,cream*1.5);
for(int k=0;k<3;k++)for(int i=-318;i<1250;i+=3){
F y=288-109*noise(i*.005,7+k*2.5)-28*noise(i*.022,k)+35*k+29*ga((i-671)/240);
C c=mix(rgb(0x7c7998),rgb(0x1b506b),k*.43)+rose*(.24*ga((i-680)/160));
brush(i,y,i-20-randf()*48,y+90,8+randf()*10,c*(.84+randf()*.32));}
for(int i=0;i<7050;i++){
F x=randf()*1590-330,y=317+randf()*250;
F f=ga((x-669)/(46+randf()*84));
C c=mix(sea,navy,(y-310)/313)+sky*(randf()*.33);
if(randf()<.34)c=mix(c,jade,.6);
if(randf()<f*.94)c=mix(rose,cream,randf());
if(randf()<.045)c=cream;
brush(x,y,x+randf()*58+9,y+randf()*4-2,2+randf()*11,c*(.74+.44*randf()));}
for(int k=0;k<4;k++)for(int i=0;i<67;i++){
F x=i*22-257+randf()*18,y=328+k*32+26*sin(x*.013)+randf()*16;
if(x>327+29*k&&x<869-28*k)continue;
F w=20+randf()*39,h=35+randf()*68;
if(i%13==0&&k==0)h*=1.42;
C c=mix(cream,rose,.61*randf())*(.66+.37*randf());
brush(x,y-h,x,y,w,c);brush(x-w*.43,y-h,x-w*.43,y,w*.36,mix(navy,umber,randf()));
for(int q=0;q<6;q++){F a=q*.13;brush(x-w*.64*(1-a),y-h-11*a,x+w*.61*(1-a),y-h-10*a,5,mix(umber,rose,randf()));}
brush(x-8,y-h-16,x-8,y-h-6,5,navy);
for(int n=0;n<h/21-1;n++)for(int e:{-1,1}){F yy=y-h+10+n*17;
brush(x+e*w*.17,yy,x+e*w*.17,yy+8,6,navy);
if(randf()<.39)brush(x+e*w*.17,yy,x+e*w*.17,yy+7,3,lemon);}}
for(int k=0;k<22;k++){F x=randf()*294+79,y=376+randf()*75,h=66+randf()*132;
for(int i=0;i<54;i++){F u=randf(),b=x+(randf()-.5)*26*(1-u);
brush(b,y-h*u,b+3,y-h*u-25,5+randf()*14,mix(navy,teal,randf())*(.7+.52*randf()));}}
for(int i=0;i<9000;i++){
F x=randf()*1590-330,y=415+randf()*180+16*sin(x*.008);
F a=noise(x*.012,y*.06);
C c=mix(teal,jade,randf());if(randf()<.72)c=mix(c,mix(lemon,ochre,randf()),a*1.1);
brush(x,y,x+randf()*23,y-randf()*18,4+randf()*19,c*(.69+.45*randf()));}
}
#include "painter.h"
void kite(F x,F y,F z,F angle){
F sn=sin(angle),cs=cos(angle);
auto L=[&](F a,F b,F u,F v,F w,C c){brush(x+z*(a*cs-b*sn),y+z*(a*sn+b*cs),x+z*(u*cs-v*sn),y+z*(u*sn+v*cs),w*z,c);};
for(int i=0;i<56;i++){
F u=i/55.f,xx=sin(u*10-t*5)*12*u-56*u,yy=44+82*u;
L(xx,yy,xx-1,yy+2,2.1,red);
if(i%13==7){L(xx-6,yy-3,xx,yy,4,rose);L(xx,yy,xx+6,yy+3,4,lemon);}}
for(int i=-34;i<=44;i+=2){
F w=i<-7?(i+34)*1.15:(44-i)*.61;
L(-w,i,0,i,3.6,red*(1+.12*randf()));L(0,i,w,i,3.6,(i<-7?rose:rgb(0xac0d24))*(.91+.2*randf()));}
L(0,-34,-31,-7,1.6,cream);L(-31,-7,0,44,1.4,rose);L(0,-34,0,44,1.15,lemon);L(-31,-7,31,-7,1.2,cream);
}
void frame(){
if(art.data.empty()){make();view.init(W,H);}
F storm=sm((t-5)/4)*(1-sm((t-13)/5)),x=0,y=0,z=1,cx,cy,ang=-.33;
F gx=306,gy=423,bx=755,by=420,walk=0;
if(t<10){
F u=sm(t/6.2);z=2.68-1.63*u+.23*storm;cx=379+70*u;cy=337-114*u;
x=373+203*u+23*sin(2*t)*u;y=299-212*u+27*sin(3*t)*u;
ang=-.41+.29*sin(t*3)+storm*.35*sin(7*t);}
else if(t<19){
F u=(t-10)/9;z=1.49-.38*u;cx=445+330*u;cy=120+146*u;
x=cx-117+228*u+35*sin(t*2.2);y=cy+56*cos(t*1.83);ang=-.63+.54*sin(t*3.3);}
else if(t<25){
F u=sm((t-19)/4.4);z=1.16+1.97*u;cx=615+103*u;cy=240+106*u;
x=502+214*u+27*sin(t*3)*(1-u);y=105+229*u+31*sin(t*2.7)*(1-u);ang=.2-.35*u;
// A short deceleration into the supporting palm, then a damped return.
F dip=accent(23.44,.23),contact=easeAt(22.7,.6);
x-=3*contact-2.5*dip;y+=5.2*dip-1.65*accent(23.86,.3);
ang+=.134*rebound(23.18,8.6);}
else{
F u=sm((t-25)/4.4),v=sm((t-29.4)/4.6);
gx=307+164*u;bx=755-182*u;walk=sin(u*pi);cx=519+49*v;cy=359-143*v;z=1.56+1.38*sm((t-25)/4)-2.01*sm((t-29.35)/3.27);
x=bx-42-9*sm((t-28.15)/1.22)+94*v+39*v*sin(2*t);y=334-254*v+18*v*sin(2*t);ang=-.15-.18*v+.103*sin(3*t)*easeAt(25,.9);
F stride=walk*sin((755-bx)*.071-.53);
x+=stride*1.42+1.8*accent(28.2,.2);
y+=stride*1.6+3.6*accent(28.84,.28)-5.2*accent(29.78,.34);
ang+=.064*stride-.105*accent(29.84,.32);}
F sc=W/960.f*z;
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
F u=(i-W*.5f)/sc+cx,v=(j-H*.5f)/sc+cy;
int a=clamp(int(2*u+580),0,art.w-1),b=clamp(int(2*v+530),0,art.h-1);
auto p=art.data[b*art.w+a];F d=ga((u-654)/325);
p.c=mix(p.c,C{.38,.51,.71}*(p.c.r*.3+p.c.g*.36+p.c.b*.34),storm*.92);
p.c=p.c*(1-.22*storm)+cream*(.073*d*sm((t-15)/7));
view.data[j*W+i]=p;}
studio(view,sc,W*.5-cx*sc,H*.5-cy*sc);seed=251;
for(int i=0;i<10;i++){F ax=1140-fmod(69*t+113*i,1300.),ay=106+sin(t+i)*24+102*randf(),r=6+13*randf();
for(int e:{-1,1}){F fy=ay-8*sin(4*t+i);brush(ax,ay,ax+r*e*.53,fy,2.8,cream);brush(ax+r*e*.53,fy,ax+r*e,fy+3,1.8,cream);}}
kx15=x;ky15=y;ka15=ang;if(t<10||t>=19){begin();tr(cx*(1-z)+480-cx,cy*(1-z)+270-cy,z);
if(t<10||t>=25)figure(gx,gy,1,1,true,t<10?1-.71*sm((t-8.65)/1.35):sm((t-27.86)/1.49),walk);
seed=540;if(t>=19)figure(bx,by,.97,-1,false,sm((t-20)/2.7)*(1-sm((t-29.65)/1.23)),walk);
if(t>=19)farThumb();pigment();}
if(t<9.6||t>29.2){
F a=lineX,b=lineY,cut=t<10?sm((t-8.55)/.63):0;
for(int i=0;i<100;i++){
F u=i*.01;if(u>.29-cut*.17&&u<.29+cut*.73)continue;
F dy=sin(pi*u)*((t<10?15-11*easeAt(.86,1.03)+7*accent(3.39,.64)-3*accent(7.83,.68):6-4*accent(30.24,.57)+4*accent(31.25,.81))+56*cut);brush(a+(x-a)*u,b+(y-b)*u+dy,a+(x-a)*(u+.012),b+(y-b)*(u+.012)+dy,.98,cream);}}
F size=t<10?.94:t<19?1.67-.48*sm((t-10)/9):t<25?1-.35*sm((t-19)/4):.65+.31*sm((t-29.4)/4);
seed=2346;kite(x,y,size,ang);
if(t>=19){begin();tr(480-cx*z,270-cy*z,z);leftGrip();pigment();}
seed=1738;
for(int i=0;i<860;i++){
F xx=-160+randf()*1300,yy=481+randf()*114,dx=11*sin(t*2+xx*.051)+storm*26,h=20+randf()*45;
brush(xx,yy,xx+dx,yy-h,5+randf()*6,mix(navy,jade,randf()));
if(i%3==0){daub(xx+dx,yy-h,3+randf()*6,i%5?mix(rose,red,randf()):cream);daub(xx+dx,yy-h,2,lemon);}}
if(storm>0)for(int i=0;i<int(465*storm);i++){
F xx=fmod(1500*randf()+t*320,1520.f)-240,yy=fmod(900*randf()+t*590,900.f)-283;
brush(xx,yy,xx+8,yy+14,1.14,sky*.7+cream*.22);}
#pragma omp parallel for
for(int j=0;j<H;j++)for(int i=0;i<W;i++){
int k=j*W+i;auto p=view.data[k];
F l=view.data[max(0,k-1)].z-view.data[min(W*H-1,k+1)].z;
F v=view.data[max(0,k-W)].z-view.data[min(W*H-1,k+W)].z;
F light=.86*l+1.22*v;
F grain=(hash1(k)-.5)*.037+.009*sin(i*2.91)*sin(j*2.71);
F glow=storm*(ga((t-8.53)*21)+.35*ga((t-8.78)*19));
pix[k]=p.c*((.982+.37*light)*(1-.115*sq(2.f*i/W-1)-.094*sq(2.f*j/H-1)))+cream*(grain+.21*sq(sat(light))+.42*glow);}
}
