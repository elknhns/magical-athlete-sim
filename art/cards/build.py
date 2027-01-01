"""Build the cards of each set as one HTML page.

    python3 build.py            # out/cards.html, out/cards-nusantara.html, out/cards-tales.html and out/cards-norse.html, self-contained: open them in a browser
    python3 build.py --canvas   # out/CardsArt.dc.html, out/CardsNusantara.dc.html, out/CardsTales.dc.html and out/CardsNorse.dc.html, artboards for the design canvas
"""
import base64,hashlib,html,json,math,pathlib,sys
from racers import RACERS,NUSANTARA,TALES,NORSE,slug

HERE=pathlib.Path(__file__).parent
b64=lambda p: base64.b64encode(p.read_bytes()).decode()
LAYOUT=json.loads((HERE/"illustrations/layout.json").read_text())   # where each figure sits in its image

K="#141414"; OUT,YEL="#12a08f","#ffd23f"
W,H=280,391; EDGE,BAND,L=3.5,2.5,1.7          # L = outline width of the art at card size
X0=EDGE+BAND+L+BAND; X1=W-X0; Y0=X0; Y1=H-X0 # both holes in the red frame
F=293; O=31; R=O-X0; r=0                             # top of the ability box, its radius, the fork radius
IN=2*L+BAND                                  # black + yellow + black inside each hole
def laurel():                                # set symbol: open wreath, drawn on a 24-unit grid
    o='<path d="M9.5 20.5A9 9 0 0 1 5 6M14.5 20.5A9 9 0 0 0 19 6" fill="none" stroke="currentColor" stroke-width="1.6"/>'
    for side in (1,-1):
        for a in (58,12,-34):                # degrees from straight sideways, bottom to top
            t=math.radians(a); x=12+side*8.2*math.cos(t); y=12.5+8.2*math.sin(t)
            o+=f'<path d="M0 -5.6Q4 -.5 0 4Q-4 -.5 0 -5.6Z" transform="translate({x:.1f} {y:.1f}) rotate({side*(a+26)})"/>'
    return f'<svg class="set" viewBox="-1 0 26 24" width="14" height="13" fill="currentColor" role="img" aria-label="Base set">{o}</svg>'
def kawung():                                # set symbol of the Nusantara pack: one batik kawung flower
    o="".join(f'<path d="M12 11C7.6 8.6 7.2 3 12 .6C16.8 3 16.4 8.6 12 11Z" transform="rotate({a} 12 12)"/>' for a in (45,135,225,315))
    return f'<svg class="set" viewBox="1 1 22 22" width="13" height="13" fill="currentColor" role="img" aria-label="Nusantara pack">{o}</svg>'
def book():                                  # set symbol of the Tall Tales pack: an open book
    return '<svg class="set" viewBox="1 1 22 22" width="13" height="13" fill="currentColor" role="img" aria-label="Tall Tales pack"><path d="M11 6.6C8.4 4.2 5 3.6 1.6 4.4V18.6C5 17.8 8.4 18.2 11 20.6Z"/><path d="M13 6.6C15.6 4.2 19 3.6 22.4 4.4V18.6C19 17.8 15.6 18.2 13 20.6Z"/></svg>'
def hammer():                                # set symbol of the Norse pack: Thor's hammer, head down
    return '<svg class="set" viewBox="1 1 22 22" width="13" height="13" fill="currentColor" role="img" aria-label="Norse pack"><path d="M10 2H14V11H19.5L22 14V21H14.5L12 22.5L9.5 21H2V14L4.5 11H10Z"/></svg>'
# racers, title, set symbol, page file, artboard file, preview height
SETS=[(RACERS,"Base set, 26 cards",laurel,"cards.html","CardsArt.dc.html",2210),
      (NUSANTARA,"Nusantara pack, 13 cards",kawung,"cards-nusantara.html","CardsNusantara.dc.html",1381),
      (TALES,"Tall Tales pack, 14 cards",book,"cards-tales.html","CardsTales.dc.html",1381),
      (NORSE,"Norse pack, 12 cards",hammer,"cards-norse.html","CardsNorse.dc.html",1381)]
def rr(x,y,w,h,q): return f'M{x+q} {y}H{x+w-q}A{q} {q} 0 0 1 {x+w} {y+q}V{y+h-q}A{q} {q} 0 0 1 {x+w-q} {y+h}H{x+q}A{q} {q} 0 0 1 {x} {y+h-q}V{y+q}A{q} {q} 0 0 1 {x+q} {y}Z'
def art_hole():
    B=R+BAND; dx=R-r; dy=math.sqrt((B+r)**2-dx**2); by=F+R; cy=by-dy; k=B/(B+r)
    tx,ty=X0+R-dx*k, by-dy*k                 # where the small fork arc meets the ability box arc
    f=lambda v:f"{v:.2f}"
    return (f'M{X0+R} {Y0}H{X1-R}A{R} {R} 0 0 1 {X1} {Y0+R}V{f(cy)}A{r} {r} 0 0 1 {f(W-tx)} {f(ty)}'
            f'A{B} {B} 0 0 0 {X1-R} {F-BAND}H{X0+R}A{B} {B} 0 0 0 {f(tx)} {f(ty)}A{r} {r} 0 0 1 {X0} {f(cy)}V{Y0+R}A{R} {R} 0 0 1 {X0+R} {Y0}Z')
def rings(d,clip,YEL):
    s=lambda col,w:f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{2*w}" stroke-linejoin="round"/>'
    return f'<g clip-path="url(#{clip})">{s(K,IN)}{s(YEL,L+BAND)}{s(K,L)}</g>'
FACE='''@font-face{font-family:'MM Title';src:url(TITLE_FONT) format('truetype');font-weight:400;font-style:normal}
@font-face{font-family:'MM Body';src:url(BODY_FONT) format('truetype');font-weight:100 900;font-style:normal}
'''
CSS=FACE+f'''body{{margin:0}}
.c,.c *{{box-sizing:border-box}}
.c{{position:relative;flex:none;width:{W}px;height:{H}px}}
.c>svg{{position:absolute;inset:0;display:block}}
.c h3{{position:absolute;left:{X0+IN}px;right:{X0+IN}px;top:20px;margin:0;text-align:center;font:400 20px/1 'MM Title',sans-serif;color:{K}}}
.c h3.long{{font-size:16px;top:22px}}
.fx{{position:absolute;left:{X0+L+BAND}px;right:{X0+L+BAND}px;top:{F+L+BAND}px;bottom:{X0+L+BAND}px;border:{L}px solid {K};border-radius:{R-L-BAND}px;background:#fffdf2;overflow:hidden;text-align:center;color:#4a1d96}}
.fx p{{margin:0;height:56px;padding:2px 12px 0;display:flex;align-items:center;justify-content:center;font:800 11.5px/1.25 'MM Body',sans-serif;font-style:normal;text-wrap:balance}}
.fx p.sm{{font-size:10px;line-height:1.2}}
.an{{position:absolute;left:50%;transform:translateX(-50%);bottom:-{L}px;height:20px;padding:1px 8px 0;border:{L}px solid {K};border-radius:7px 7px 0 0;background:{YEL};display:flex;align-items:center;font:400 10.5px/1 'MM Title',sans-serif;white-space:nowrap;color:#b3124e}}
.an.lg{{font-size:9.5px;padding:1px 7px 0}}
.no{{position:absolute;right:-{L}px;bottom:-{L}px;width:50px;height:20px;gap:1.5px;padding-right:2px;padding-bottom:1px;border:{L}px solid {K};border-radius:7px 0 0 0;background:{OUT};color:#fff;display:flex;align-items:center;justify-content:center;font:400 9.5px/1 'MM Title',sans-serif}}
.set{{flex:none;color:{YEL};display:block}}'''
def place(m):                                # fit the figure between the name and the ability box
    T,B=m["top"],max(m["bot"],m["hz"]+105); k=min(250/1024,242/(B-T)); return k,max(294-1280*k,45+(243-(B-T)*k)/2-T*k)
def colours(racers): return "".join(f"\n.k{n} .fx{{color:{t}}}.k{n} .an{{background:{i};color:{a}}}.k{n} .no{{background:{o}}}.k{n} .set{{color:{i}}}" for n,_,_,_,_,_,o,_,i,t in racers for a in ["#b3124e" if n==1 else t])
def picture(key,canvas):                     # the canvas links its uploaded copy, the page embeds the file
    p=HERE/"illustrations"/f"{key}.jpg"
    if not canvas: return "data:image/jpeg;base64,"+b64(p)
    sha,url=CANVAS_IMAGES.get(key,("",""))
    if hashlib.sha256(p.read_bytes()).hexdigest()!=sha: sys.exit(f"{p.name} differs from its copy on the canvas: upload it and update canvas_images.json")
    return url
def card(r_,racers,symbol,canvas):
    no,of=racers.index(r_)+1,len(racers)       # printed as no/of
    n,name,ab,text,SKY,_,OUT,INN,YEL,_=r_; key=slug(n,name); alt=f'{name} in a silly race scene'; k,ty=place(LAYOUT[key]); b=picture(key,canvas); a=art_hole(); fx=rr(X0,F,X1-X0,Y1-F,R); e=EDGE; m=e+BAND; q=m+L
    return f'''<article class="c k{n}" aria-label="{html.escape(name)}">
<svg viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{alt}">
<defs><clipPath id="a{n}"><path d="{a}"/></clipPath><clipPath id="f{n}"><path d="{fx}"/></clipPath></defs>
<path d="{rr(0,0,W,H,O)}" fill="{K}"/><path d="{rr(e,e,W-2*e,H-2*e,O-e)}" fill="{OUT}"/><path d="{rr(m,m,W-2*m,H-2*m,O-m)}" fill="{K}"/><path d="{rr(q,q,W-2*q,H-2*q,O-q)}" fill="{INN}"/>
<g clip-path="url(#a{n})"><path d="{a}" fill="{SKY}"/><image href="{b}" x="{140-576*k-(-20*k if n==26 else 0):.2f}" y="{ty:.2f}" width="{1152*k:.2f}" height="{1280*k:.2f}"/></g>
<path d="{fx}" fill="#fffdf2"/>{rings(a,f"a{n}",YEL)}{rings(fx,f"f{n}",YEL)}
</svg>
<h3{' class="long"' if len(name)>14 else ''}>{html.escape(name)}</h3>
<div class="fx"><p{' class="sm"' if len(text)>110 else ''}>{html.escape(text)}</p><div class="an{' lg' if len(ab)>16 else ''}">{html.escape(ab)}</div><div class="no" aria-label="Card {no} of {of}">{symbol()}<span>{no}/{of}</span></div></div>
</article>'''

PAGE='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Myth Marathon: @@TITLE@@</title>
<style>
@@CSS@@
</style>
</head>
<body>
<div style="width:1880px;box-sizing:border-box;background:#8fd16a;font-family:'MM Body',sans-serif;color:#2b1a3f;padding:40px;display:flex;flex-direction:column;gap:28px">
  <header style="display:flex;align-items:baseline;gap:16px;flex-wrap:wrap">
    <h2 style="margin:0;font:400 38px 'MM Title',sans-serif;color:#fff;-webkit-text-stroke:7px #141414;paint-order:stroke fill">@@TITLE@@</h2>
    <p style="margin:0;font-size:15px;font-weight:800;max-width:720px">Every racer has its own colour scheme: sky, ground, frame, ability tab and text.</p>
  </header>
  <div style="display:flex;gap:24px;justify-content:center;flex-wrap:wrap">
@@CARDS@@
  </div>
</div>
</body>
</html>
'''
CANVAS='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Myth Marathon: @@TITLE@@</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
@@CSS@@
</style>
</helmet>
<div style="width:1880px;box-sizing:border-box;background:#8fd16a;font-family:'MM Body',sans-serif;color:#2b1a3f;padding:40px;display:flex;flex-direction:column;gap:28px">
  <header style="display:flex;align-items:baseline;gap:16px;flex-wrap:wrap">
    <h2 style="margin:0;font:400 38px 'MM Title',sans-serif;color:#fff;-webkit-text-stroke:7px #141414;paint-order:stroke fill">@@TITLE@@</h2>
    <p style="margin:0;font-size:15px;font-weight:800;max-width:720px">Every racer has its own colour scheme: sky, ground, frame, ability tab and text.</p>
  </header>
  <div style="display:flex;gap:24px;justify-content:center;flex-wrap:wrap">
@@CARDS@@
  </div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1880,"height":@@HEIGHT@@}}'>
class Component extends DCLogic {
  renderVals() { return {}; }
}
</script>
</body>
</html>
'''
# The canvas serves its own uploaded copies of the fonts and pictures: embedded ones are refused or leave the artboard blank.
CANVAS_IMAGES=json.loads((HERE/"canvas_images.json").read_text())   # illustration: sha256 of the uploaded file, its address
CANVAS_FONTS=("/_blob/656798736180809100ce99b3cbaeb780","/_blob/586bd35076ba326975d4875b84ff5f5d")

if __name__=="__main__":
    canvas="--canvas" in sys.argv[1:]
    title,body=CANVAS_FONTS if canvas else ["data:font/ttf;base64,"+b64(HERE/"fonts"/f) for f in ("TitanOne.ttf","Grandstander.ttf")]
    for racers,name,symbol,page,board,height in SETS:
        css=(CSS+colours(racers)).replace("TITLE_FONT",title).replace("BODY_FONT",body)
        out=HERE/"out"/(board if canvas else page); out.parent.mkdir(exist_ok=True)
        t=(CANVAS if canvas else PAGE).replace("@@TITLE@@",name).replace("@@HEIGHT@@",str(height)).replace("@@CSS@@",css)
        out.write_text(t.replace("@@CARDS@@","\n".join(card(r,racers,symbol,canvas) for r in racers)))
        print(out)
