import sys;from PIL import Image
o=sys.argv[1];ims=[Image.open(f).convert('RGB') for f in sys.argv[2:]];h=900;ims=[i.resize((int(i.width*h/i.height),h)) for i in ims];W=sum(i.width+12 for i in ims);s=Image.new('RGB',(W,h),(255,0,255));x=0
for i in ims:s.paste(i,(x,0));x+=i.width+12
s.save(o,quality=88)
