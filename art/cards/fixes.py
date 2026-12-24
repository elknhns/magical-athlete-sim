"""Drawing repairs per racer, in pixels of the original image.

  SKY     boxes in which blue gaps between shapes are sky too
  NOT_SKY boxes in which light blue is part of the drawing (racers 27 and up,
          where blue is taken for sky everywhere else)
  GAP     boxes in which any bluish spot is a gap (pale or dark leftovers)
  FILL    points in clouds that came out empty
  KEEP    boxes in which orange is part of the drawing, not ground
  THIN    how far the ink is thinned: a default, then (box, amount) for parts
          of the scene. Small things need more of their ink than a big figure.
  HALO    boxes with a blue glow around black shapes
  LINES   missing outlines: (points, half width)
"""
import math

INK=(10,10,10)
SKY={16:[(700,700,790,810)],17:[(0,830,260,965),(800,830,1024,965),(690,190,830,520)],18:[(240,770,450,935),(890,900,930,935)],
     21:[(985,560,1024,790)],22:[(400,285,485,365)],24:[(440,690,525,775),(560,765,625,794)]}
NOT_SKY={30:[(400,440,655,640)],34:[(425,300,515,395),(565,455,630,605)],35:[(95,455,240,530)],37:[(820,870,935,950)],38:[(390,640,490,715)]}
GAP={28:[(60,600,180,700)],32:[(0,660,190,860)],33:[(50,812,90,859)],37:[(290,60,480,275)]}
FILL={32:[(40,560)],38:[(26,620)]}
KEEP={37:[(215,1010,410,1125),(530,1010,730,1125)],16:[(60,955,135,1025),(185,955,280,1025)],21:[(365,885,515,995)]}
THIN={37:(0,[]),16:(2,[((0,480,180,770),1),((60,610,300,1030),1),((300,610,340,850),1),((660,560,1024,900),1)]),
      17:(1,[]),25:(1,[]),
      18:(2,[((760,640,1024,945),1),((0,450,125,945),1),((590,300,1000,750),1)]),
      20:(2,[((0,410,195,860),1),((715,480,1024,860),1),((880,420,1024,600),1)]),
      21:(2,[((0,380,180,890),1),((750,590,1024,830),1),((850,380,1024,590),1)]),
      22:(2,[((385,330,485,450),0),((280,290,490,470),1),((0,480,200,860),1),((0,860,115,960),1),((790,520,1024,960),1),((700,600,1024,900),1)]),
      24:(2,[((0,430,300,900),1),((300,580,470,850),1),((690,120,900,340),1),((900,440,1024,660),1),((680,600,1024,760),1),((730,760,1024,870),1)])}
HALO={17:[(752,232,788,268)],22:[(265,285,490,475)],24:[(560,100,720,420)]}
LINES={32:[([(156,626),(161,645),(155,671)],5),([(-9,671),(16,671)],5),([(60,671),(96,671)],5),([(130,671),(155,671)],5)],
       38:[([(135,757),(116,767)],5),([(-9,768),(26,766)],5)],
       16:[([(664,672),(681,692)],4),([(824,697),(806,706)],4)],
       18:[([(405,934),(436,934)],4),([(484,934),(585,934)],4)],
       20:[([(134+79*math.cos(math.radians(a)),717+79*math.sin(math.radians(a))) for a in range(-186,8,3)],4),
           ([(-9,750),(60,729),(105,713),(133,708),(165,713),(213,731),(350,780)],4),([(474,816),(556,842)],4),
           ([(72,850),(148,850)],4),([(746,848),(816,848)],4)],
       21:[([(-9,797),(48,797)],5),([(194,797),(250,797)],5),
           ([(828+79*math.cos(math.radians(a)),688+79*math.sin(math.radians(a))) for a in range(-193,-25,3)],4)],
       22:[([(205,879),(365,879)],6),([(96,879),(110,879)],4),([(690,879),(785,879)],4),([(939,879),(973,879)],4),([(985,879),(1033,879)],4)]}

box=lambda bs,x,y: any(a<=x<c and b<=y<d for a,b,c,d in bs)
def thin(n):
    d,parts=THIN.get(n,(2,[]))
    return lambda x,y: next((r for (a,b,c,e),r in parts if a<=x<c and b<=y<e),d)

class Pen:
    def __init__(s,px,w,h): s.px,s.w,s.h=px,w,h
    def put(s,x,y,col,c):
        if c<=0 or not(0<=x<s.w and 0<=y<s.h): return
        i=y*s.w+x; p=s.px[i]; a=p[3]/255; t=c+a*(1-c)
        s.px[i]=bytes(round((col[k]*c+p[k]*a*(1-c))/t) for k in range(3))+bytes([round(t*255)])
    def line(s,pts,r,col=INK):
        x0,x1=min(p[0] for p in pts)-r-1,max(p[0] for p in pts)+r+1; y0,y1=min(p[1] for p in pts)-r-1,max(p[1] for p in pts)+r+1
        for y in range(int(y0),int(y1)+1):
            for x in range(int(x0),int(x1)+1):
                d=9e9
                for (a,b),(c,e) in zip(pts,pts[1:]):
                    u,v=c-a,e-b; t=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v or 1))); d=min(d,math.hypot(x-a-t*u,y-b-t*v))
                s.put(x,y,col,min(1,r+.5-d))
    def shape(s,pts,col,r=4.5):
        for y in range(int(min(p[1] for p in pts)),int(max(p[1] for p in pts))+1):
            xs=sorted(a+(y-b)*(c-a)/(e-b) for (a,b),(c,e) in zip(pts,pts[1:]+pts[:1]) if (b>y)!=(e>y))
            for a,b in zip(xs[::2],xs[1::2]):
                for x in range(math.ceil(a),int(b)+1): s.put(x,y,col,1)
        if r: s.line(pts+pts[:1],r)

def table(px,w,h,hz):
    """Eris: the overturned table, with its legs on the underside."""
    P=Pen(px,w,h); purple=px[680*w+765]
    for y in range(600,853):
        for x in range(755,w):
            if x<795 and y<700 or x>=900 and y<646: continue
            px[y*w+x]=b'\0\0\0\0' if y<hz else b'\xec\x7c\x34\xff'
    P.line([(740,hz),(w+9,hz)],4)
    ring=lambda cx,cy,r,a,b: [(cx+r*math.cos(math.radians(t)),cy+r*math.sin(math.radians(t))) for t in range(a,b+1,5)]
    P.shape([(745,hz-4),(745,697)]+ring(800,712,36,-150,20)+ring(838,752,30,-70,60)+[(850,hz-4)],purple,0)
    P.line(ring(800,712,36,-125,0)+ring(838,752,30,-60,75),4)
    a=math.radians(14); u=(math.cos(a),math.sin(a)); v=(-u[1],u[0])
    at=lambda p,q: (872+p*u[0]+q*v[0],772+p*u[1]+q*v[1])
    el=lambda d,f,t: [at(108*math.cos(math.radians(k)),d+36*math.sin(math.radians(k))) for k in range(f,t,6)]
    wood,dark=(135,84,46),(98,62,36)
    P.shape(el(20,0,181)+el(0,180,361),wood); P.shape(el(0,0,360),dark)
    for p,q in ((-26,-18),(74,-12),(-72,9),(30,18)):
        P.shape([at(p-10,q-100),at(p-6,q-106),at(p+6,q-106),at(p+10,q-100),at(p+10,q),at(p+6,q+4),at(p-6,q+4),at(p-10,q)],wood)

def before(n,px,w,h,hz):
    """Repairs that come before sky and ground are found."""
    for a,b,c,d in HALO.get(n,()):
        for y in range(b,d):
            for x in range(a,c):
                p=px[y*w+x]
                if p[3]>20 and p[2]>p[0]+18 and p[2]>=p[1]-4 and p[1]>=p[0] and max(p[:3])<(115 if n==22 else 180): px[y*w+x]=bytes(INK)+(b'\xff' if p[3]>140 else bytes([p[3]]))
    if n==24: table(px,w,h,hz)
    pen=Pen(px,w,h)
    for pts,r in LINES.get(n,()): pen.line(pts,r)
    for x,y in FILL.get(n,()):
        seen={y*w+x}; st=list(seen)
        while st:
            i=st.pop()
            for j in (i-1 if i%w else i,i+1 if i%w<w-1 else i,i-w,i+w):
                p=px[j]
                if j not in seen and not (p[3]>110 and max(p[:3])<95): seen.add(j); st.append(j)
        assert len(seen)<60000,(n,x,y,len(seen))
        for i in seen: px[i]=b'\xfd\xf9\xf4\xff'
    if n==16:                                    # a sliver of hill seen between the temple's columns
        for y in range(762,793):
            for x in range(750,767):
                p=px[y*w+x]
                if p[2]>110 and p[0]>p[1]: px[y*w+x]=b'\0\0\0\0'
    if n==21:                                    # the broken end of the nose is stone, not sky
        for y in range(335,365):
            for x in range(786,808):
                p=px[y*w+x]
                if p[2]>p[0]+15: px[y*w+x]=bytes((196,134,92))+p[3:] if p[2]>75 else bytes(INK)+p[3:]
