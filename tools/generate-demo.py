"""Generate original fictional reference art. Never reads an existing vault or user images."""
from pathlib import Path
from PIL import Image, ImageDraw
import math, random
ROOT=Path(__file__).resolve().parents[1]/'docs/demo/assets'
ROOT.mkdir(parents=True,exist_ok=True)
W,H=480,620
def background(top,bottom):
 im=Image.new('RGB',(W,H));d=ImageDraw.Draw(im)
 for y in range(H):d.line((0,y,W,y),fill=tuple(round(a+(b-a)*y/H) for a,b in zip(top,bottom)))
 return im
for index in range(6):
 random.seed(130+index);im=background([(20,45,54),(40,31,61),(30,53,72),(42,38,61),(29,43,51),(44,32,39)][index],(12,17,27));d=ImageDraw.Draw(im)
 for n in range(85):
  x,y=random.randrange(W),random.randrange(340);r=random.choice([1,1,2]);d.ellipse((x-r,y-r,x+r,y+r),fill=(118,144,151))
 gold=(214,181,111);stone=(130,158,164);dark=(28,43,55)
 if index==0:
  d.ellipse((300,66,398,164),fill=(202,188,147));d.polygon([(0,470),(100,400),(185,465),(320,385),(480,470),(480,620),(0,620)],fill=(30,68,79))
  for y in range(480,620,22):d.line((0,y,480,y-40),fill=(46,88,98),width=2)
  d.polygon([(145,525),(170,210),(292,210),(320,525)],fill=stone);d.rectangle((158,180,306,224),fill=gold);d.polygon([(150,180),(232,113),(312,180)],fill=dark)
  d.rectangle((185,143,280,182),fill=(235,211,139));d.polygon([(182,155),(8,100),(8,240)],fill=(81,106,106));d.rectangle((218,452,253,525),fill=dark)
  for y in range(255,430,49):d.rectangle((215,y,252,y+23),fill=dark)
  d.polygon([(90,536),(155,500),(330,500),(400,536)],fill=(92,119,123))
 elif index==1:
  d.ellipse((124,72,354,302),outline=gold,width=3);d.ellipse((161,109,317,265),outline=(117,94,74),width=2)
  d.polygon([(234,227),(134,318),(83,582),(391,582),(339,318)],fill=(63,99,98));d.polygon([(240,285),(167,341),(204,428),(279,428),(315,341)],fill=gold)
  d.ellipse((196,153,282,264),fill=(166,151,137));d.polygon([(184,176),(200,118),(258,109),(292,170),(270,153),(215,153)],fill=(28,31,44));d.rectangle((228,245,254,290),fill=(166,151,137))
  d.polygon([(135,324),(103,402),(147,423),(183,354)],fill=(115,135,130));d.polygon([(314,324),(353,405),(318,428),(280,351)],fill=(115,135,130));d.line((347,227,347,581),fill=gold,width=6);d.polygon([(347,181),(327,236),(347,266),(366,236)],fill=(164,191,175))
 elif index==2:
  for k in range(9):
   x,y=random.randrange(55,410),random.randrange(75,540);points=[(x+math.cos(t*math.pi/5)*random.randint(20,63),y+math.sin(t*math.pi/5)*random.randint(18,49)) for t in range(10)];d.polygon(points,fill=(124,158,146),outline=gold)
  for y in range(100,600,60):d.arc((28,y,440,y+80),0,180,fill=(62,98,112),width=1)
  d.line((70,65,70,145),fill=gold,width=2);d.line((35,105,105,105),fill=gold,width=2);d.polygon([(70,57),(63,105),(70,92),(78,105)],fill=gold)
 elif index==3:
  d.ellipse((136,100,344,308),outline=gold,width=18);d.ellipse((168,132,312,276),outline=(111,155,153),width=6);d.polygon([(240,155),(279,205),(240,253),(201,205)],fill=(104,160,159));d.rectangle((223,300,257,526),fill=gold);d.rectangle((249,443,327,467),fill=gold);d.rectangle((249,495,303,519),fill=gold)
  for t in range(12):
   a=t*math.pi/6;d.line((240+115*math.cos(a),204+115*math.sin(a),240+133*math.cos(a),204+133*math.sin(a)),fill=(136,121,102),width=3)
 elif index==4:
  d.ellipse((288,50,385,147),fill=(186,194,167));d.polygon([(65,510),(416,510),(369,555),(104,553)],fill=(85,112,114));d.rectangle((88,245,391,509),fill=(95,125,128));d.polygon([(65,250),(240,142),(416,250)],fill=(172,159,122))
  for x in [113,176,239,302,365]:
   d.rectangle((x,292,x+22,486),fill=(189,183,154));d.rectangle((x-5,282,x+27,301),fill=gold)
  d.rectangle((211,367,275,509),fill=(26,49,64));d.ellipse((212,334,275,394),fill=(26,49,64))
  d.line((111,550,141,620),fill=(121,145,145),width=5);d.line((365,550,339,620),fill=(121,145,145),width=5)
 else:
  d.polygon([(105,123),(240,79),(375,123),(359,350),(310,446),(240,535),(170,446),(121,350)],fill=(106,89,85),outline=gold,width=8);d.polygon([(134,146),(240,110),(346,146),(331,338),(288,416),(240,479),(192,416),(149,338)],fill=(44,67,74),outline=(135,131,104),width=3)
  d.ellipse((179,222,301,344),fill=gold);d.ellipse((204,247,276,319),fill=(54,83,88))
  for t in range(12):
   a=t*math.pi/6;d.line((240+77*math.cos(a),283+77*math.sin(a),240+101*math.cos(a),283+101*math.sin(a)),fill=gold,width=5)
 d.rectangle((16,16,W-17,H-17),outline=(100,114,120),width=1)
 im.save(ROOT/(str(index)+'.png'),optimize=True)
print('Generated six fictional images; no personal data was read.')
