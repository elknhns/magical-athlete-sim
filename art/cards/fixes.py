"""Drawing repairs per racer, in pixels of the original image.

  SKY     boxes in which blue gaps between shapes are sky too
  NOT_SKY boxes in which light blue is part of the drawing (racers 27 and up,
          where blue is taken for sky everywhere else)
  GAP     boxes in which any bluish spot is a gap (pale or dark leftovers)
  FILL    points in clouds that came out empty, or (x, y, colour) in any shape
          that has to get that colour, such as feet as orange as the ground
  HILL    the colour of the hills, and points in them: every hill is drawn dark green
  GLASS   the colour of a helmet's glass, drawn cream, and the box it is in. Its white shine stays
  GONE    parts taken out of the picture: (what was behind it, corners). The lines
          that ran behind them are drawn again in GONE_LINES or LINES, and clouds
          filled in FILL
  KEEP    boxes in which orange is part of the drawing, not ground. From racer 56
          on, only pure orange and white are taken for ground in them
  THIN    how far the ink is thinned: a default, then (box, amount) for parts
          of the scene. Small things need more of their ink than a big figure.
  EVEN    racers whose lines differ in weight: (half width, darkness). Every line
          darker than this is redrawn at this half width, see ink.py, and a
          figure edge without a line gets one
  MOON    x, y, radius: a lopsided moon drawn again as a circle
  CLEAR   boxes emptied before the lines are redrawn
  PAINT   (colour, corners) of a patch to fill first
  RIM     an eye's outline that the eye repair painted over
  SEAM    boxes in which a red shape has no black line around it
  HALO    boxes with a blue glow around black shapes
  WASH    boxes in which every bluish spot is emptied, however pale; a fifth
          number says how much bluer than red it has to be
  FIGURE  boxes in which nothing at all is ground
  LINES   missing outlines: (points, half width)
  SPRING  springs drawn again: (corners of the area they may cover, ends of the
          top coil, ends of the bottom coil, number of coils)
"""
import math
import ink

INK=(10,10,10)
SKY={16:[(700,700,790,810)],17:[(0,830,260,965),(800,830,1024,965),(690,190,830,520)],18:[(240,770,450,935),(890,900,930,935)],
     21:[(985,560,1024,790)],22:[(400,285,485,365)],24:[(440,690,525,775),(560,765,625,794)]}
NOT_SKY={41:[(740,838,1024,949)],30:[(400,440,655,640)],34:[(425,300,515,395),(565,455,630,605)],35:[(95,455,240,530)],37:[(820,870,935,950)],
         59:[(110,500,290,630)],60:[(512,340,600,420)],63:[(760,770,1024,950)]}
GAP={31:[(425,590,510,680)],28:[(60,600,180,700),(110,580,185,612),(22,528,60,562),(455,320,505,375),(290,280,325,325),(440,500,490,545),(512,388,540,412)],35:[(576,520,624,562)],33:[(50,812,90,859)],37:[(290,60,480,275)]}
LANE=(251,125,26); SKY_=None                     # the ground as generated; empty, so it becomes sky
GONE={65:[(SKY_,[(238,698),(262,697),(275,697),(296,689),(314,675),(331,659),(345,658),(360,666),(376,675),(386,690),(362,774),(238,774)]),   # a spring on top of the foot
          ((72,36,14),[(366,589),(374,593),(352,602),(325,616),(300,634),(281,654),(266,680),(257,672),(262,655),(275,638),(295,622),(325,603)])],   # its sole
      16:[(SKY_,[(45,815),(185,805),(200,710),(225,688),(285,688),(312,728),(340,750),(338,780),(290,785),(284,830),(268,853),(235,866),(190,880),(45,880)]),
          ((123, 96, 172),[(268,853),(285,848),(285,880),(190,882),(235,866)]),(LANE,[(50,886),(300,886),(300,930),(292,960),(290,1030),(60,1030)])],   # a goose
      38:[(SKY_,[(345,556),(400,556),(475,575),(520,610),(516,636),(500,638),(465,644),(430,658),(395,681),(363,706),(350,713),(338,705),(338,640),(345,625)]),
          ((71, 158, 49),[(352,720),(395,688),(430,665),(465,651),(500,645),(523,645),(523,768),(384,776),(368,755),(355,732)])],      # a mouse
      41:[(SKY_,[(30,275),(215,275),(220,325),(192,345),(192,372),(186,386),(166,392),(158,410),(150,450),(30,450)]),
          ((252, 48, 112),[(150,362),(163,366),(176,376),(192,392),(178,402),(168,380)])],                  # a snail holding the tail
      56:[((253, 252, 249),[(60,792),(60,735),(100,724),(167,724),(165,735),(158,752),(170,768),(177,790)]),
          ((119, 98, 171),[(184,733),(230,726),(262,760),(262,787),(177,790),(170,768),(160,752),(172,738)]),
          (LANE,[(28,797),(262,790),(373,790),(373,815),(340,838),(315,858),(316,876),(300,888),(278,905),(258,925),(244,946),(243,962),(28,962)])],   # a hedgehog
      58:[(SKY_,[(18,880),(60,860),(100,870),(140,850),(190,842),(202,850),(203,870),(238,900),(238,960),(222,986),(205,997),(140,1018),(80,1040),(50,1052),(18,1052)]),
          ((133, 99, 193),[(70,1050),(140,1024),(205,1002),(224,996),(224,1068),(70,1068)]),(LANE,[(50,1077),(225,1077),(225,1146),(50,1146)])],            # a pig
      45:[(SKY_,[(100,640),(140,622),(172,592),(238,592),(246,672),(206,735),(196,742),(60,756),(52,742),(50,712),(60,670),(90,657)]),
          ((117,82,170),[(74,756),(100,746),(200,742),(216,758),(212,768),(74,768)])],               # a hedgehog
      46:[(LANE,[(711,923),(980,923),(980,1074),(711,1074)]),
          ((207, 232, 180),[(727,893),(801,893),(803,904),(725,904)])],                                     # a mouse, and a strip of blue sky
      50:[(SKY_,[(0,850),(50,850),(90,790),(130,770),(201,768),(222,752),(262,750),(310,750),(350,830),(350,962),(0,962)]),
          (LANE,[(0,968),(232,968),(232,1006),(0,1006)])],                                           # a frog with a bucket
      53:[((129,97,216),[(861,838),(956,838),(956,870),(861,870)]),(LANE,[(855,872),(1014,875),(1014,1048),(855,1048)]),
          ((216,2,6),[(398,877),(402,870),(412,870),(411,911),(403,907),(396,899),(396,888)])],               # a snail, and ground colour on a shoe
      54:[(SKY_,[(12,830),(26,712),(100,688),(146,688),(150,712),(162,728),(173,736),(173,752),(192,766),(206,840),(206,896),(12,896)]),
          (LANE,[(12,902),(208,902),(208,960),(12,960)])]}                                           # a pig
EYE=(254,231,54)
HILL={26:((112,84,190),[(300,960),(300,935),(720,965),(690,960)]),31:((150,92,170),[(150,855),(300,855),(340,860)]),
      32:((232,104,120),[(30,900),(120,900),(860,900),(720,900),(1000,900)])}
GLASS={26:((205,236,250),(430,90,880,530))}
FILL={31:[(553,325,EYE),(611,278,EYE)],
      32:[(220,510,EYE),(315,475,EYE),(505,446,EYE),(640,440,EYE)],
      58:[(60,820)],53:[(423,877,(243,243,242))],44:[(55,963,(255,166,38)),(78,943,(255,166,38)),(220,977,(255,166,38)),(187,953,(255,166,38))],45:[(40,690)],50:[(60,780)],54:[(60,720)],
      38:[(26,620)],41:[(40,720),(75,800),(200,870),(240,885)]}
KEEP={37:[(215,1010,410,1125),(530,1010,730,1125)],21:[(365,885,515,995)],56:[(240,860,300,962)]}
FIGURE={59:[(150,908,238,962)]}
THIN={37:(0,[]),16:(2,[((0,480,180,770),1),((60,610,300,1030),1),((300,610,340,850),1),((660,560,1024,900),1)]),
      17:(1,[]),25:(1,[]),
      18:(2,[((760,640,1024,945),1),((0,450,125,945),1),((590,300,1000,750),1)]),
      20:(2,[((0,410,195,860),1),((715,480,1024,860),1),((880,420,1024,600),1)]),
      21:(2,[((0,380,180,890),1),((750,590,1024,830),1),((850,380,1024,590),1)]),
      22:(2,[((385,330,485,450),0),((280,290,490,470),1),((0,480,200,860),1),((0,860,115,960),1),((790,520,1024,960),1),((700,600,1024,900),1)]),
      24:(2,[((0,430,300,900),1),((300,580,470,850),1),((690,120,900,340),1),((900,440,1024,660),1),((680,600,1024,760),1),((730,760,1024,870),1)])}
EVEN={28:(2.6,420),34:(2.6,260),35:(2.6,420)}
CLEAR={28:[(573,138,592,150),(161,595,172,604)],34:[(355,293,390,331),(369,322,412,375)],35:[(593,533,603,547),(843,505,851,517)]}
PAINT={41:[((122,111,190),[(738,834),(765,829),(766,846),(740,848)])],
       35:[((197,212,143),[(649,379),(659,390),(664,404),(648,430),(640,420),(641,394)])]}
RIM={28:[(580,154),(588,166),(590,184),(588,202),(580,211)]}
SEAM={28:[(430,155,560,235),(470,225,610,420)]}
MOON={35:(438,750,206)}
HALO={41:[(230,780,740,952)],17:[(752,232,788,268)],22:[(265,285,490,475)],24:[(560,100,720,420)]}
WASH={41:[(230,840,660,949,40),(560,800,730,840,40),(738,812,768,832,40),(370,925,560,949,8)],39:[(0,690,70,865)],41:[(120,810,245,955)],58:[(690,690,715,715)]}
SPRING={65:[([(650,750),(657,742),(668,736),(703,713),(735,693),(741,684),(752,679),(764,686),(835,745),(835,970),(700,970),(640,760)],((664,746),(747,692)),((735,947),(803,917)),6),
            ([(372,580),(350,586),(321,599),(293,615),(273,629),(262,634),(240,634),(200,630),(200,490),(352,490),(352,560)],((347,578),(285,614)),((309,517),(247,553)),5)]}
GONE_LINES={16:[([(300,841),(270,851),(235,864),(195,880)],4.5),([(40,882),(300,882)],4.5)],
       38:[([(345,722),(365,709),(395,686),(430,663),(465,649),(500,643),(525,642)],5),([(372,779),(398,757),(425,745),(455,738),(485,734),(510,735)],5),([(503,708),(511,722),(516,745),(515,770)],5)],
       41:[([(176,404),(173,392),(167,379),(160,369),(150,362)],4),([(192,392),(176,376),(163,366),(150,362)],4)],
       56:[([(179,706),(177,722),(170,738),(158,751)],4.5),([(158,751),(170,762),(178,776),(180,790)],4.5),([(50,792),(280,785)],5)],
       58:[([(210,850),(207,866),(199,884),(186,900),(165,913),(140,921),(100,923),(15,923)],4.5),([(60,1052),(80,1044),(140,1021),(205,999),(225,991)],4.5),([(20,1072),(240,1072)],5)]}
LINES={65:[([(372,583),(350,586),(321,599),(293,615),(273,629),(263,638)],4.5),([(333,655),(343,657)],4.5),([(268,692),(275,693),(293,685),(311,671),(326,656),(334,652)],4.5),([(340,653),(362,662),(380,671)],4.5),
           ([(374,593),(352,602),(325,616),(300,634),(281,654),(267,680)],3),([(744,684),(754,681),(766,675)],5)],45:[([(94,654),(104,668),(107,688),(101,710),(86,729),(68,737),(50,738)],4.5),([(56,762),(66,754),(84,750),(110,747),(140,744),(170,741),(196,742),(212,749),(222,758)],5)],
       50:[([(207,764),(216,786),(219,812),(216,838),(206,860),(188,875),(165,880),(-9,880)],4.5),([(-9,965),(300,965)],4.5)],
       53:[([(838,867),(965,872)],4.5)],
       54:[([(168,722),(177,735),(180,752),(178,776),(171,794),(160,808)],4),([(160,808),(178,818),(190,836),(194,862),(190,896)],4),([(5,899),(212,898)],4.5)],
       41:[([(183,851),(170,861),(153,861),(141,853),(133,843)],4),([(735,834),(748,830),(765,829)],4)],
       59:[([(284,860),(297,867),(327,882),(359,903)],5),([(394,921),(408,932)],5)],
       57:[([(985,790),(1002,781),(1033,776)],4)],
       28:[([(549,133),(570,146),(578,154)],4),([(298,748),(308,761),(322,771),(357,787),(372,794)],4)],
       34:[([(360,325),(381,299)],4),([(372,342),(402,327)],4),([(375,362),(408,367)],4)],
       35:[([(646,434),(664,405)],4)],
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

def spring(px,w,h,clip,top,bottom,k):
    """Evenly spaced coils: the far side of each turn first, then the near side over it."""
    grey,far=(153,147,143),(115,109,106)     # warm, or they pass for sky
    area=[b'\0\0\0\0']*(w*h); Pen(area,w,h).shape(clip,INK,0)
    new=[b'\0\0\0\0']*(w*h); pen=Pen(new,w,h); at=lambda i: [tuple(a+(b-a)*i/(k-1) for a,b in zip(p,q)) for p,q in zip(top,bottom)]
    for i in range(k-1):
        for r,col in ((10.5,INK),(4,far)): pen.line([at(i)[1],at(i+1)[0]],r,col)
    for i in range(k):
        for r,col in ((13,INK),(6,grey)): pen.line(at(i),r,col)
    for i,a in enumerate(area):
        if a[3]: px[i]=new[i]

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

def close(n,px,w,h,sky):
    """Draw a line where the figure meets the sky without one."""
    dark=lambda i: px[i][0]*3+px[i][1]*6+px[i][2]<700
    near=[dy*w+dx for dy in range(-4,5) for dx in range(-4,5) if dx*dx+dy*dy<=16]; pen=Pen(px,w,h)
    todo=[i for y in range(5,h-5) for i in range(y*w+5,y*w+w-5) if sky[i] and not(sky[i-1] and sky[i+1] and sky[i-w] and sky[i+w]) and not any(dark(i+o) for o in near)]
    for i in todo: pen.line([(i%w,i//w)]*2,EVEN[n][0])
    if n in RIM: pen.line(RIM[n],EVEN[n][0])
    print("edges closed",len(todo))

def moon(n,px,w,h):
    X,Y,R=MOON[n]; yel=(255,226,92,255)
    figure=lambda p: p[3]>200 and (min(p[:3])>200 or p[1]>=p[0]-4 and p[1]>150 and 90<p[2]<p[1]-25)
    m=11; body={y*w+x for y in range(Y-R-40,Y+R+40) for x in range(X-R-40,X+R+40) if figure(px[y*w+x])}
    core={i for i in body if all(i+o in body for o in (-3,3,-3*w,3*w))}; body={i for i in body if any(i+dy*w+dx in core for dy in range(-3,4) for dx in range(-3,4))}
    disc=[dy*w+dx for dy in range(-m,m+1) for dx in range(-m,m+1) if dx*dx+dy*dy<=m*m]
    edge=[i for i in body if any(i+o not in body for o in (-1,1,-w,w))]; zone={i+o for i in edge for o in disc}|body
    for y in range(Y-R-22,Y+R+23):
        for x in range(X-R-22,X+R+23):
            i=y*w+x; p=px[i]; d=math.hypot(x-X,y-Y); isink=p[3]>110 and max(p[:3])<95
            if d>R+22 or i in body or i in zone and isink: continue
            if x<290 and y>715: px[i]=b'\0\0\0\0'; continue     # the robe hides this side
            if d<R-4.7: px[i]=bytes(yel)
            elif d<=R+4.7: px[i]=bytes(INK)+b'\xff'
            else: px[i]=b'\0\0\0\0'

def paint(n,px,w,h):
    for col,pts in PAINT.get(n,()): Pen(px,w,h).shape(pts,col,0)

def before(n,px,w,h,hz):
    """Repairs that come before sky and ground are found."""
    for a,b,c,d,*blue in WASH.get(n,()):
        for y in range(b,d):
            for x in range(a,c):
                p=px[y*w+x]
                if p[2]>p[0]+(blue or [4])[0] and p[2]>=p[1]-2 and max(p[:3])>110: px[y*w+x]=b'\0\0\0\0'
    for a,b,c,d in HALO.get(n,()):
        for y in range(b,d):
            for x in range(a,c):
                p=px[y*w+x]
                if p[3]>20 and p[2]>p[0]+18 and p[2]>=p[1]-4 and p[1]>=p[0] and max(p[:3])<(115 if n==22 else 180): px[y*w+x]=bytes(INK)+(b'\xff' if p[3]>140 else bytes([p[3]]))
    if n==24: table(px,w,h,hz)
    if n not in EVEN: paint(n,px,w,h)
    if n in EVEN:
        for a,b,c,d in GAP.get(n,()):
            for y in range(b,d):
                for x in range(a,c):
                    p=px[y*w+x]
                    if p[2]>=p[0]-6 and 120<p[0]*3+p[1]*6+p[2]<1900: px[y*w+x]=b'\0\0\0\0'
        for a,b,c,d in CLEAR.get(n,()):
            for y in range(b,d): px[y*w+a:y*w+c]=[b'\0\0\0\0']*(c-a)
        paint(n,px,w,h)
        if n==28:                                # brown smear under her brow
            for y in range(130,146):
                for i in range(y*w+515,y*w+556):
                    p=px[i]
                    if p[3]>200 and p[0]>p[1]>p[2] and 420<p[0]*3+p[1]*6+p[2]<1650: px[i]=b'\xf0\xa7\x6e\xff'
        red=lambda p: p[3]>200 and p[0]>90 and p[1]<62 and p[2]<150 and p[0]>p[2]+25
        skin=lambda p: p[3]>200 and p[0]>215 and p[1]>135 and p[2]<150
        rim=[i for a,b,c,d in SEAM.get(n,()) for y in range(b,d) for i in range(y*w+a,y*w+c) if red(px[i]) and any(skin(px[i+o]) for o in (-3,3,-3*w,3*w))]
        for i in rim: Pen(px,w,h).line([(i%w,i//w)]*2,2.5)
    if n in MOON: moon(n,px,w,h)
    pen=Pen(px,w,h)
    for col,pts in GONE.get(n,()):
        if col: pen.shape(pts,col,0)
        else:
            mask=[b'\0\0\0\0']*(w*h); Pen(mask,w,h).shape(pts,INK,0)
            for i,m in enumerate(mask):
                if m[3]: px[i]=b'\0\0\0\0'
    for one in SPRING.get(n,()): spring(px,w,h,*one)
    for pts,r in GONE_LINES.get(n,[])+LINES.get(n,[]): pen.line(pts,r)
    if n in GLASS:
        col,(a,b,c,d)=GLASS[n]
        for y in range(b,d):
            for i in range(y*w+a,y*w+c):
                p=px[i]; t=min(1,max(0,(p[0]-p[2]-6)/18))
                if t and p[3]>200 and p[2]>190 and p[0]-p[1]<14: px[i]=bytes(round(q*(1-t)+r*t) for q,r in zip(p,col))+b'\xff'
    hill,seeds=HILL.get(n,(None,()))
    green=lambda p: p[3]>110 and p[1]>p[0]+14 and p[1]>p[2]+8
    st=[y*w+x for x,y in seeds if green(px[y*w+x])]; seen=set(st)
    while st:                                    # its soft edges keep their shade of ink
        i=st.pop()
        for j in (i-1 if i%w else i,i+1 if i%w<w-1 else i,i-w,i+w):
            if j not in seen and green(px[j]): seen.add(j); st.append(j)
    full=max((px[i][1] for i in seen),default=1)
    for i in seen: px[i]=bytes(round(c*min(1,px[i][1]/full*1.06)) for c in hill)+b'\xff'
    for x,y,*col in FILL.get(n,()):
        seen={y*w+x}; st=list(seen)
        while st:
            i=st.pop()
            for j in (i-1 if i%w else i,i+1 if i%w<w-1 else i,i-w,i+w):
                p=px[j]
                if j not in seen and not (p[3]>110 and max(p[:3])<95): seen.add(j); st.append(j)
        assert len(seen)<150000,(n,x,y,len(seen))
        for i in seen: px[i]=bytes(col[0] if col else (253,249,244))+b'\xff'
    if n in EVEN: ink.redraw(px,w,h,*EVEN[n])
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
