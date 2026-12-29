"""Build Rin's fitted costume and portrait in Blender. Source coordinates are bone-local, Y up."""
import bpy
import bmesh
import json
import math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
palette = json.loads((root / 'rig/palette.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
result = {}
materials = {}

def mesh(parent, paint, points, faces):
    # Keep hard ridges. Repair winding for mirrored panels before exporting.
    geom = bpy.data.meshes.new(parent + '.' + paint)
    geom.from_pydata(points, [], faces)
    assert not geom.validate()
    bm = bmesh.new()
    bm.from_mesh(geom)
    assert all(e.is_manifold for e in bm.edges), geom.name
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='FIXED')
    assert bm.calc_volume(signed=True) > 0.00001, geom.name
    bm.to_mesh(geom)
    bm.free()
    obj = bpy.data.objects.new(geom.name, geom)
    bpy.context.collection.objects.link(obj)
    if paint not in materials:
        mat = bpy.data.materials.new(paint)
        rgb = bytes.fromhex(palette[paint].split()[2])
        mat.diffuse_color = tuple((c/255)**2.2 for c in rgb) + (1,)
        materials[paint] = mat
    geom.materials.append(materials[paint])
    # Merge like-coloured shells per bone to reduce traversal in the software rasterizer.
    pos, idx = result.setdefault(parent, {}).setdefault(paint, [[], []])
    start = len(pos)//3
    pos.extend(round(x, 4) for p in geom.vertices for x in p.co)
    idx.extend(start+i for f in geom.polygons for i in f.vertices)

def rings(parent, paint, sections):
    n = len(sections[0])
    sides = []
    for j in range(1, len(sections)):
        for i in range(n):
            a = (j-1)*n + i
            b = (j-1)*n + (i+1)%n
            sides.append((a,b,b+n,a+n))
    ends = [tuple(range(n)), tuple(range((len(sections)-1)*n,len(sections)*n))]
    mesh(parent, paint, sum(sections, []), sides+ends)

def contour(parent, paint, rows, count=12):
    # [height, centre X, centre Z, forward radius, side radius]
    angles = [2*math.pi*i/count for i in range(count)]
    rings(parent,paint,[[(x+rx*math.cos(a),y,z+rz*math.sin(a)) for a in angles]
                        for y,x,z,rx,rz in rows])

def lock(parent, paint, path, across=(0,0,1)):
    # A lenticular section on a transported frame. The ridge catches a single clean highlight.
    sections=[]
    width=Vector(across)
    for i,(*xyz,w,d) in enumerate(path):
        tangent=(Vector(path[min(i+1,len(path)-1)][:3])-Vector(path[max(0,i-1)][:3])).normalized()
        width=(width-width.dot(tangent)*tangent).normalized()
        normal=tangent.cross(width)
        sections.append([tuple(Vector(xyz)+width*w*u+normal*d*v)
                         for u,v in [(-1,0),(-.38,.84),(.27,1), (1,0),(.22,-.84),(-.42,-.8)]])
    rings(parent,paint,sections)

def mirror(path,h):
    return [(x,y,z*h,w,d) for x,y,z,w,d in path]

def head():
    contour('head','porcelain',[(-5.55,3.72,0,.83,1.03),(-4.85,2.66,0,2.12,2.87),
        (-3.2,1.42,0,3.88,4.22),(-1.12,.86,0,4.66,5.12),(1.53,.46,0,5.12,5.26),(4.3,0,0,3.8,3.86)],16)
    contour('head','pearl',[(-3.95,-3.56,0,3.16,4.25),(-.1,-2.52,0,5.03,6.27),
        (2.66,-1.06,0,6.72,6.78),(5.33,-1.62,0,5.59,5.47),(7.02,-1.9,0,3.38,3.54),(7.63,-1.86,0,1.33,1.38)],16)
    # Part the fringe above the brow. Different sweep lengths on the two sides.
    for h in (-1,1):
        lock('head','pearl',mirror([(-1.4,6.72,1.55,2.19,1.01),(2.93,5.21,1.73,2.47,1.45),
            (5.07,3.45,2.86,2.13,1.12),(5.09,1.67,4.04,1.49,.99),(3.64,-.57,5.32,.18,.14)],h))
        lock('head','haze',mirror([(1.34,3.69,5.29,2.48,1.55),(2.25,.35,5.42,1.75,1.16),
            (1.9,-3.8,5.06,1.57,1.0),(-.32,-7.73,5.16,.09,.08)],h),(1,0,0))
        lock('head','pearl',mirror([(2.5,3,4.9,1.49,.91),(3.31,-1.27,5.66,1.35,.88),
            (2.13,-5.9,5.67,1.06,.57),(2.78,-8.4-h,4.8,.07,.07)],h),(1,0,0))
        lock('head','pearl',mirror([(-2.34,4.39,5.54,1.71,1.03),(-4.74,.72,5.35,1.68,1.36),
            (-6.25,-1.9,5.52,.93,.74),(-9.04,-2.72,6.11,.1,.1)],h),(1,0,0))
    lock('head','pearl',[(1.1,6.31,-1.44,1.79,.88),(4.22,4.32,-1.09,1.9,1.24),
        (5.87,2.41,-.41,1.39,.76),(6.18,.66,.55,.73,.63),(5.95,-.73,.49,.06,.09)])
    lock('head','frost',[(1.4,6.69,1.34,.66,.34),(4.5,4.9,2.96,.8,.36),
        (5.53,3.06,4.36,.38,.27),(5.39,2.32,4.79,.04,.04)])
    lock('head','haze',[(-.53,6.96,-1.42,.35,.38),(2.86,5.44,-1.9,.51,.42),(5.67,2.73,-2.24,.08,.09)])

    # A swept crown and two return curls, attached to the terminal links.
    lock('head','pearl',[(1.1,5.4,2.51,1.35,.95),(-1.37,7.63,1.17,1.59,.84),
         (-4.91,7.28,.6,.92,.62),(-7.39,5.51,.8,.05,.06)])
    lock('fall_4','pearl',[(.21,-.2,.4,1.1,1.15),(-.89,-4.96,.52,1.43,1.29),
          (-3.23,-8.24,.76,.88,.78),(-3.65,-11.56,.94,.46,.4),(-2.02,-14.34,.89,.06,.06)])
    lock('wisp_3','frost',[(.41,-1.12,.52,.82,1.13),(2.2,-4.63,.86,1.07,1.23),
          (2.67,-8.28,.89,.74,.71),(1.71,-11,.57,.28,.35),(-.45,-12.9,.5,.07,.05)])

def mantle():
    # Continuous bell cape over the clavicles. Long at the back, split in front, pointed on the sides.
    def point(i,t,scale=1):
        a=i*math.pi/12
        x,z=math.cos(a),math.sin(a)
        ridge=.32*math.sin(6*a+.4)
        drop=4.2 + 3.2*abs(z)**4 + 2.3*max(0,-x) - 1.15*max(0,x)**10
        rx=(2.8+3.1*t+ridge*t)*scale
        rz=(3.29+5.78*t+ridge*t)*scale
        return (rx*x-.62*t,16.91-t*drop,rz*z)
    # Cap the hollow collar and hem separately, never across the arm opening.
    for color,ta,tb,k in [('mantle',0,.90,1),('brocade',.895,1.01,1.004)]:
        cross = [(ta,k),((ta+tb)/2,k+.049),(tb,k),(tb,k-.085),(ta,k-.085)]
        # Ring section travels around a closed loop.
        pts=[point(i,t,scale) for i in range(24) for t,scale in cross]
        m=len(cross)
        faces=[]
        for i in range(24):
            for j in range(m):
                a=i*m+j
                b=i*m+(j+1)%m
                faces.append((a,b,(b+m)%len(pts),(a+m)%len(pts)))
        mesh('spine',color,pts,faces)
    for h in (-1,1):
        lock('spine','mantle',mirror([(1.46,16.64,3.84,1.55,.65),
             (2.74,14.16,5.34,1.99,1.31),(1.93,11.05,7.46,1.7,.88),(.12,9.39,8.12,.13,.13)],h),(1,0,0))
        lock('spine','brocade',mirror([(2.51,16.23,3.36,.55,.37),
            (3.81,13.38,4.92,.6,.48),(3.65,11.48,6.27,.09,.15)],h),(1,0,0))
        # Ivory boot turn-down with a dark inset underneath.
        contour('shin'+str(h),'mantle',[(-4.51,-.19,0,2.48,2.49),(-3.37,0,0,2.68,2.62),(-1.42,0,0,2.86,2.79)],9)
        lock('shin'+str(h),'brocade',[(2.23,-1.81,h*.68,.42,.49),(2.37,-3.5,h*.68,.53,.43),
            (1.91,-5.79,h*.75,.06,.17)])
        # The lower edge flares and twists outward. Each segment carries its share
        # of the red reverse and gold piping, with the root inside the previous one.
        widths=[1.93,3.43,3.98,3.27,.14]
        sweep=[0,-.36,-.67,-1.59,-3.42] if h>0 else [0,.25,1.37,2.27,3.66]
        roll=[-.05,.08,.34,.59,.72]
        for j in range(4):
            panel='panel'+str(h)+'_'+str(j)
            def panel_section(i,u,v,y):
                x=widths[i]*u
                z=v*(.21+.79*min(1,widths[i]/1.7))
                return (sweep[i]+x*math.cos(roll[i])-z*math.sin(roll[i]),y,
                        h*(.68+(.29 if i==2 else 0)+x*math.sin(roll[i])+z*math.cos(roll[i])))
            for pigment,section in [
                ('mantle',[(-1,0),(-.36,1.36),(.27,1.48),(.74,.79),(.51,-.43),(-.28,-.85)]),
                ('lining',[(.22,1.23),(.69,1.15),(1.38,.23),(.76,-.62),(.11,-.38)]),
                ('brocade',[(.23,1.35),(.31,1.71),(.52,1.66),(.55,1.06)])]:
                rings(panel,pigment,[[panel_section(i,u,v,y) for u,v in section]
                      for i,y in [(j,.46),(j+1,-6.24)]])
        # The diagonal inset is shaped, not a painted stripe on the forearm.
        contour('forearm'+str(h),'brocade',[(-6.87,.1,0,1.94,1.94),(-6.21,.1,0,2.07,2.07)],8)
        lock('forearm'+str(h),'mantle',[(1.65,-1.13,h*.53,.26,.33),(1.88,-2.73,h*.75,.91,.52),
            (1.72,-4.9,h*.93,.66,.51),(1.75,-6.22,h*.44,.09,.13)])
    # Small fold sweeping back from the waist. Its root stays under the tied cord.
    for h in (-1,1):
        lock('pelvis','plum',mirror([(1.2,3.63,4.61,.96,.64),
          (-2.02,4.46,5.42,1.12,.73),(-5.1,4.79,5.31,.12,.12)],h),(0,1,0))

head()
mantle()
out=root/'rig/rin-form.json'
out.write_text(json.dumps(result,separators=(',',':'))+'\n')
print('Rin fitted sections',len(result),'bones',sum(len(g) for g in result.values()),'batches')
