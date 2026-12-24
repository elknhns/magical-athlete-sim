"""Eye repairs, in pixels of the original image: one round pupil, inside the eye.

Each entry is (seed, bite, pupil, flat, edge):
  seed   a point on the yellow of the eye
  bite   x, y, radius: an old pupil to paint over, back to the shape of the eye
  pupil  x, y, radius of the new pupil
  flat   recolour the whole eye in one yellow
  edge   optional: points on the rim of the eye that the old pupil covered, so
         that no piece of it is left between the yellow and the outline
"""
import math

Y=(248,216,74); INK=(10,10,10)
EYES={
 1:[((480,460),(505,437,18),(499,438,10),0),((570,420),(609,399,18),(600,400,10),0)],
 2:[((450,360),(481,344,28),(474,345,12),0,((504,338),(505,345),(504,352))),((570,340),(603,312,24),(595,313,12),0,((621,305),(622,312),(621,320)))],
 4:[((470,430),(470,418,48),(474,412,10),1),((520,405),(524,392,32),(524,394,9),1)],
 5:[((690,400),(719,382,16),(711,386,9.5),1,((726,373),(728,379),(728,384))),((770,380),(797,360,16),(786,366,9.5),1,((802,352),(805,358),(806,363)))],
 7:[((570,330),(598,312,12),(590,314,7.5),0),((645,325),(673,308,12),(664,310,7.5),0)],
 8:[(None,None,(521,237,7),0),(None,None,(548,219,7),0)],
 9:[(None,None,(352,372,8),0),((410,370),(434,342,16),(425,347,7),0)],
 11:[((480,490),(510,475,13),(506,475,9),0),((590,480),(608,450,13),(604,450,9),0)],
 13:[((560,410),(592,396,16),(584,398,10),0),((650,400),(675,388,16),(664,390,10),0)],
 15:[((500,300),(533,280,14),(524,282,8.5),0),((590,280),(620,264,14),(609,266,8.5),0)],
 16:[((520,380),(490,348,14),None,0),((520,380),(543,346,14),(501,354,8.5),0),((600,340),(616,314,14),(606,320,8.5),0)],
 18:[((350,450),(394,427,18),(384,429,10),0),((455,400),(493,393,18),(482,396,10),0)],
 19:[((490,265),(507,277,12),(503,271,6.5),0),((540,250),(546,258,12),(543,250,6.5),0)],
 20:[((530,240),(570,236,22),(558,237,12.5),0),((595,215),(617,220,20),(606,218,11.5),0)],
 21:[((600,390),(630,362,16),(622,365,9),1),((715,340),(739,313,16),(730,318,9),1)],
 22:[(None,None,(566,325,5.5),0),(None,None,(626,301,5),0)],
 24:[((460,370),(500,338,18),(492,345,10),0),((580,320),(609,284,18),(598,292,10),0)],
 114:[((530,480),(569,454,26),(557,455,16),0),((640,420),(695,427,26),(680,427,15),0)],      # Echo's figure, before it is scaled
 25:[(None,None,(292,288,9),0),(None,None,(387,243,9),0)],
}

def hull(p):
    p=sorted(set(p)); h=[]
    for q in (p,p[::-1]):
        k=len(h)
        for a in q:
            while len(h)-k>1 and (h[-1][0]-h[-2][0])*(a[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(a[0]-h[-2][0])<=0: h.pop()
            h.append(a)
        h.pop()
    return h

def fix(n,px,w):
    """px: list of RGBA bytes, changed in place."""
    lum=lambda i: px[i][0]*3+px[i][1]*6+px[i][2]
    for seed,bite,pupil,flat,*edge in EYES.get(n,()):
        if seed:
            s=seed[1]*w+seed[0]; seen={s}; st=[s]
            while st:
                i=st.pop()
                for j in (i-1,i+1,i-w,i+w):
                    if j not in seen and lum(j)>1300 and px[j][0]>=px[j][1]-4: seen.add(j); st.append(j)
            assert 300<len(seen)<20000,(n,seed,len(seen))
            col=bytes(Y if flat else px[s][:3])+b'\xff'
            if flat:
                for i in seen: px[i]=col
        if bite:
            H=hull([(i%w,i//w) for i in seen]+list(edge[0] if edge else ())); x,y,r=bite
            for b in range(y-r,y+r+1):
                for a in range(x-r,x+r+1):
                    if (a-x)**2+(b-y)**2<=r*r and all((q[0]-p[0])*(b-p[1])-(q[1]-p[1])*(a-p[0])>=0 for p,q in zip(H,H[1:]+H[:1])): px[b*w+a]=col
        if pupil:
            x,y,r=pupil
            for b in range(int(y-r)-1,int(y+r)+2):
                for a in range(int(x-r)-1,int(x+r)+2):
                    c=min(1,max(0,r+.5-math.hypot(a-x,b-y))); i=b*w+a
                    if c: px[i]=bytes(round(INK[k]*c+px[i][k]*(1-c)) for k in range(3))+b'\xff'
