#include<bits/stdc++.h>
using namespace std;
using F=float;
constexpr F pi=3.14159265f;
F sat(F a){return min(1.f,max(0.f,a));}
F sm(F a){a=sat(a);return a*a*(3-2*a);}
F sq(F a){return a*a;}
F ga(F x){return 1/(1+x*x);}
F hash1(unsigned i){i^=i>>16;i*=0x7feb352du;i^=i>>15;i*=0x846ca68bu;i^=i>>16;return i/4294967296.f;}
struct C{F r,g,b;C operator+(C c)const{return {r+c.r,g+c.g,b+c.b};} C operator*(F f)const{return {r*f,g*f,b*f};} C operator*(C c)const{return {r*c.r,g*c.g,b*c.b};}};
C mix(C a,C b,F x){return a*(1-x)+b*x;}
const C white{1,1,1},gold{1,.54,.19},cyan{.3,.78,1};
F duration=36;int W,H;F t;vector<C> pix;vector<unsigned char> out;
void frame();
int main(int argc,char**argv){
if(argc>4)duration=atoi(argv[4]);W=atoi(argv[1]);H=W*9/16;pix.resize(W*H);out.resize(W*H*3);
for(int f=atoi(argv[2]);f<atoi(argv[3]);f++){
t=f/24.f;frame();
F fade=min(sm((t+.16)/.5),sm((duration-t)/.64));
#pragma omp parallel for
for(int i=0;i<W*H;i++){
C a=pix[i]*fade;F n=3*(hash1(i+f*574123)-.5);
auto ton=[&](F v){v=max(0.f,v);return min(255.f,max(0.f,255*(v<.74?v:1-.0676f/(v-.48f))+n));};
out[3*i]=ton(a.r);out[3*i+1]=ton(a.g);out[3*i+2]=ton(a.b);}
fwrite(out.data(),1,out.size(),stdout);if(f%48==0)cerr<<f<<endl;}}
F easeAt(F when,F seconds){return sm((t-when)/seconds);}
F accent(F when,F width){return expf(-sq((t-when)/width));}
F rebound(F when,F rate){F q=max(t-when,0.f)*rate;return sinf(q)*expf(-.55*q);}
