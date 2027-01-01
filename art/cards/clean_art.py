"""Clean one generated illustration: flat sky and ground in the racer's colours,
outlined lane lines, thinner ink, and a card-ready JPEG.

    python3 clean_art.py 7             # Robin Hood
    python3 clean_art.py 7 /some/dir   # write there instead of illustrations/

Reads originals/ (not in git, see README.md). Needs macOS for `sips`. When an
image is new or changed, copy the numbers it writes to <name>.json into
illustrations/layout.json.
"""
import json,math,pathlib,struct,subprocess,sys,tempfile,zlib
from racers import ALL,slug
from build import place
import eyes,fixes,guests

HERE=pathlib.Path(__file__).parent
OUT=pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else HERE/"illustrations"

def load(p):
    d=open(p,'rb').read(); i=8; z=b''
    while i<len(d):
        n,t=struct.unpack('>I4s',d[i:i+8]); c=d[i+8:i+8+n]; i+=12+n
        if t==b'IHDR': w,h,bd,ct,_,_,il=struct.unpack('>IIBBBBB',c)
        if t==b'IDAT': z+=c
    assert bd==8 and ct in(2,6) and il==0,(bd,ct,il); B=4 if ct==6 else 3
    raw=zlib.decompress(z); s=w*B; prev=bytearray(s); rows=[]
    for y in range(h):
        f=raw[y*(s+1)]; r=bytearray(raw[y*(s+1)+1:(y+1)*(s+1)])
        for x in range(s):
            a=r[x-B] if x>=B else 0; b=prev[x]; c=prev[x-B] if x>=B else 0
            if f==1:v=a
            elif f==2:v=b
            elif f==3:v=(a+b)//2
            elif f==4:
                q=a+b-c; pa,pb,pc=abs(q-a),abs(q-b),abs(q-c); v=a if pa<=pb and pa<=pc else b if pb<=pc else c
            else: break
            r[x]=(r[x]+v)&255
        rows.append(r); prev=r
    px=b''.join(rows)
    if B==3:
        o=bytearray(b'\xff'*(w*h*4)); o[0::4]=px[0::3]; o[1::4]=px[1::3]; o[2::4]=px[2::3]; px=bytes(o)
    return w,h,px

n=int(sys.argv[1]); racer=ALL[n-1]; name=slug(n,racer[1])
w,h,px=load(HERE/"originals"/f"{name}.png"); N=w*h; P=[px[i:i+4] for i in range(0,N*4,4)]
if n==14: P=[b'\0\0\0\0']*(200*w)+P[:N-200*w]     # Echo's image is only the scene, drawn too high; she is added below
guests.wipe(n,P,w)
hx=lambda s: bytes.fromhex(s); SKY,GR=hx(racer[4][1:]),hx(racer[5][1:]); T=b'\0\0\0\0'
if n==1:                                         # left cloud moved clear of the name (as in the approved card)
    poly=[(0,0),(400,0),(400,185),(340,198),(270,199),(225,212),(0,225)]
    def ins(x,y):
        c=False
        for (a,b),(d,e) in zip(poly,poly[1:]+poly[:1]):
            if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a: c=not c
        return c
    m=[(x,y,P[y*w+x]) for y in range(226) for x in range(401) if ins(x,y)]
    for x,y,p in m: P[y*w+x]=T
    for x,y,p in m:
        if x>=95 and p[3]>20: P[(y+45)*w+x-95]=p
inked=lambda: bytearray(1 if p[3]>110 and max(p[:3])<95 else 0 for p in P)
ink=inked(); hs=[]
for x in list(range(3,60,4))+list(range(w-60,w-3,4)):
    y=h-40
    while y>600 and not ink[y*w+x]: y-=1
    if y>600: hs.append(y)
hs.sort(); hz={10:785,14:904}.get(n,hs[len(hs)//2])
fixes.before(n,P,w,h,hz); ink=inked()
skyish=bytearray(1 if p[3]<200 or p[2]>=p[1]-3 and p[1]>=p[0]-3 and not (p[1]-p[0]<20 and p[2]-p[1]>35) else 0 for p in P)
# true horizon: highest row where many columns step from ink to orange ground
cnt=[0]*h
for y in range(740,h-60):
    for x in range(w):
        p=P[y*w+x]
        if ink[(y-3)*w+x] and not ink[y*w+x] and p[3]>120 and p[0]>200 and 90<p[1]<165 and p[2]<95: cnt[y]+=1
for y in range(740,h-60):
    if sum(cnt[y:y+8])>420: hz=min(hz,y+4); break
def flood(seed,ok,only=None):
    seen=bytearray(N); st=[]
    for i in seed:
        if not seen[i] and not ink[i] and ok(i//w) and (only is None or only[i]): seen[i]=1; st.append(i)
    while st:
        i=st.pop(); x=i%w
        for j in (i-1 if x else -1,i+1 if x<w-1 else -1,i-w,i+w):
            if 0<=j<N and not seen[j] and not ink[j] and ok(j//w) and (only is None or only[j]): seen[j]=1; st.append(j)
    return seen
skybox,keep=fixes.SKY.get(n,[(0,0,w,h)] if n>=26 else ()),fixes.KEEP.get(n,())
late=n>55 or n in(26,31,32)                      # drawn later, with pure orange ground
blue=n in(7,8,20)                                # blue sky in the image, or in gaps of the figure
def skyseed():
    yield from range(w)
    for i in range(hz*w):
        p=P[i]
        if p[3]<100 or blue and p[2]>205 and p[0]<130 and 130<p[1]<205: yield i
def grseed():
    yield from range(N-w,N)
    for i in range((hz+2)*w,N):
        p=P[i]
        if p[3]>120 and p[0]>215 and 100<p[1]<150 and p[2]<70 and (late or not fixes.box(keep,i%w,i//w)): yield i
sky=flood(skyseed(),lambda y:y<hz-2,skyish); ground=None
own=fixes.FIGURE.get(n,())
if keep and late or own:                       # tan skin that its outline doesn't close off from the ground
    ground=bytearray(1 if not fixes.box(own,i%w,i//w) and (not fixes.box(keep,i%w,i//w) or p[2]<p[0]*.3 or p[0]>235) else 0 for i,p in enumerate(P))
gr=flood(grseed(),lambda y:y>hz-{24:26,27:40}.get(n,8),ground)
if skybox:                                       # blue gaps closed in by other shapes
    gap=bytearray(1 if p[0]<130 and p[2]>p[0]+50 and p[1]>p[0] and p[2]>p[1]+25 and fixes.box(skybox,i%w,i//w) else 0 for i,p in enumerate(P))
    if n>=26:                                    # bright or see-through blue anywhere, but not drool and goggles
        not_sky,loose=fixes.NOT_SKY.get(n,()),fixes.GAP.get(n,())
        gap=bytearray(1 if (g and p[1]>120 or 40<p[3]<235 and p[2]>p[0]+15 or p[2]>p[0]+30 and p[2]>=p[1] and fixes.box(loose,i%w,i//w)) and not fixes.box(not_sky,i%w,i//w) else 0 for i,(g,p) in enumerate(zip(gap,P)))
    more=flood((i for i in range(hz*w) if gap[i]),lambda y:y<hz-2,gap); sky=bytearray(a|b for a,b in zip(sky,more))
slim=2 if n in fixes.EVEN else 0                 # these lines are not thinned below
lanes=[hz+72]+([hz+190] if hz+190<1100 else [])
out=list(P)
for i in range(N):
    y,x=divmod(i,w)
    if sky[i] and not gr[i]:
        e=(i%w and ink[i-1]) or (x<w-1 and ink[i+1]) or (i>=w and ink[i-w]) or (i<N-w and ink[i+w])
        out[i]=(bytes(c//2 for c in SKY) if e else SKY)+b'\xff'
    elif gr[i]:
        c=GR
        for k,ly in enumerate(lanes):
            d=y-(ly+3*math.sin(x/95+k)+2*math.sin(x/37))
            if slim<=d<40-slim: c=b'\xfd\xf7\xed' if 11-slim<=d<29+slim else b'\x0a\x0a\x0a'
        out[i]=c+b'\xff'
    else:
        p=P[i]; a=p[3]; a=255 if a>200 else a
        out[i]=bytes((p[k]*a+(SKY if y<hz else GR)[k]*(255-a))//255 for k in range(3))+b'\xff'
if late:                                         # orange left in the soft rim of the ink around the ground
    near=[dy*w+dx for dy in range(-2,3) for dx in range(-2,3)]
    for i in range(hz*w,N-3*w):
        p=P[i]
        if not gr[i] and p[2]<p[0]*.35 and p[1]<p[0]*.7 and p[0]<235 and any(gr[i+o] for o in near): out[i]=b'\x0a\x0a\x0a\xff'
P=out; lum=[p[0]*3+p[1]*6+p[2] for p in P]
offs=[[dy*w+dx for dy in range(-2,3) for dx in range(-2,3) if dx*dx+dy*dy<=r*r] for r in range(3)]; o2=list(P); thin=fixes.thin(n)
for y in range(2,h-2) if n not in fixes.EVEN else ():
    for i in range(y*w+2,y*w+w-2):
        if lum[i]<1700:
            j=max([i+o for o in offs[thin(i-y*w,y)]],key=lum.__getitem__)
            if lum[j]>lum[i]: o2[i]=P[j]
    for x,k in ((0,2),(1,2),(w-1,w-3),(w-2,w-3)): o2[y*w+x]=o2[y*w+k]
eyes.fix(n,o2,w)
if n in fixes.EVEN: fixes.close(n,o2,w,h,sky)
def echoes():
    """Echo and two copies of her, all the same size, paler the further behind (to the left)."""
    fw,fh,f=load(HERE/"originals/14-echo-figure.png"); f=[f[i:i+4] for i in range(0,len(f),4)]; eyes.fix(114,f,fw); f=b"".join(f); al=f[3::4]
    rows=[y for y in range(fh) if max(al[y*fw:(y+1)*fw])>128]; cols=[x for x in range(fw) if max(al[x::fw])>128]
    x0,x1,y0,y1=cols[0],cols[-1],rows[0],rows[-1]; H=870; k=(y1-y0)/H; W=int((x1-x0)/k); sub=(.17,.5,.83); fig=[]
    for y in range(H):
        for x in range(W):
            t=[0,0,0,0]
            for dy in sub:
                for dx in sub:
                    i=(int(y0+(y+dy)*k)*fw+int(x0+(x+dx)*k))*4; a=f[i+3]; t[3]+=a
                    for c in range(3): t[c]+=f[i+c]*a
            fig.append((*(t[c]/t[3] for c in range(3)),t[3]/2295) if t[3] else None)
    for x,pale in ((60,.78),(278,.5),(496,0)):
        for i,q in enumerate(fig):
            if q:
                j=(228+i//W)*w+x+i%W
                if x+i%W<w: o2[j]=bytes(round((q[c]*(1-pale)+SKY[c]*pale)*q[3]+o2[j][c]*(1-q[3])) for c in range(3))+b'\xff'
                if q[3]>.5 and x+i%W<w: sky[j]=gr[j]=0
    print("echo figure",W,H)
if n==14: echoes()
guests.paste(n,o2,w,h,load,HERE,sky,gr)
top=next(y for y in range(h) if sum(1 for x in range(120,w-120) if not sky[y*w+x])>12)
bot=next(y for y in range(h-1,0,-1) if sum(1 for x in range(60,w-60) if not gr[y*w+x])>12)
# 64 px more on each side, so the art can be shown smaller and still fill the frame. What the frame
# shows of them is the picture's own edge, stretched; the rest is a mirror image that nobody sees.
key=json.loads((HERE/"illustrations/layout.json").read_text()).get(name) or {"hz":hz,"top":top,"bot":bot}
need=min(64,max(0,math.ceil(124.5/place(key)[0]-512))); ZONE=260
def spread(r):
    """r, with its outer ZONE px on the left drawn out over need px more, most at the very edge."""
    o=[]
    for d in range(-need,ZONE):
        t=(ZONE-d)/(ZONE+need); u=max(0,ZONE-(ZONE+need)*t+need*t*t); i=int(u); f=u-i; a,b=r[i],r[i+1]
        o.append(a if f<.01 else bytes(round(a[k]*(1-f)+b[k]*f) for k in range(4)))
    return r[64:need:-1]+o
def widen(r): return spread(r)+r[ZONE:w-ZONE]+spread(r[::-1])[::-1]
raw=b''.join(b'\0'+b''.join(widen(o2[y*w:(y+1)*w])) for y in range(h))
ck=lambda t,c:struct.pack('>I',len(c))+t+c+struct.pack('>I',zlib.crc32(t+c))
tmp=tempfile.TemporaryDirectory(); png=f"{tmp.name}/{name}.png"
with open(png,'wb') as f: f.write(b'\x89PNG\r\n\x1a\n'+ck(b'IHDR',struct.pack('>IIBBBBB',w+128,h,8,6,0,0,0))+ck(b'IDAT',zlib.compress(raw,3))+ck(b'IEND',b''))
subprocess.run(["sips","-z","1000","900","-s","format","jpeg","-s","formatOptions","88",png,"--out",str(OUT/f"{name}.jpg")],check=True,capture_output=True)
(OUT/f"{name}.json").write_text(json.dumps({"hz":hz,"top":top,"bot":bot}))
print(name,"horizon",hz,"top",top,"bottom",bot)
