from PIL import Image, ImageDraw, ImageFont
import glob
fr=glob.glob('/usr/share/fonts/**/DejaVuSans.ttf',recursive=True)[0]; fb=glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)[0]
E=ImageFont.truetype(glob.glob('/usr/share/fonts/**/NotoColorEmoji.ttf',recursive=True)[0],109)
F=ImageFont.truetype(fr,29); B=ImageFont.truetype(fb,29); S=ImageFont.truetype(fr,23); T=ImageFont.truetype(fb,30)
def txt(im,d,x,y,l,fnt):
    for ch in l:
        if ch=='\ufe0f': continue
        if ord(ch)>0x2500 or 0x2300<=ord(ch)<=0x23FF:
            g=Image.new('RGBA',(136,128)); ImageDraw.Draw(g).text((0,0),ch,font=E,embedded_color=True); g=g.resize((31,29)); im.paste(g,(int(x),y+4),g); x+=37; continue
        d.text((x,y),ch,fill='white',font=fnt); x+=d.textlength(ch,font=fnt)
def panel(titulo, sub, lineas, botones, hora):
    W,lh=740,41; h=len(lineas)*lh+40
    im=Image.new('RGB',(W+60,h+260+len(botones)*80),(14,22,33)); d=ImageDraw.Draw(im)
    d.text((30,18),titulo,fill=(255,210,63),font=T); d.text((30,60),sub,fill=(160,175,190),font=S)
    y0=110; d.rounded_rectangle((30,y0,W+10,y0+h+30),22,fill=(33,45,59)); y=y0+20
    for l in lineas:
        txt(im,d,52,y,l,B if l.startswith('⚠') or l.startswith('⏸') else F); y+=lh
    d.text((W-70,y0+h-2),hora,fill=(140,155,170),font=S); y=y0+h+45
    for fila in botones:
        n=len(fila); w=(W-20-(n-1)*12)//n
        for k,b in enumerate(fila):
            x=30+k*(w+12); d.rounded_rectangle((x,y,x+w,y+66),18,fill=(43,58,76))
            tw=sum(37 if ord(c)>0x2500 else d.textlength(c,font=F) for c in b if c!='\ufe0f'); txt(im,d,x+(w-tw)/2,y+16,b,F)
        y+=80
    return im
a=panel("Etapa 1 · solo te avisa","El aviso sale igual al canal; a ti te llega con sonido",
  ["⚠️ Aviso RARO ya publicado","Motivo: parte rara «(Achilles)»","",
   "🏥 REPORTE DE LESIONES NBA 🏥","","🚫 Karlo Matkovic (Achilles) - BAJA el","miércoles.","","🍯 Vía @manzanaNBA"],
  [["✏️ Corregir","🗑 Borrar"]],"14:43")
b=panel("Etapa 2 · lo retiene","No sale al canal hasta que lo apruebes (o 15 min)",
  ["⏸ Aviso RARO retenido (no publicado)","Motivo: parte rara «(Achilles)»","Sale solo a las 14:58 si no respondes.","",
   "🚫 Karlo Matkovic (Achilles) - BAJA el","miércoles.","","🍯 Vía @manzanaNBA"],
  [["✅ Publicar así","✏️ Corregir"],["🗑 No publicar"]],"14:43")
s=Image.new('RGB',(a.width+b.width,max(a.height,b.height)),(14,22,33)); s.paste(a,(0,0)); s.paste(b,(a.width,0)); s.save('filtro.jpg',quality=88)
