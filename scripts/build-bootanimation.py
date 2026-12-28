#!/usr/bin/env python3
"""Build original indexed PNG frames. Only the light palette changes per frame."""
import argparse
import math
from pathlib import Path
import runpy
import struct
import zipfile
import zlib

try:
    from PIL import Image, ImageDraw
except ImportError:
    Image = None


def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))


class Plate:
    """A fixed-resolution design space centered on the display."""
    def __init__(self, width, height, wallpaper, classic=False):
        self.w, self.h = width, height
        self.scale = min(width / 720, height / 840)
        self.image = Image.new('P', (width, height)) if Image else bytearray(width * height)
        if Image:
            self.pen = ImageDraw.Draw(self.image)
        if wallpaper:
            for i in range(32):
                r = 980 - i * 27
                self.poly(16+i, [(-r,0),(-r*.7,-r*.7),(0,-r),(r*.7,-r*.7),
                                 (r,0),(r*.7,r*.7),(0,r),(-r*.7,r*.7)])
            for y in range(-780, 781, 40):
                for x in range(-320, 321, 40):
                    self.box(2, x, y, 2, 2)
        if classic:
            self.emblem()
        else:
            self.helmet()
        self.lettering()

    def helmet(self):
        points = runpy.run_path(str(Path(__file__).with_name("helmet.py")))["points"]
        for x, y, _, green, _, role in points():
            level = round(green * 15 / (242 if role == 1 else 255))
            offset = 0 if role == 1 else 15 if role == 4 else 30
            self.box(135 + offset + level, (x-64)*4.5, (y-64)*4.5-40, 4, 4)


    def poly(self, ink, points):
        points = [(round(self.w/2 + x*self.scale), round(self.h/2 + y*self.scale))
                  for x, y in points]
        if Image:
            self.pen.polygon(points, fill=ink)
            return
        edges = list(zip(points, points[1:] + points[:1]))
        ys = [y for _, y in points]
        for y in range(max(0, min(ys)), min(self.h, max(ys))):
            cuts = sorted(round(x1+(y-y1)*(x2-x1)/(y2-y1))
                          for (x1,y1),(x2,y2) in edges if min(y1,y2) <= y < max(y1,y2))
            for a, b in zip(cuts[::2], cuts[1::2]):
                a, b = max(0,a), min(self.w,b+1)
                if b > a:
                    self.image[y*self.w+a:y*self.w+b] = bytes([ink])*(b-a)

    def box(self, ink, x, y, w, h):
        self.poly(ink, [(x,y),(x+w,y),(x+w,y+h),(x,y+h)])

    def emblem(self):
        for side in (-1, 1):
            def facet(ink, *points):
                self.poly(ink, [(side*x,y) for x,y in points])

            # Range marks, brow, cheek plates and recessed chin vents.
            for y in (-235, 155):
                self.box(4, side*213, y, side*32, 2)
                self.box(4, side*245, y, side*2, 26 if y < 0 else -26)
            for i in range(-4, 5):
                self.box(8 if not i else 3, side*255, -52+i*12, side*(22 if not i else 7), 2)
            facet(6, (0,-256),(86,-244),(158,-187),(186,-99),(164,55),(85,140),(0,173))
            facet(2, (0,-253),(85,-241),(155,-185),(183,-97),(161,54),(82,138),(0,170))
            facet(5, (0,-250),(83,-238),(150,-185),(110,-177),(0,-200))
            facet(3, (0,-247),(76,-235),(110,-177),(0,-198))
            facet(4, (0,-190),(104,-169),(145,-111),(0,-88))
            facet(1, (0,-190),(21,-186),(11,-108),(0,-92))
            facet(5, (115,-171),(153,-181),(179,-106),(154,-113))
            facet(1, (0,-81),(180,-101),(150,-4),(70,31),(0,3))
            facet(4, (183,-78),(201,-57),(195,12),(170,33))
            facet(7, (188,-50),(194,-43),(189,-5),(183,1))
            facet(5, (158,-17),(161,42),(86,119),(104,57))
            facet(3, (154,-10),(105,53),(79,50),(66,28))
            facet(1, (0,10),(58,29),(96,66),(74,135),(0,165))
            facet(4, (0,17),(49,34),(68,72),(30,58),(0,59))
            facet(3, (0,65),(32,64),(81,83),(66,132),(0,157))
            facet(5, (0,145),(62,121),(61,131),(0,155))
            for i in range(4):
                x = 10 + i*15
                facet(1, (x,76+i*3),(x+8,78+i*3),(x+4,126-i*5),(x-3,128-i*5))
            # Each horizontal strip receives its own palette entry.
            for i in range(72):
                y = i-92
                inner = max(0, (25-i)*6.25, (i-54)*3.2)
                outer = min(165-i*.38, 156-(i-25)*.43, 146-(i-55)*4.7)
                facet(64+i, (inner,y),(outer,y),(outer,y+1),(inner,y+1))
            facet(8, (0,-69),(166,-96),(157,-86),(0,-61))
            facet(7, (0,-36),(67,-23),(134,-42),(70,-16))

    def lettering(self):
        # Custom angular VISOR OS lettering.
        glyphs = ['10001100011000110001010100101000100','11111001000010000100001000010011111',
                  '11111100001000011111000010000111111','11111100011000110001100011000111111',
                  '11110100011000111110101001001010001']
        for n, g in enumerate([0,1,2,3,4,3,2]):
            for i, bit in enumerate(glyphs[g]):
                if bit == '1':
                    self.box(6 if n < 5 else 8, -171+n*49+(10 if n>=5 else 0)+i%5*7,
                             231+i//5*7, 7, 7)

    def encoder(self):
        pixels = self.image.tobytes() if Image else self.image
        rows = b''.join(b'\0'+pixels[i:i+self.w] for i in range(0,len(pixels),self.w))
        head = b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',self.w,self.h,8,3,0,0,0))
        body = chunk(b'IDAT',zlib.compress(rows, 6))+chunk(b'IEND',b'')
        return lambda colors: head+chunk(b'PLTE',colors)+body


def palette(level, phase):
    colors = [(1,4,8),(3,10,18),(14,30,44),(30,56,74),(51,84,105),
              (104,152,172),(209,240,249),(11,161,201),(92,240,255)] + [(0,0,0)]*7
    colors += [(2+i//5,6+i//2,11+i) for i in range(32)] + [(0,0,0)]*16
    center = 36-32*math.cos(phase)
    for i in range(72):
        distance = abs(i-center)
        glow = math.exp(-distance/9)
        colors.append((218,255,255) if distance < 1.8 else
                      (int(45*glow),int(85+160*glow),int(132+123*glow)))
    # Eyes and blade have independent luminance without changing the geometry.
    blade = .82 + .18 * math.cos(phase)
    eyes = .20 if -.5 < phase < -.22 else 1
    for rgb, gain in [((238, 242, 245), 1), ((182, 255, 46), eyes), ((182, 255, 46), blade)]:
        colors.extend(tuple(c * gain * i / 15 for c in rgb) for i in range(1, 16))
    return bytes(round(c*level) for color in colors for c in color)


def main():
    parser = argparse.ArgumentParser()
    for arg, default in [('width',720), ('height',1600), ('fps',24)]:
        parser.add_argument('--'+arg, type=int, default=default)
    parser.add_argument('--out', type=Path, default=Path('bootanimation.zip'))
    parser.add_argument('--classic', action='store_true', help='Use the original cyan visor')
    parser.add_argument('--wallpaper', type=Path)
    a = parser.parse_args()
    if not (1 <= a.fps <= 120 and 1 <= a.width <= 8192 and 1 <= a.height <= 8192
            and a.width*a.height <= 16_000_000):
        parser.error('Invalid resolution or frame rate')
    if a.wallpaper and (a.wallpaper.resolve() == a.out.resolve() or a.wallpaper.suffix.lower() != '.png'):
        parser.error('Use a separate PNG for wallpaper')
    encode = Plate(a.width, a.height, False, a.classic).encoder()
    with zipfile.ZipFile(a.out, 'w', compression=zipfile.ZIP_STORED) as archive:
        def add(name, data):
            archive.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_STORED)
        add('desc.txt', f'{a.width} {a.height} {a.fps}\np 1 0 part0\np 0 0 part1\n')
        intro, loop = max(2, round(a.fps*.5)), max(4, round(a.fps*1.5))
        for i in range(intro):
            t = (i+1)/intro
            add(f'part0/{i:04}.png', encode(palette(1-(1-t)**3, (t-1)*math.pi)))
        for i in range(loop):
            add(f'part1/{i:04}.png', encode(palette(1, i*math.tau/loop)))
    if a.wallpaper:
        a.wallpaper.write_bytes(Plate(a.width,a.height,True,a.classic).encoder()(palette(1,1.8)))
    print(a.out, a.width, a.height, a.fps, intro+loop)


if __name__ == '__main__':
    main()
