from ctypes import *
import os,glob,json,base64,io,sys
from PIL import Image
os.environ['EGL_PLATFORM']='surfaceless'
e=CDLL('libEGL.so.1');g=CDLL('libGLESv2.so.2')
P=c_void_p
def ints(*a):return (c_int*len(a))(*a)
for n in ['eglGetDisplay','eglCreateContext','eglCreatePbufferSurface']:getattr(e,n).restype=P
d=P(e.eglGetDisplay(0))
assert e.eglInitialize(d,None,None)
cfg=P();num=c_int()
assert e.eglChooseConfig(d,ints(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3038),byref(cfg),1,byref(num)) and num.value
w,h=map(int,os.environ.get('ATLAS_SIZE','1319x1193').split('x'))
s=P(e.eglCreatePbufferSurface(d,cfg,ints(0x3057,w,0x3056,h,0x3038)))
ctx=P(e.eglCreateContext(d,cfg,None,ints(0x3098,3,0x3038)))
assert e.eglMakeCurrent(d,s,s,ctx)
p=g.glCreateProgram()
for file,k in [('vs',35633),('fs',35632)]:
 sh=g.glCreateShader(k)
 g.glShaderSource(sh,1,byref(c_char_p(open(file,'rb').read())),None)
 g.glCompileShader(sh)
 log=create_string_buffer(3000);g.glGetShaderInfoLog(sh,3000,None,log)
 if log.value:print(log.value)
 g.glAttachShader(p,sh)
g.glLinkProgram(p);g.glUseProgram(p)
g.glUniform1i(g.glGetUniformLocation(p,b'diagnostic'),int(sys.argv[2]) if len(sys.argv)>2 else 0)
g.glUniform4f(g.glGetUniformLocation(p,b'view'),*[c_float(float(x)) for x in open('view').read().split()])
for i,name in enumerate([b'meadow',b'hill',b'deep',b'shoal']):
 im=Image.open('assets/sprites/tex-'+name.decode()+'.webp').convert('RGBA')
 t=c_uint();g.glGenTextures(1,byref(t));g.glActiveTexture(33984+i);g.glBindTexture(3553,t)
 g.glTexImage2D(3553,0,6408,512,512,0,6408,5121,im.tobytes());g.glGenerateMipmap(3553)
 g.glUniform1i(g.glGetUniformLocation(p,name),i)
for file,target in [('verts',34962),('ids',34963)]:
 b=c_uint();g.glGenBuffers(1,byref(b));g.glBindBuffer(target,b)
 raw=open(file,'rb').read();g.glBufferData(target,len(raw),raw,35044)
for i in range(3):
 g.glEnableVertexAttribArray(i);g.glVertexAttribPointer(i,[4,3,3][i],5126,0,40,P([0,16,28][i]))
buf=c_uint();g.glGenBuffers(1,byref(buf));g.glBindBuffer(34962,buf)
hard=open('hardness','rb').read();g.glBufferData(34962,len(hard),hard,35044)
g.glEnableVertexAttribArray(3);g.glVertexAttribPointer(3,1,5121,1,0,None)
g.glDrawElements(4,len(raw)//4,5125,None)
out=create_string_buffer(w*h*4);g.glReadPixels(0,0,w,h,6408,5121,out)
assert g.glGetError()==0
im=Image.frombytes('RGBA',(w,h),out.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
im.alpha_composite(Image.open('overlay.png'));im.save('world-'+sys.argv[1]+'.png')
