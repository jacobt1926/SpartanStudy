import json,shapely as s
from shapely.affinity import rotate,translate
def read(file):
 for f in json.load(open(file+'.json'))['features']:
  r=f['geometry']['rings']
  yield f['attributes'],rotate(translate(s.Polygon(r[0],r[1:]),-706170,-4733700),29.7,(0,0)).buffer(0)
a=[p for d,p in read('additions')]
rooms=list(read('rooms'))
def show(p):print([(round(x),round(y)) for x,y in p.simplify(1.5).exterior.coords])
if __name__=='__main__':
 for p in a:show(p)
 print(len(rooms))
 for k in 'ABC':
  p=s.union_all([p for d,p in rooms if d['ROOM'].startswith(k) and d['FLOOR']=='02']).buffer(.6).buffer(-.6)
  for g in s.get_parts(p):
   if g.area>50:print(k);show(g)
