from PIL import Image, ImageDraw, ImageFont
import glob
fr=glob.glob('/usr/share/fonts/**/DejaVuSans.ttf',recursive=True)[0]; fb=glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)[0]
em=glob.glob('/usr/share/fonts/**/NotoColorEmoji.ttf',recursive=True)[0]; E=ImageFont.truetype(em,109)
F=ImageFont.truetype(fr,30); B=ImageFont.truetype(fb,30); S=ImageFont.truetype(fr,24)
bien=["🔎 Revisión · 25-12 12:39","","✅ Sitio v216","✅ ESPN: 5 partidos hoy (5 por jugar)","✅ Bots activos: traductor, comandos,","     despertador","✅ Lesiones: último cambio hace 29 min ·","     vuelta hace 4 min","✅ Datos del día: 25-12 06:00","✅ Imágenes de partidos: ayer no hubo","     partidos","✅ Disco de la VM: 5% usado","","Todo bien 🍎"]
mal=["🔎 Revisión · 25-12 12:39","","⚠️ Sitio: en línea v215, debería ser v216","✅ ESPN: 5 partidos hoy (5 por jugar)","⚠️ Bots caídos: traductor (inactive)","⚠️ Lesiones: el cron no corre bien hace","     40 min · log: fatal: unable to access","     'https://github.com/...'","✅ Datos del día: 25-12 06:00","✅ Imágenes de ayer: 5 de 5","✅ Disco de la VM: 5% usado","","3 cosas para mirar"]
def burbuja(lineas, titulo):
    W,lh=720,42; h=len(lineas)*lh+70
    im=Image.new('RGB',(W+60,h+150),(14,22,33)); d=ImageDraw.Draw(im)
    d.text((30,20),titulo,fill=(255,210,63),font=B)
    d.rounded_rectangle((W-150,80,W+30,130),22,fill=(118,106,200)); d.text((W-120,88),"/revisar",fill='white',font=F)
    d.rounded_rectangle((30,150,W+10,150+h-20),22,fill=(33,45,59)); y=170
    for l in lineas:
        x=52; fnt=B if l.startswith('🔎') else F
        for ch in l:
            if ch=='\ufe0f': continue
            if ord(ch)>0x2500:
                g=Image.new('RGBA',(136,128)); ImageDraw.Draw(g).text((0,0),ch,font=E,embedded_color=True)
                g=g.resize((32,30)); im.paste(g,(int(x),y+4),g); x+=38; continue
            d.text((x,y),ch,fill='white',font=fnt); x+=d.textlength(ch,font=fnt)
        y+=lh
    d.text((W-60,150+h-55),"12:39",fill=(140,155,170),font=S)
    return im
a=burbuja(bien,"Todo bien"); b=burbuja(mal,"Si algo falla (ejemplo)")
s=Image.new('RGB',(a.width+b.width,max(a.height,b.height)),(14,22,33)); s.paste(a,(0,0)); s.paste(b,(a.width,0)); s.save('revisar.jpg',quality=88)
