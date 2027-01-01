"""Cut a guest out of its picture, for guests.py. Needs Pillow.

    python3 cut.py dracula      # originals/guests/raw/dracula.png, drawn on nothing, to originals/guests/dracula.png
    python3 cut.py horseman:flip   # the same, mirrored
"""
import pathlib,sys
from PIL import Image
G=pathlib.Path(__file__).parent/"originals/guests"

def crop(im):
    im.putalpha(im.getchannel("A").point(lambda a: 0 if a<90 else 255 if a>225 else a))
    return im.crop(im.getchannel("A").point(lambda a: 255 if a>120 else 0).getbbox())

for name in sys.argv[1:]:
    name,_,flip=name.partition(":"); im=crop(Image.open(G/"raw"/f"{name}.png").convert("RGBA"))
    if flip: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save(G/f"{name}.png"); print(name,im.size)
