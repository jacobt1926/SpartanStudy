from plan import *
import math
import sys
data={}
def solid(p,z,h,m):
 for g in s.get_parts(p):
  if g.area<.0001:continue
  g=s.orient_polygons(g)
  v,f=data.setdefault(group+' | '+m,([],[]))
  def face(pts):
   f.append(list(range(len(v),len(v)+len(pts))))
   v.extend((x-15,y+75,b) for (x,y),b in pts)
  for t in s.get_parts(s.constrained_delaunay_triangles(g)):
   c=list(s.orient_polygons(t).exterior.coords)[:3]
   face([(a,z+h) for a in c]);face([(a,z) for a in c[::-1]])
  for r in [g.exterior,*g.interiors]:
   for a,b in zip(r.coords,r.coords[1:]):face([(a,z),(b,z),(b,z+h),(a,z+h)])
def box(x,y,w,l,z,h,m):solid(s.box(x,y,x+w,y+l),z,h,m)
group='Podium'
shell=s.union_all([p for d,p in rooms]).buffer(.8,join_style=2).buffer(-.58,join_style=2).simplify(.48)

# Keep the one-storey podium and covered links only around B.
north,central=sorted((s.Polygon(g.exterior) for g in s.get_parts(shell)
                      if g.area>40 and g.centroid.x<40),key=lambda g:-g.centroid.y)
tower=rotate(s.box(-28,-10.35,28.2,10.95),30.3,(0,0))
tower=translate(tower,66,-114.6)
annex=translate(rotate(s.box(-14.1,-14.1,14.1,14.1),-14.7,(0,0)),77.5,-145.6)
link=s.Polygon([(65,-125),(69,-123),(73,-132),(68,-133)])
base=s.union_all(a).buffer(.15).buffer(-.15).simplify(.28)
base=base.intersection(s.box(-45,-130,60,-12)).difference(tower.union(annex))
base=base.difference(s.box(-46,-20,6.8,-11)).difference(north).union(link).buffer(0)

solid(base,0,4.6,'Brick')
solid(base.buffer(.13).simplify(.2),4.6,.21,'Limestone')
solid(base.buffer(-.22).simplify(.2),4.81,.05,'Roof')
for level,z in [('02',4.9),('03',9.1)]:
 group='Level '+level
 for d,p in rooms:
  if d['FLOOR']!=level:continue
  m='Oak' if 'HW' in d['ROOM'] else 'Slate' if d['ROOM'].startswith(('SW','EL')) else 'Floor'
  solid(p,z,.13,m)
  if m!='Oak':solid(p.difference(p.buffer(-.115,join_style=2)),z+.13,1.05,'Plaster')
group='Podium'
for g in s.get_parts(base):
 if g.area<20:continue
 c=list(s.orient_polygons(g).exterior.coords)
 for (x,y),(X,Y) in zip(c,c[1:]):
  L=math.hypot(X-x,Y-y)
  if L<4:continue
  u,v=(X-x)/L,(Y-y)/L
  n=int(L/2)
  for j in range(n):
   i=(j+.5)*L/n
   line=s.LineString([(x+u*t+.05*v,y+v*t-.05*u) for t in (i-.78,i+.78)])
   solid(line.buffer(.08,cap_style=2),.75,2.48,'Glass')
   solid(line.buffer(.12,cap_style=2),.65,.1,'Limestone')

group='Envelope'
for wing,g,H in [('A',north,13.2),('B',central,17.5),('C',tower,29.3),('D',annex,13.2)]:
 bwing=wing=='B'
 bottom=4.86 if bwing else 0
 solid(g.difference(g.buffer(-.16)),bottom,H-bottom,'Brick')
 solid(g.buffer(.16,join_style=2),H,.24,'Limestone')
 solid(g.buffer(-.18),H+.24,.09,'Roof')
 c=list(s.orient_polygons(g).exterior.coords)
 for (x,y),(X,Y) in zip(c,c[1:]):
  L=math.hypot(X-x,Y-y)
  if L<2.4:continue
  u,v=(X-x)/L,(Y-y)/L
  def panel(i,w,z,h,m,depth=.09):
   def pt(t,r):return (x+u*t+v*r,y+v*t-u*r)
   solid(s.Polygon([pt(i,-.04),pt(i+w,-.04),pt(i+w,depth),pt(i,depth)]),z,h,m)
  if bwing and ((x+X)/2>26 or (y+Y)/2>-26 or (x+X)/2<4):
   panel(0,L,4.88,H-4.88,'Glass')
   n=round(L/1.45)
   for j in range(n+1):panel(j*L/n,.075,4.9,H-4.9,'Frame',.22)
   for z in [5,8.1,9.1,12.3,13.3,16.5]:panel(0,L,z,.13,'Frame',.21)
   for i in [0,L-min(1.4,L*.15)]:panel(i,min(1.4,L*.15),4.86,H-4.86,'Limestone',.32)
   continue
  if wing=='A' and L>14:
   bays=round(L/8)
   for bay in range(bays):
    for offset in (-1.38,0,1.38):
     i=(bay+.5)*L/bays+offset-.5
     panel(i-.08,1.16,.45,12.6,'Limestone')
     for z in (1,5.68,9.8):
      panel(i,1,z,2.48,'Glass',.13)
      panel(i,1,z+.55,.075,'Frame',.16)
   continue
  n=max(1,round(L/(3.25 if bwing else 2.15)))
  for j in range(n):
   w=min(L/n*.48,1.18);i=(j+.5)*L/n-w/2
   for k in range(0 if bwing else -1,round((H-4.86)/4.15)):
    z=5.68+k*4.12 if k>=0 else 1.0
    panel(i-.07,w+.14,z-.12,2.64,'Limestone')
    panel(i,w,z,2.41,'Glass',.13)
    panel(i,w,z+.55,.075,'Frame',.16)
group='Roof plant'
# Long brick mechanical enclosure above C and low L-shaped screen above D.
plant=translate(rotate(s.box(-24,-5,24,5),30.3,(0,0)),66,-114.6)
solid(plant,29.63,3.7,'Brick')
solid(plant.buffer(.13,join_style=2),33.33,.18,'Roof')
screen=s.box(-8,-7,8,7).difference(s.box(-9,-8,4,3))
screen=translate(rotate(screen,-14.7,(0,0)),77.5,-145.6)
solid(screen,13.53,1.45,'Frame')
solid(screen.buffer(-.15),14.98,.1,'Metal')
for x,y,w,l in [(9,-108,13,50)]:
 z=17.83
 box(x,y,w,l,z,2.8,'Metal')
 for j in range(7):box(x-.03,y-.03,w+.06,l+.06,z+.35*j,.045,'Frame')
 box(x+1,y+2,w*.65,6,z+2.8,.75,'Roof')
group='Atrium'
for x,y,w,l in [(27.55,-105,.22,18),(27.55,-55,.22,16),(4.6,-81,.3,10)]:
 box(x,y,w,l,.05,4.51,'Glass')
 for j in range(l+1):box(x-.08,y+j,w+.16,.07,0,4.6,'Frame')
box(-1,-80,6,8,3.72,.42,'Limestone')
box(28,-55,4,15,3.8,.36,'Metal')
for y in [-54,-41]:box(30.8,y,.32,.32,0,3.8,'Frame')
if __name__ == '__main__' and '--cutaway' in sys.argv:
 # Match solid()'s local coordinates. Leave a lip over the facade frames.
 footprint = s.union_all([north, central, tower, annex, *(p for d,p in rooms
                          if d['FLOOR'] in ('02','03'))]).buffer(.33, join_style=2)
 outlines = [[[round(x-15, 3), round(y+75, 3)] for x,y in g.exterior.coords]
             for g in s.get_parts(footprint)]
 with open('../../mobile/assets/models/wells-slab.json', 'w') as output:
  json.dump(outlines, output, separators=(',', ':'))
else:
 json.dump(data,open('mesh.tmp','w'))



