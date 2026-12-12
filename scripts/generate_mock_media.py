"""Build the bundled sample pack using only the Python standard library."""
import math
import struct
import wave
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'studio' / 'samples'
def chunk(name, data):
    return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data)&0xffffffff)
def plate(name, mode):
    w,h=320,180
    data=bytearray()
    for y in range(h):
        data.append(0)
        for x in range(w):
            a,b=(x-w/2)/h,(y-h/2)/h
            r=math.hypot(a,b); angle=math.atan2(b,a)
            if mode==0:
                distance=abs(math.sin(16*r+1.7*math.cos(angle*3+r*4)))
                glow=math.exp(-12*distance)*math.exp(-1.2*r)
                color=(9+94*glow,16+199*glow,36+212*glow)
            else:
                line=abs(b-.18*math.sin(5*a)-.07*math.sin(12*a))
                glow=math.exp(-20*line)
                color=(27+218*glow,10+105*glow,41+145*glow)
            data.extend(int(max(0,min(255,c))) for c in color)
    (OUT/name).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b''))
def generate():
    OUT.mkdir(parents=True,exist_ok=True)
    plate('Ion field.png',0);plate('Rose current.png',1)
    rate=44100
    with wave.open(str(OUT/'Pulse 120.wav'),'wb') as f:
        f.setparams((2,2,rate,0,'NONE','not compressed'))
        data=bytearray()
        for i in range(rate*2):
            t=i/rate; beat=t%0.5
            tone=math.sin(2*math.pi*(48*beat+1.5*(1-math.exp(-beat*28))))*math.exp(-beat*13)
            right=.78*tone+.09*math.sin(2*math.pi*220*t)*math.exp(-beat*7)
            data.extend(struct.pack('<hh',round(22000*tone),round(22000*right)))
        f.writeframes(data)
def render_video():
    """Rebuild the checked-in four-second VP8 loop with FFmpeg."""
    import subprocess
    subprocess.run(["ffmpeg","-nostdin","-hide_banner","-loglevel","error","-y","-f","lavfi","-i",
        "nullsrc=s=320x180:r=24,geq=lum='44+98*exp(-6*abs(sin(hypot(X-160,Y-90)/15+N/15+sin(atan2(Y-90,X-160)*3))))':cb='158+25*sin(X/54+N/15)':cr='140+65*sin(Y/75+N/15)'",
        "-t","4","-c:v","libvpx","-b:v","260k","-threads","1","-an",str(OUT/"Phase tunnel.webm")],check=True)
if __name__=='__main__':
    import sys
    generate()
    if '--video' in sys.argv: render_video()
