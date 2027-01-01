"""Guests: racers that turn up on another racer's card, drawn on their own and put in by clean_art.py.

Each entry, in pixels of the card's original image (1024 x 1280):
  file    the guest in originals/guests, cut out (cut.py)
  size    its width on the card
  at      x of its left edge, y of its bottom edge
  wipe    what is painted over, because something else stood there, and what was behind it. In order:
          (x, y, x, y, colour) a box; (colour, corners) any shape; (half width, points) an ink line;
          ("move", box, dx, dy) whatever is drawn in the box, moved. A colour may also be SKY, GROUND
          or a point to take it from
  track   the lanes run towards us: where they meet on the horizon, a height, where the lines between
          the lanes are at that height, and the colour of the grass on both sides
  also    a second one, put in after the first
  left    the whole picture moves this far to the left first, to make room. What is at its right edge goes on
  behind  the guest stands behind the racer: it shows only on sky and ground, and inside these boxes
"""
import fixes
SKY,GROUND=b"\0\0\0\0",b"\xff\x82\x14\xff"         # as in the generated images: nothing, and orange
WHITE,INK=b"\xfa\xf8\xf4\xff",b"\x0a\x0a\x0a\xff"
GUESTS={
 5:dict(file="hare",size=900,at=(76,1236),        # instead of a snail
        wipe=[(730,890,1024,1140,GROUND),(690,955,1024,1140,GROUND),(640,1040,1024,1140,GROUND)]),
 28:dict(file="malin",size=235,at=(782,960),      # a fish
         wipe=[(755,445,940,580,SKY),(790,580,940,640,SKY),(818,640,940,735,SKY)]),
 35:dict(file="dracula",size=255,at=(8,680),      # a bat
         wipe=[(18,402,235,612,SKY),(235,436,306,612,SKY),(306,436,338,520,SKY)]),
 44:dict(file="leprechaun",size=275,at=(6,975),   # a goose
         wipe=[(165,672,282,914,SKY),(282,672,312,762,SKY),(0,776,165,914,SKY),(0,926,275,1010,GROUND),(58,735,112,763,WHITE),(58,763,118,775,INK),(0,914,282,927,INK)]),
 1:dict(file="cassandra",size=132,at=(160,898),       # a nameless statue
        wipe=[(SKY,[(172,585),(272,585),(300,690),(262,682),(200,652),(172,640)]),
              ((150,780),[(150,640),(200,652),(262,680),(294,694),(294,888),(128,888),(152,800)]),(4.5,[(135,630),(190,645),(245,672),(315,697)])]),
 21:dict(file="echo",size=185,at=(4,886),             # an explorer
         wipe=[(12,595,194,802,SKY),(12,797,194,890,GROUND),(5,[(-9,797),(200,797)])]),
 23:dict(                                            # alone: a little ghost sat in the boat
         wipe=[(222,470,335,532,SKY),(SKY,[(215,530),(324,530),(329,552),(336,562),(349,570),(353,579),(346,592),(338,600),(334,612),(300,607),(272,601),(258,594),(245,601),(230,603),(212,592)]),
               (SKY,[(215,584),(345,584),(345,611),(300,604),(262,598),(222,595)]),(SKY,[(344,572),(356,574),(354,600),(344,608)]),
               (4.5,[(346,440),(338,478),(336,512),(333,534),(338,552),(350,563),(358,573),(355,595),(350,616)]),(4.5,[(226,600),(262,603),(300,609),(350,617)])]),
 24:dict(file="atalanta",size=750,at=(-335,1262),left=15,       # two children, and a table
         also=dict(file="achilles-reach",size=292,at=(798,955)),
         wipe=[(SKY,[(258,584),(450,584),(450,738),(360,705),(250,645)]),((30,650),[(0,604),(110,604),(180,624),(250,654),(360,709),(450,746),(490,762),(490,790),(0,782)]),
               (350,998,402,1050,GROUND),(0,786,300,890,GROUND),(300,788,370,884,GROUND),(370,790,476,830,GROUND),(SKY,[(0,425),(265,425),(265,646),(244,634),(180,603),(110,577),(60,571),(0,573)]),(5,[(-9,580),(60,577),(110,583),(180,608),(246,641)]),(8,[(246,643),(300,676)]),(4.5,[(244,640),(300,674),(360,706),(430,737),(496,762)]),(5,[(-9,777),(250,784),(496,793)]),
               (SKY,[(690,672),(700,640),(760,590),(1024,590),(1024,789),(692,789),(686,765),(680,735),(680,700)]),(900,440,1024,640,SKY),(712,797,1024,865,GROUND),(6.5,[(690,789),(1033,789)])]),
 37:dict(file="achilles",size=170,at=(850,990),       # a coconut
         wipe=[(783,762,868,850,SKY),(834,850,870,920,SKY),((780,890),[(800,876),(820,876),(834,896),(834,920),(800,920)]),(WHITE,[(872,846),(1000,812),(1000,920),(866,920)]),
               (785,922,1000,1000,GROUND),(4.5,[(806,866),(824,874),(834,894),(834,920)]),(4.5,[(874,838),(867,875),(867,920)]),(5,[(790,926),(1033,926)])]),
 39:dict(file="robin",size=405,at=(8,856),          # a piggy bank, and Tuyul himself, seen from the side
         also=dict(file="tuyul",size=568,at=(434,1085)),track=((190,680),1100,(-700,-130,390,900,1420),(150,196,122)),
         wipe=[(0,450,330,857,SKY),(312,130,862,735,SKY),(330,735,778,857,SKY),("move",(778,440,1024,857),0,-177),(0,680,1024,1280,GROUND),(5,[(-9,680),(1033,680)])]),
 40:dict(file="charon",size=445,at=(590,514),         # a goat
         wipe=[(605,130,890,352,SKY),(SKY,[(612,345),(775,345),(775,355),(740,359),(710,369),(680,383),(650,398),(625,412),(612,412)]),(4.5,[(775,357),(740,361),(710,371),(680,385),(650,400),(625,416)])]),
 42:dict(file="ahab",size=290,at=(50,1030),           # a bare anchor
         wipe=[(SKY,[(35,412),(174,412),(178,430),(189,448),(188,458),(236,470),(228,520),(222,560),(226,600),(225,680),(118,712),(60,650),(35,500)]),
               (SKY,[(222,586),(236,586),(243,597),(258,617),(278,629),(290,670),(222,670)])]),
 51:dict(                                            # alone: a raven flew along
         wipe=[(SKY,[(30,440),(300,440),(300,545),(284,572),(270,580),(215,625),(190,665),(30,665)]),(248,565,274,598,SKY),(110,650,170,680,SKY)]),
 52:dict(file="andvari",size=575,at=(372,955),left=25,           # Andvari himself: his ring looked like a swim ring
         wipe=[(SKY,[(440,165),(400,230),(400,258),(442,275),(442,525),(322,565),(322,620),(392,642),(392,740),(328,780),(328,861),(792,861),(792,690),(884,668),(890,540),(850,390),(775,300),(775,165)]),(SKY,[(388,440),(445,430),(445,575),(340,575),(340,548),(384,524),(384,498)]),
               ((870,760),[(800,790),(852,790),(852,861),(800,861)]),(328,868,856,958,GROUND),(5,[(270,866),(900,866)])]),
 57:dict(file="tortoise",size=560,at=(560,990),behind=[(520,800,1024,1280)],  # a cape and a boot
         wipe=[(SKY,[(600,90),(1024,90),(1024,912),(800,912),(800,640),(765,560),(768,440),(745,390),(726,345),(716,315),(722,295),(718,270),(700,258),(600,262)]),
               ("move",(20,250,772,660),0,150)]),
 65:dict(file="yaga",size=560,at=(40,1350),           # a cat on a chimney
         wipe=[(180,790,300,870,SKY),(0,862,262,1107,SKY),(262,870,640,1107,SKY),(SKY,[(255,1015),(330,1058),(333,1107),(255,1107)]),
               (3,[(-9,1110),(645,1110)])]),
 47:dict(file="wukong",size=275,at=(2,806),       # a gull
         wipe=[(15,512,205,590,SKY),(15,580,290,745,SKY),(135,745,265,806,SKY)]),
}

def wipe(n,px,w):
    pen=fixes.Pen(px,w,len(px)//w); at=lambda c: px[c[1]*w+c[0]] if len(c)==2 else c
    for what,*rest in GUESTS.get(n,{}).get("wipe",()):
        if what=="move":
            (a,b,c,d),dx,dy=rest; cut=[(y,px[y*w+a:y*w+c]) for y in range(b,d)]
            for y,_ in cut: px[y*w+a:y*w+c]=[SKY]*(c-a)
            for y,row in cut:
                for x,p in enumerate(row):
                    if p[3]>60: px[(y+dy)*w+a+dx+x]=p
        elif len(rest)==4:
            b,c,d,colour=rest
            for y in range(b,d): px[y*w+what:y*w+c]=[at(colour)]*(c-what)
        elif isinstance(what,(int,float)): pen.line(rest[0],what)
        elif what==SKY:
            hole=[SKY]*len(px); fixes.Pen(hole,w,len(px)//w).shape(rest[0],INK,0)
            for i,m in enumerate(hole):
                if m[3]: px[i]=SKY
        else: pen.shape(rest[0],at(what)[:3],0)

def paste(n,out,w,h,load,here,*masks):
    """Put the guest on the cleaned picture, as large as asked for. masks: sky and ground, which it covers."""
    g=GUESTS.get(n,{})
    while g: put(g,out,w,h,load,here,*masks); g=g.get("also")

def track(out,w,h,far,y,lines,grass):
    """Lanes seen from the front, instead of the ones that run across the card."""
    X,Y=far; pen=fixes.Pen(out,w,h); ground=out[(Y+60)*w+10]; at=lambda x: X+(x-X)*(h+20-Y)/(y-Y)
    for i in range((Y+6)*w,len(out)): out[i]=ground
    for side,x in ((-9,lines[0]),(w+9,lines[-1])): pen.shape([(X,Y),(side,Y),(side,h+20),(at(x),h+20)] if (x<X)==(side<X) else [],grass,0)
    for x in lines: pen.shape([(X,Y),(at(x-17),h+20),(at(x+17),h+20)],WHITE[:3],4)
    pen.line([(-9,Y),(w+9,Y)],4)

def put(g,out,w,h,load,here,*masks):
    if "track" in g: track(out,w,h,*g["track"])
    if "file" not in g: return
    W,H,p=load(here/"originals/guests"/f"{g['file']}.png"); k=W/g["size"]; rows=round(H/k)
    if "left" in g:
        d=g["left"]; order=list(range(d,w))+[w-1-(i%220 if i%220<110 else 219-i%220) for i in range(d)]
        for s in (out,*masks):
            for y in range(h): row=s[y*w:y*w+w]; s[y*w:y*w+w]=type(s)(row[x] for x in order)
    x0,y0=g["at"][0],g["at"][1]-rows
    rim=lambda i: max(out[i][:3])>95 and any(s[j] for s in masks0 for o in (1,2,3) for j in (i-o,i+o,i-o*w,i+o*w) if 0<=j<w*h)
    masks0=[bytes(s) for s in masks] if "behind" in g else ()
    for y in range(rows):
        if not 0<=y0+y<h: continue
        ys=range(int(y*k),max(int(y*k)+1,min(H,int((y+1)*k))))
        for x in range(g["size"]):
            if not 0<=x0+x<w: continue
            t=[0,0,0,0]; m=0
            for b in ys:
                for a in range(int(x*k),max(int(x*k)+1,min(W,int((x+1)*k)))):
                    i=(b*W+a)*4; q=p[i+3]; m+=1; t[3]+=q
                    for c in range(3): t[c]+=p[i+c]*q
            if not t[3]: continue
            a=t[3]/m/255; i=(y0+y)*w+x0+x
            if "behind" in g and not any(s[i] for s in masks) and not rim(i) and not any(q<=x0+x<u and r<=y0+y<v for q,r,u,v in g["behind"]): continue
            out[i]=bytes(round(t[c]/t[3]*a+out[i][c]*(1-a)) for c in range(3))+b"\xff"
            if a>.5:
                for s in masks: s[i]=0
