"""Redraw the black lines of an image with one pen.

Generated images can mix heavy and faint lines. Thinning them all by the same
amount, as clean_art.py does, then leaves the faint ones almost gone. Here every
line is reduced to its centre line and drawn again at one half width. Solid
black shapes (hair, open mouths) and small dots (pupils) keep their form.
"""
R2,R5=1.414,2.236

def spread(F,w,h):
    """Grow each value outwards, losing one per pixel of distance."""
    N=w*h; f=[(-1,1),(-w,1),(-w-1,R2),(-w+1,R2),(-2*w-1,R5),(-2*w+1,R5),(-w-2,R5),(-w+2,R5)]; b=[(-o,c) for o,c in f]
    for order,near in ((range(2*w+2,N),f),(range(N-2*w-3,-1,-1),b)):
        for i in order:
            v=F[i]
            for o,c in near:
                u=F[i+o]-c
                if u>v: v=u
            F[i]=v
    return F

def centre(ink,w):
    """Zhang-Suen thinning, looking only at the rim in each round."""
    ring=(-w,-w+1,1,w+1,w,w-1,-1,-w-1); on=bytearray(ink); todo={i for i in range(len(on)) if on[i] and not all(on[i+o] for o in ring)}
    while todo:
        gone=set()
        for a,b,c,d,e,f in ((0,2,4,2,4,6),(0,2,6,0,4,6)):
            cut=[]
            for i in todo:
                if on[i]:
                    p=[on[i+o] for o in ring]
                    if 2<=sum(p)<=6 and sum(1 for k in range(8) if not p[k] and p[(k+1)%8])==1 and not p[a]*p[b]*p[c] and not p[d]*p[e]*p[f]: cut.append(i)
            for i in cut: on[i]=0
            gone.update(cut); todo|={i+o for i in cut for o in ring if on[i+o]}
        todo={i+o for i in gone for o in ring if on[i+o]}
    return {i for i in range(len(on)) if on[i]}

def prune(line,D,w):
    """Drop the short side twigs that thinning leaves at bumps in an outline."""
    ring=(-w,-w+1,1,w+1,w,w-1,-1,-w-1)
    for i in [i for i in line if sum(i+o in line for o in ring)==1]:
        path=[i]; at=i
        while True:
            nxt=[at+o for o in ring if at+o in line and at+o not in path[-3:]]
            if len(nxt)!=1: break
            at=nxt[0]; path.append(at)
            if len(path)>14: break
        if len(nxt)>1 and len(path)<D[at]+4: line-=set(path[:-1])

def redraw(px,w,h,half,dark=420):
    """px: list of RGBA bytes, changed in place. The image is widened first, so that lines run on past its edges."""
    m=12; row=lambda y: [px[y*w]]*m+px[y*w:y*w+w]+[px[y*w+w-1]]*m
    big=[p for y in [0]*m+list(range(h))+[h-1]*m for p in row(y)]; W=w+2*m
    big=_redraw(big,W,h+2*m,half,dark)
    px[:]=[p for y in range(m,h+m) for p in big[y*W+m:y*W+m+w]]

def _redraw(px,w,h,half,dark):
    N=w*h; edge=lambda i: i%w<3 or i%w>=w-3 or i//w<3 or i//w>=h-3
    ink=bytearray(1 if p[3]>110 and p[0]*3+p[1]*6+p[2]<dark else 0 for p in px)
    for i in range(N):
        if ink[i] and edge(i): ink[i]=0
    seen=bytearray(N); dots=[]                   # small dots stay as they are, specks go
    for s in range(N):
        if ink[s] and not seen[s]:
            seen[s]=1; st=[s]
            for i in st:
                for o in (-1,1,-w,w):
                    if ink[i+o] and not seen[i+o]: seen[i+o]=1; st.append(i+o)
            if len(st)<220:
                xs,ys=[i%w for i in st],[i//w for i in st]; a,b=max(xs)-min(xs)+1,max(ys)-min(ys)+1
                if len(st)<14:
                    for i in st: ink[i]=2
                elif max(a,b)<1.5*min(a,b) and len(st)>.65*a*b: dots+=st
    real=bytearray(v==1 for v in ink)
    D=[-v for v in spread([-99. if v else 0. for v in real],w,h)]
    line=centre(real,w); prune(line,D,w)
    F=[-99.]*N
    for i in range(N):
        if D[i]>=6.5: F[i]=D[i]-1
    for i in line:
        d=D[i]; F[i]=max(F[i],half if d<=6 else d-1 if d>=9 else half+(d-6)/3*(8-half))
    for i in dots: F[i]=max(F[i],.5)
    spread(F,w,h)
    # colours: paint over every old line and its soft rim from the nearest clean pixel
    rim=(0,-1,1,-w,w,-w-1,-w+1,w-1,w+1); old=bytearray(N)
    for i in range(N):
        if ink[i]:
            for o in rim: old[i+o]=1
    out=list(px); wave=[i for i in range(w,N-w) if old[i] and not all(old[i+o] for o in (-1,1,-w,w))]
    while wave:
        new=[]
        for i in wave:
            if not old[i]: continue
            c=[out[i+o] for o in (-1,1,-w,w,-w-1,-w+1,w-1,w+1) if not old[i+o]]
            if c: new.append((i,max(c,key=lambda p:(c.count(p),p[3],p[0]+p[1]+p[2]))))
        if not new: break
        for i,c in new: out[i]=c; old[i]=0
        wave=[j for j in {i+o for i,_ in new for o in (-1,1,-w,w)} if w<=j<N-w and old[j]]
    for i in range(N):
        c=min(1,F[i]+.5)
        if c>0:
            p=out[i]; a=p[3]/255; t=c+a*(1-c); out[i]=bytes(round((10*c+p[k]*a*(1-c))/t) for k in range(3))+bytes([round(t*255)])
    return out
