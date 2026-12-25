#include "pen.h"
C hexC(int n){return C{float(n>>16),float(n>>8&255),float(n&255)}*(1.f/255);}
C shadow=hexC(0x131329),suit=hexC(0x252943),indigo=hexC(0x394465),scarlet=hexC(0xe42932),vermilion=hexC(0xff5543),maroon=hexC(0x8b1532),bone=hexC(0xffebc8),rim=hexC(0xffbb69),face=hexC(0xf6ab77),warmface=hexC(0xffce91),shade=hexC(0xc46552),hair=hexC(0x281324),strand=hexC(0x61313c);
void bez(F x,F y,F a,F b,F h,F k,F i,F j,F w){M(x,y);Q(a,b,h,k,i,j);stroke(w);}
void profile(bool adult,F happy,F shut,F tilt,int style){
save();tr(0,0,1,tilt);
F blink=max(shut,sm((.102-abs(remainder(t+style*.83,3.66)))/.063));
color(hair);ellipse(-2,-2,17,17);
if(!adult&&style!=3){
for(int i=0;i<9;i++){
F x=-16+1.4*sin(t*5+i*.45)-i*1.44,y=1+2*i+2*sin(t*4-i*.41);
color(i%2?hair:strand);ellipse(x,y,6-i*.28,5-i*.22);}
color(scarlet);seg(-29,16,-25,19,2.9);}
color(shade);M(-6,3);D(6,5);D(6,19);D(-6,19);fillp();
color(face);M(-10,2);Q(-12,-15,0,-19,13,-12);D(14,-5);Q(13,-2,15,0,17,1);Q(19,3,16,3,15,3.6);D(14.7,6);Q(14,10,13,13,10,13);Q(3,13,-6,10,-10,2);fillp();
color(warmface);M(2,-12);D(12,-11);D(13.5,-5);Q(13,-2,15,0,17.4,1.8);D(13,2.8);Q(14,11,11,15,2,10);D(6,5);D(1,0);fillp();
color(shade,.55);ellipse(5,4,4,2);color(shade);bez(13,2,14,3,16,3,17,2.4,.64);
color(hair);bez(4,-6-happy,7,-8-happy,10,-8,12,-6,adult?1.94:1.16);
if(blink<.88){F h=(1-blink)*(adult?2.35:3.05);color(bone);ellipse(8.6,-1.8,3.3,h);
color(hair);ellipse(9.84,-1.9,1.9,h);color(white);circ(10.6,-2.74,.66);}
color(hair);bez(5,-2.2,6,-6+5*blink,11,-5+5*blink,12,-2,.93);
color(maroon);bez(8.7,6.41-1.3*happy,10.1,7.1+happy,12.2,7.4,14.42,6.14,1);
if(happy>.55){color(bone);seg(11,6.56,13.45,6.23,.68);}
color(hair);M(-16,-8);D(8,-15);Q(5,-10,1,-8,-3,-7);D(-5,3);D(-8,5);D(-12,10);Q(-21,8,-19,-4,-16,-8);fillp();
color(strand);bez(-14,-2,-10,-10,-3,-9,3,-12,1.4);
color(face);ellipse(-6,2,3.3,4.3);color(shade);bez(-8,1,-7,-1,-5,0,-5,3,1);
if(adult){
color(hair,.66);M(-4,4);Q(2,11,8,11,14,8);Q(13.8,16,6,15,-3,9);fillp();
color(suit);box(-18,-16,34,7);M(0,-12);Q(26,-13,27,-9,19,-8);D(3,-9);fillp();
color(bone);M(-18,-15);Q(-35,-30,-11,-32,12,-26);Q(23,-24,19,-18,15,-15);fillp();
color(hexC(0xceb798));M(-18,-15);D(-24,-23);Q(-17,-18,-6,-17,13,-16);fillp();
color(rim);seg(-16,-14,13,-14,.94);circ(8,-12,1.65);}
else if(style==1){
color(maroon);M(-19,-6);Q(-27,-31,9,-32,16,-11);fillp();
color(scarlet);M(-15,-11);Q(-17,-28,10,-30,16,-11);fillp();
color(vermilion);bez(1,-25,11,-24,14,-17,16,-12,1.6);
for(int i=0;i<7;i++){color(maroon,.56);bez(-16+i*5,-10,-16+i*4,-16,-14+i*4,-20,-10+i*2,-23,.88);}
color(maroon);seg(-20,-7,15,-11,6.5);color(scarlet);seg(-19,-8,15,-12,4.5);color(vermilion);seg(-17,-9,15,-13,1);
color(scarlet);circ(-10,-26,5.4);color(vermilion);circ(-8,-28,2.7);}
else if(style==2){
color(hexC(0xd38a26));M(-16,-10);D(-15,-20);Q(-4,-25,9,-25,14,-19);D(17,-10);fillp();
color(rim);bez(-12,-21,-8,-22,6,-24,13,-20,2.9);color(maroon);seg(-15,-12,14,-14,4);
color(hexC(0xffc349));ellipse(0,-10,27,3.1);color(bone);bez(-26,-9,-16,-12,17,-14,26,-10,1.04);}
else{color(scarlet);M(-19,-9);Q(-19,-26,11,-28,16,-12);fillp();color(vermilion);bez(0,-22,10,-23,14,-17,15,-13,2);
color(maroon);seg(-17,-9,22,-12,4);color(scarlet);seg(4,-12,23,-13,2.2);}
back();}
void palm(F x,F y,F a,F spread,F s=1){
save();tr(x,y,s,a);color(shade);ellipse(0,-2,4.2,5.2);color(face);ellipse(.65,-3,3.92,5);
for(int i=0;i<4;i++){F u=(i-1.5)*1.78;seg(u,-5,u*(1+spread*.57),-7-(4.5-abs(u)*.96)*spread,1.83);}
seg(2,-2,5.7,-5.5,2.35);color(rim);seg(2.7,-3,5.7,-5.5,.72);back();}
void sleeve(F x,F y,F ex,F ey,F wx,F wy,C c,F w,bool stripe=false){
color(c*.67);seg(x,y,ex,ey,w+1.3);seg(ex,ey,wx,wy,w*.84+1.3);
color(c);seg(x,y,ex,ey,w);seg(ex,ey,wx,wy,w*.84);color(bone,.29);
seg(x,y-w*.31,ex,ey-w*.31,1.15);
save();tr(wx,wy,1,atan2(wy-ey,wx-ex));color(c*.68);box(-3,-w*.435,5,.87*w);
color(stripe?bone:rim);box(-1,-w*.435,.94,.87*w);if(stripe)box(-3.5,-w*.435,.94,.87*w);back();}
void shoes(F x,F y,F bend,F s,C c){
save();tr(x,y,s,bend);color(shadow);M(-5,-9);D(4,-9);D(6,-6);Q(16,-4,13,0,11,0);D(-5,0);fillp();
color(c);seg(-4,-2,11,-2,1.8);color(bone,.62);seg(6,-5,9,-4,1);back();}
void steps(F phase,F run,F top,C c){
for(int k:{1,-1}){
F stride=sin(phase)*run*k,up=max(0.f,k*cosf(phase))*run;
F foot=6*k+stride*19-8*up,knee=foot*.53+up*12,fy=-4-16*up;
color(c*(k==1?.72:1));seg(5*k,top,knee,-22-6*up,10);
seg(knee,-22-6*up,foot,fy,8);color(hexC(0x9c5541));seg(foot,fy-5,foot,fy,10);
shoes(foot,fy+4,up*.74,.88,hexC(0xb57351));}}
