void portrait(bool sun,F worry){
C light=sun?hexC(0xffdf93):hexC(0xf09f51),mid=sun?hexC(0xf59455):hexC(0xb95631),low=sun?hexC(0xaf4030):hexC(0x632332);
C base=sun?hexC(0x832020):hexC(0x251434);
color(low);box(-8,3,13,18);color(base);ellipse(-3,-2,16,17);
color(mid);M(-9,-6);Q(-4,-16,8,-18,13,-10);D(14,-4);D(sun?17:18,1);D(14,2);Q(15,14,9,16,-4,8);fillp();
color(light);M(6,-10);D(13,-9);D(14,-3);D(sun?17:18,1);D(12,1);D(14,5);D(10,6);D(12,10);D(8,12);D(3,9);D(10,7);D(4,2);D(11,1);fillp();
color(low);seg(13,2,15,2,.85);bez(9,5-worry*-2,11,6,12,6,14,5.4,1);
color(sun?vermilion:low,.7);seg(2,4,7,3,2.86);
color(base);seg(6,-6-worry,11,-6,sun?1:1.85);bez(5,-2,7,-3,10,-3,12,-2,1);
if(abs(remainder(t+sun*.62,3.13))>.079){ellipse(10,-1.9,1.2,1.65);color(bone);circ(10.4,-2.7,.47);}
color(base);M(-17,-8);D(7,-12);D(2,-6);D(-1,-4);D(-4,6);D(-14,10);fillp();
color(mid);ellipse(-5,2,3,4);color(low);seg(-6,1,-5,3,1.4);
if(sun){
for(int i=0;i<12;i++){color(i%3?shade:rim);bez(-12+i,-10,-20+i,-5,-16,3,-19+i,9+4*sin(i),1.35);}
color(hexC(0xbe5521));M(-17,-10);D(-14,-22);Q(-9,-25,6,-26,12,-22);D(17,-10);fillp();
for(int i=0;i<10;i++){color(i%3?rim:lemon);seg(-12+2.6*i,-21-2*sin(i*.3),-15+i*3,-13,3);}
color(maroon);seg(-15,-14,14,-15,4);color(ochre);ellipse(-1,-10,28,3.6);
color(lemon);bez(-28,-10,-14,-14,19,-13,26,-10,2.3);color(bone);seg(4,-13,22,-12,1.1);
for(int i=0;i<6;i++){color(low);circ(5+i,2+i%2,.4);}
}else{
for(int i=0;i<39;i++){F a=i*2.4,r=sqrtf(i/38.f),x=-5+16*r*cos(a),y=-12+11*r*sin(a)-.26*x;F w=4.1+1.27*sin(i*4);
color(i%3?base:hexC(0x392041));circ(x,y,w);color(i%4?strand:shade);bez(x-w*.82,y,x-w,y-w,x,y-w,x+w*.55,y-w*.7,1.34);}
color(rim);seg(8,-19,11,-16,1.25);seg(11,-15,13,-13,1.4);}
}
F kiteWristX,kiteWristY,kiteHandAngle,closeGrip;
void pinch(F x,F y,F angle,bool sun,F grip){
save();tr(x,y,1,angle);
C a=sun?hexC(0xffaf68):hexC(0xbd5e37),b=sun?hexC(0xac4829):hexC(0x682036),c=sun?hexC(0xffdd8d):hexC(0xffac56);
if(sun&&grip>0){
// Near hand seen from the back. Thumb opposes the fingers beyond the spindle.
F squeeze=accent(1.89,.37)+accent(4.33,.41)+accent(7.95,.52)+accent(30.24,.49);
color(b);bez(-2,-2,-5,-4,-4.6,-10,-2.5,-11,2.8);
color(a);bez(-3,-3,-4.9,-5,-4.1,-10,-2.4,-10.8,1.91);
color(c);seg(-3.75,-9,-2.35,-11,.86);
color(strand);seg(-9,-8,6.7,-8,3.2);
color(ochre);seg(-8,-8.7,6,-8.7,1.36);
for(float h:{-9.f,-5.f,6.2f}){
color(umber);seg(h,-11,h,-5,1.45);color(ochre);seg(h-.3,-10.9,h-.3,-6,.75);}
color(cream);seg(-7.8,-8,-6.1,-8,4.4);color(rim);seg(-7.8,-6.8,-5.9,-6.8,1.12);
color(b);M(-2.78,1);D(-3.71,-5);D(-3.32,-9);D(3.91,-8);D(4.04,-4);D(2.32,1);fillp();
color(a);M(-2.64,.44);D(-3.43,-6);D(-2.77,-9);D(3.27,-7.43);D(3.6,-4.61);D(1.38,.16);fillp();
color(c);bez(-2.4,-.31,-2.63,-2,-3.08,-4.5,-2.3,-6.7,1.13);
for(int i=3;i>=0;i--){
F u=-2.55+1.82*i,v=-10.35+(i==1?-.48:i==2?.15:i==3?1.52:0)+.28*squeeze-.27*accent(8.92+i*.039,.16);
color(b);bez(u+.37,-5.62+i*.27,u+.81,-7,u+.79,v+.6,u+.41,v+.12,1.61);
color(a);bez(u,-4.88+.28*i,u+.5,-6.8,u+.38,v+.09,u-.24,v,i==3?1.56:1.99);
color(c);bez(u-.39,v+.21,u-.02,v+.17,u+.06,v+.7,u-.06,v+1.23,.97);}
color(rim);seg(-1.35,-5.61,-.61,-2.45,.72);
}else{
F g=grip<0?0:closeGrip;
F cup=grip<0?-grip-1:0;
F fan=grip<0?cup*.42:accent(22.84,.47)+.69*accent(29.92,.27);
F stretch=grip<0?cup:sm((t-21.35)/1.46)*(1-sm((t-30.05)/.78));
color(b);M(-2.6,.6);Q(-3.8,-2,-4,-6,-3,-8);D(3.2,-7.1);Q(4,-4,3.8,-2,2,.4);fillp();
color(a);M(-2.4,.3);D(-3.3,-5.3);Q(-3.2,-9,2,-8,3,-6);D(2.6,-2);D(1,.2);fillp();
for(int j=3;j>=0;j--){
 F u=-2.47+1.65*j;
 F curl=grip<0?0:sm((t-23.02+.026*j)/.3)*(1-sm((t-29.57-.045*j)/.29));
 F tip=u*(.84+.25*fan)+1.14*(1-stretch)+.92*curl-.72*cup;
 F len=10.5+stretch*2.16-1.97*curl-(j==0?.26:j==1?0:j==2?.83:2.18);
 F w=j==3?1.42:1.84;
 color(b);bez(u+.18,-6,u+.65,-8,tip+.67,-len+1,tip+.26,-len+.23,w+.22);
 color(a);bez(u,-5,u+.26,-8,tip-.12,-len+1,tip,-len,w);
 color(c,.78);seg(tip-.22,-len+.22,tip-.28,-len+.91,.8);}
color(c,.75);bez(-2.14,-1,-2.86,-3,-2.71,-4,-2.31,-5,.94);
if(grip<0){
 F tx=-3.67-cup*1.27,ty=-7.25-cup*.97;
 color(b);bez(-1,-2,-4,-3,tx-.47,-6,tx,ty,2.76);
 color(a);bez(-1,-2,-3.9,-4,tx,-6,tx,ty,2.29);
 color(c);seg(tx-.12,ty,tx-.17,ty+1.3,1.05);}
}
back();}
void farThumb(){
save();tr(kiteWristX,kiteWristY,.97,kiteHandAngle);
F g=closeGrip,spread=accent(22.72,.38)+accent(29.93,.27);
F x=3.93+1.12*spread-3.19*g,y=-7.3-2.16*g;
color(hexC(0x632332));bez(.78,-1.35,3.69,-3.34,x+.94,y+1,x,y,3.16);
color(hexC(0xb55630));bez(.8,-1.68,3.56,-3.2,x+.55,y+.92,x,y,2.46);
color(hexC(0xffac56));seg(x+.52,y+.94,x+.19,y,.88);
back();}
void leftGrip(){
save();tr(kiteWristX,kiteWristY,.97,kiteHandAngle);
C low=hexC(0x652232),mid=hexC(0xc06035),hi=hexC(0xffad58);
F g=closeGrip,open=easeAt(21.42,1.21)*(1-easeAt(30.02,.79));
color(low);M(-2.64,.28);Q(-3.03,-1,-4.09,-5.91,-3.12,-7.08);Q(-1,-8.4,2.52,-8.4,3.51,-6.7);D(3.68,-4);D(2.1,.07);fillp();
color(mid);M(-2.25,0);D(-3.17,-5.74);Q(-2.34,-7.2,2.05,-7.61,3.12,-6.2);D(3.22,-3.97);D(1.56,-.28);fillp();
for(int i=3;i>=0;i--){
F u=2.42-1.61*i, curl=easeAt(23.03-.029*i,.31)*(1-easeAt(29.61-.047*i,.25));
F v=u*(.86+.29*open-.28*curl)-.92*(1-open)-1.29*curl;
F len=10.06+2.6*open-1.28*curl-(i==0?.31:i==1?0:i==2?.89:2.43);
F w=i==3?1.47:1.91;
color(low);bez(u-.23,-5.95,u-.6,-8,v-.44,-len+.83,v-.3,-len,w+.32);
color(mid);bez(u,-5.13,u+.06,-8,v+.18,-len+.62,v,-len,w);
color(hi,.87);bez(u+.34,-6.73,u+.43,-7.95,v+.32,-len+1.22,v+.07,-len+.34,.78);
color(hexC(0xffc17b));seg(v,-len+.17,v+.07,-len+.79,.8);}
color(hi,.82);bez(1.13,-1.13,1.77,-2,2.42,-4.64,2.51,-5.86,1);
color(hi,.43);seg(-.84,-2.9,-1.12,-5.4,.87);
back();}
