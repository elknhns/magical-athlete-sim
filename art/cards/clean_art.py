"""Clean one generated illustration: flat sky and ground in the racer's colours,
outlined lane lines, thinner ink, and a card-ready JPEG.

    python3 clean_art.py 7             # Robin Hood
    python3 clean_art.py 7 /some/dir   # write there instead of illustrations/

Reads originals/ (not in git, see README.md). Needs macOS for `sips`. When an
image is new or changed, copy the numbers it writes to <name>.json into
illustrations/layout.json.
"""
import json,math,pathlib,struct,subprocess,sys,tempfile,zlib
from racers import RACERS,slug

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

n=int(sys.argv[1]); racer=RACERS[n-1]; name=slug(n,racer[1])
w,h,px=load(HERE/"originals"/f"{name}.png"); N=w*h; P=[px[i:i+4] for i in range(0,N*4,4)]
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
ink=bytearray(1 if p[3]>110 and max(p[:3])<95 else 0 for p in P)
hs=[]
for x in list(range(3,60,4))+list(range(w-60,w-3,4)):
    y=h-40
    while y>600 and not ink[y*w+x]: y-=1
    if y>600: hs.append(y)
hs.sort(); hz={10:785}.get(n,hs[len(hs)//2])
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
blue=n in(7,8,12,20)                             # drawn with an opaque blue sky
def skyseed():
    yield from range(w)
    for i in range(hz*w):
        p=P[i]
        if p[3]<100 or blue and p[2]>205 and p[0]<130 and 130<p[1]<205: yield i
def grseed():
    yield from range(N-w,N)
    for i in range((hz+2)*w,N):
        p=P[i]
        if p[3]>120 and p[0]>215 and 100<p[1]<150 and p[2]<70: yield i
sky=flood(skyseed(),lambda y:y<hz-2,skyish); gr=flood(grseed(),lambda y:y>hz-8)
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
            if 0<=d<40: c=b'\xfd\xf7\xed' if 11<=d<29 else b'\x0a\x0a\x0a'
        out[i]=c+b'\xff'
    else:
        p=P[i]; a=p[3]; a=255 if a>200 else a
        out[i]=bytes((p[k]*a+(SKY if y<hz else GR)[k]*(255-a))//255 for k in range(3))+b'\xff'
P=out; lum=[p[0]*3+p[1]*6+p[2] for p in P]
off=[dy*w+dx for dy in range(-2,3) for dx in range(-2,3) if dx*dx+dy*dy<=4]; o2=list(P)
for y in range(2,h-2):
    for i in range(y*w+2,y*w+w-2):
        if lum[i]<1700:
            j=max([i+o for o in off],key=lum.__getitem__)
            if lum[j]>lum[i]: o2[i]=P[j]
top=next(y for y in range(h) if sum(1 for x in range(120,w-120) if not sky[y*w+x])>12)
bot=next(y for y in range(h-1,0,-1) if sum(1 for x in range(60,w-60) if not gr[y*w+x])>12)
# mirror 64 px on each side, so the art can be shown smaller and still fill the frame
raw=b''.join(b'\0'+b''.join((lambda r: r[64:0:-1]+r+(r[-1:]*64 if n==12 else r[-2:-66:-1]))(o2[y*w:(y+1)*w])) for y in range(h))
ck=lambda t,c:struct.pack('>I',len(c))+t+c+struct.pack('>I',zlib.crc32(t+c))
tmp=tempfile.TemporaryDirectory(); png=f"{tmp.name}/{name}.png"
with open(png,'wb') as f: f.write(b'\x89PNG\r\n\x1a\n'+ck(b'IHDR',struct.pack('>IIBBBBB',w+128,h,8,6,0,0,0))+ck(b'IDAT',zlib.compress(raw,3))+ck(b'IEND',b''))
subprocess.run(["sips","-z","1000","900","-s","format","jpeg","-s","formatOptions","88",png,"--out",str(OUT/f"{name}.jpg")],check=True,capture_output=True)
(OUT/f"{name}.json").write_text(json.dumps({"hz":hz,"top":top,"bot":bot}))
print(name,"horizon",hz,"top",top,"bottom",bot)
