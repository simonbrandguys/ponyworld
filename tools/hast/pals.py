# Målar pälsens hårstrån som en bild som kan upprepas åt alla håll: prov/assets/pals.webp. R och G är lutningen, B är hårstråets ton. Stråna ligger längs höjden i bilden.
# Kör från repots rot: python3 tools/hast/pals.py   (kräver numpy, scipy och pillow). Fungerar lika bra på andra djur med kort päls.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S=512;R=np.random.default_rng(7);H=np.zeros((S,S));T=np.zeros((S,S))
def stra(n,lang,bred,hojd):
  for _ in range(n):
    L=int(lang*R.uniform(.6,1.4));x0,y0=R.uniform(0,S,2);lut=R.normal(0,.13);boj=R.normal(0,.10);t=np.arange(L)/L;x=x0+(lut*t+boj*t*t)*L;y=(y0+np.arange(L)).astype(int)%S
    w=bred*R.uniform(.7,1.3)*(1-.75*t);h=hojd*np.sin(np.pi*np.minimum(1,t*1.4+.08))*R.uniform(.5,1);ton=R.uniform(-1,1)
    for d in range(-int(bred*2)-1,int(bred*2)+2):
      xi=np.floor(x).astype(int)+d;q=np.maximum(0,1-((xi-x)/np.maximum(w,.6))**2);k=xi%S;v=h*q;m=(v>H[y,k]*.9)&(q>0);H[y[m],k[m]]=H[y[m],k[m]]*.35+v[m];T[y[m],k[m]]=T[y[m],k[m]]*.4+ton*.6
stra(700,130,7,.55);stra(5200,62,1.9,1.)
H-=gaussian_filter(H,40,mode='wrap');H=gaussian_filter(H,.6,mode='wrap');T=gaussian_filter(T,(1.2,.5),mode='wrap')
gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2;gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2;e=lambda a,s:np.uint8(np.clip(a/s*.5+.5,0,1)*255)
Image.fromarray(np.dstack([e(gx,.5),e(gy,.5),e(.55*H/H.std()/2.2+.55*T/T.std()/2.2,1.)])).save('prov/assets/pals.webp',quality=82,method=6)
