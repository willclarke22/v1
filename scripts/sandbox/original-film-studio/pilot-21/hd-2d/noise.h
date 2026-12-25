F noise(F x,F y){int i=floor(x),j=floor(y);F a=sm(x-i),b=sm(y-j);unsigned m=i+93187u*j;return ((1-a)*hash1(m)+a*hash1(m+1))*(1-b)+((1-a)*hash1(m+93187)+a*hash1(m+93188))*b;}
F cloud(F x,F y){F r=0,a=.52;for(int k=0;k<6;k++){r+=a*noise(x,y);a*=.53;F q=x*1.74-y*1.19;y=y*1.74+x*1.19;x=q;}return r;}
