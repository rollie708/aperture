import base64, os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
G='/usr/share/fonts/truetype/google-fonts/ofl/'
uni=list(range(0x20,0x7f))+[0xa0,0xb7,0xb1,0xd7,0xb0,0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x2026,0x2212,0x2248,0x2264,0x2265,0x3c3,0x3c1,0x2191,0x2193,0x2190,0x2192]
out=[]
def go(font,fam,w,u):
    o=subset.Options(); o.layout_features=['kern','liga','tnum','case','zero','ccmp','mark','lnum']; o.flavor='woff'; o.hinting=False; o.name_IDs=[1,2,13,14]; o.notdef_outline=True
    s=subset.Subsetter(o); s.populate(unicodes=u); s.subset(font); p=f'/tmp/{fam.replace(" ","")}{w}.woff'; subset.save_font(font,p,o); b=open(p,'rb').read(); print(fam,w,len(b))
    out.append(f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:block;src:url(data:font/woff;base64,{base64.b64encode(b).decode()}) format('woff')}}")
for n,w in (('Regular',400),('Medium',500),('SemiBold',600)): go(TTFont(G+f'firasans/FiraSans-{n}.ttf'),'Fira Sans',w,uni)
go(TTFont(G+'firasans/FiraSans-Light.ttf'),'Fira Sans',300,[0x3c3,0x3c1,0x20])
for w in (300,500): go(instancer.instantiateVariableFont(TTFont(G+'montserrat/Montserrat[wght].ttf'),{'wght':w}),'Montserrat',w,uni)
open('src/fonts.css','w').write('\n'.join(out))
