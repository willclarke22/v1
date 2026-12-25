# Independently authored MyWay native-raster technical fixture. No imported media or fonts.
from PIL import Image, ImageDraw
import math
def render(time):
    w,h=1920,1080
    t=max(0,min(4,time));p=t/4;cx=w//2+int(118*math.sin(p*math.tau));cy=h//2+int(52*math.cos(p*math.tau))
    im=Image.new('RGB',(w,h),'#09131e');g=ImageDraw.Draw(im)
    # Layered dark field and softly illuminated concentric instrument rings.
    for i in range(32,0,-1):
        r=i*39;v=32-i;g.ellipse((cx-r,cy-r,cx+r,cy+r),fill=(10+v//2,20+v,30+v*2))
    for i in range(4):
        r=145+i*67;col=['#edc17e','#75cbd8','#6388a6','#5a7594'][i]
        g.ellipse((cx-int(r*1.28),cy-r,cx+int(r*1.28),cy+r),outline=col,width=7-i)
        angle=t*(.48+i*.19)+i*.82
        g.arc((cx-int(r*1.28),cy-r,cx+int(r*1.28),cy+r),math.degrees(angle),math.degrees(angle)+56,fill='#e4f3e3',width=16-i*2)
        x=cx+int(r*1.28*math.cos(angle));y=cy+int(r*math.sin(angle))
        g.ellipse((x-20,y-20,x+20,y+20),fill='#bff2e2',outline='#ffffff',width=3)
    for i in range(112,0,-2):
        v=112-i;g.ellipse((cx-i,cy-i,cx+i,cy+i),fill=(35+v,79+int(v*1.2),91+v))
    for i in range(7):
        a=i*math.tau/7+t*.55;r=72+12*math.sin(t*2+i)
        x=cx+r*math.cos(a);y=cy+r*math.sin(a)
        g.ellipse((x-9,y-9,x+9,y+9),fill='#174b54',outline='#e0eedb',width=2)
    for i in range(16):
        x=120+i*112;r=5
        g.ellipse((x-r,965-r,x+r,965+r),fill='#577987')
        if i==min(15,int(p*16)):g.ellipse((x-17,948,x+17,982),fill='#edc17e')
    g.rectangle((120,1012,1800,1014),fill='#526a7b');g.rectangle((120,1010,120+int(1680*p),1016),fill='#bcf1df')
    return im
