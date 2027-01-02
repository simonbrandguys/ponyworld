# Gör djupkartan: normaler från den fina formen plus ådror, veck, revben och hovringar.
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter,distance_transform_edt
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
from PIL import Image
S=2048
d=np.load('low.npz');P,N,UV,T=d['P'],d['N'],d['UV'],d['T']   # per hörn: T (n,3) index i P,N; UV (n,3,2)
F=np.load('F.npy');lo=np.array([-.03,-.02,-1.02]);H=float(d['H'])
tid=np.full((S,S),-1,np.int32);bar=np.zeros((S,S,3),np.float32)
for i,uv in enumerate(UV):
  q=uv*S-.5;a=np.maximum(np.floor(q.min(0)).astype(int),0);b=np.minimum(np.ceil(q.max(0)).astype(int)+1,S)
  if (b<=a).any(): continue
  X,Y=np.meshgrid(np.arange(a[0],b[0]),np.arange(a[1],b[1]));A,B,C=q
  D=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
  if abs(D)<1e-9: continue
  w0=((B[1]-C[1])*(X-C[0])+(C[0]-B[0])*(Y-C[1]))/D;w1=((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/D;w2=1-w0-w1
  m=(w0>-1e-3)&(w1>-1e-3)&(w2>-1e-3);tid[Y[m],X[m]]=i;bar[Y[m],X[m]]=np.stack([w0,w1,w2],-1)[m]
M=tid>=0;ti=tid[M];w=bar[M];p=(P[T[ti]]*w[...,None]).sum(1);n=(N[T[ti]]*w[...,None]).sum(1);n/=np.linalg.norm(n,axis=1)[:,None]
print('fyllt',M.mean().round(3),'mm/pixel',(1000*np.sqrt(np.linalg.norm(np.cross(P[T][:,1]-P[T][:,0],P[T][:,2]-P[T][:,0]),axis=1).sum()/2/M.sum())).round(2))
samp=lambda q:map_coordinates(F,((q-lo)/H).T,order=1,mode='nearest')
grad=lambda f,q,e:np.stack([f(q+np.eye(3)[i]*e)-f(q-np.eye(3)[i]*e) for i in range(3)],1)/(2*e)
g=grad(samp,p,H);p2=p-np.clip(samp(p),-.01,.01)[:,None]*g/np.maximum((g*g).sum(1),.2)[:,None]   # ut till den fina ytan
g=grad(samp,p2,H);hn=g/np.maximum(np.linalg.norm(g,axis=1),1e-6)[:,None];bad=(hn*n).sum(1)<.35;hn[bad]=n[bad]
R=np.random.default_rng(4)
noise=[gaussian_filter(R.standard_normal((96,96,96)),1.6,mode='wrap') for _ in range(2)];noise=[q/q.std() for q in noise]
def nz(q,f,i=0): return map_coordinates(noise[i],((q*f*10)%96).T,order=1,mode='wrap')
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def line(pts,wig=.004,seed=0):
  pts=np.array(pts,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];x=np.linspace(0,t[-1],int(t[-1]/.0015)+8);c=PchipInterpolator(t,pts,axis=0)(x)
  k=np.gradient(c,axis=0);k/=np.linalg.norm(k,axis=1)[:,None];e=np.sin(np.pi*x/t[-1]);c=c+np.c_[-k[:,1],k[:,0]]*(wig*e*(np.sin(x*70+seed)+.6*np.sin(x*151+seed*2)))[:,None]
  return c,np.minimum(1,e*2.2)
class Lines:
  def __init__(s,ls):   # (punkter, höjd, bredd, slingrighet)
    s.L=[]
    for i,(pt,a,wd,wg) in enumerate(ls): c,e=line(pt,wg,i*1.7);s.L.append((cKDTree(c),e,a,wd))
  def __call__(s,q):   # den högsta ådran och det djupaste vecket vinner, så att förgreningar blir mjuka
    hi,lo_=np.zeros(len(q)),np.zeros(len(q))
    for k,e,a,w in s.L:
      d,i=k.query(q,distance_upper_bound=w*3,workers=-1);ok=np.isfinite(d);v=a*e[i[ok]]*np.exp(-(d[ok]/w)**2)
      if a>0: hi[ok]=np.maximum(hi[ok],v)
      else: lo_[ok]=np.minimum(lo_[ok],v)
    return hi+lo_
body=Lines([
 ([(1.12,.37),(1.10,.24),(1.125,.08),(1.15,-.08),(1.19,-.22)],.0030,.0065,.006),([(1.11,.20),(1.06,.10),(1.05,0)],.0018,.0045,.006),([(1.15,-.06),(1.22,-.13),(1.27,-.22)],.0018,.0045,.006),
 ([(1.36,.66),(1.27,.60),(1.18,.585),(1.10,.63)],.0024,.0055,.005),([(1.30,.44),(1.22,.46),(1.14,.44)],.0016,.004,.006),
 ([(1.06,.645),(.95,.615),(.84,.605),(.72,.612),(.63,.60)],.0024,.0048,.004),([(.95,.615),(.88,.575),(.78,.565)],.0015,.004,.004),
 ([(.56,.562),(.45,.556),(.33,.557),(.26,.565)],.0020,.0042,.002),
 ([(1.20,-.46),(1.08,-.50),(.97,-.55),(.86,-.62),(.74,-.655),(.62,-.66)],.0026,.0052,.005),([(1.08,-.50),(1.0,-.60),(.92,-.64)],.0016,.004,.005),
 ([(.56,-.668),(.45,-.660),(.33,-.645),(.26,-.635)],.0020,.0042,.002),
 ([(1.34,-.24),(1.24,-.29),(1.15,-.38)],.0018,.0045,.006),([(1.55,.88),(1.48,.80),(1.44,.72)],.0016,.005,.006),
 # veck (negativ höjd)
 ([(1.13,.42),(1.07,.455),(1.01,.49)],-.0035,.006,.002),([(1.16,.40),(1.09,.435),(1.03,.465)],-.0025,.006,.002),
 ([(1.14,-.27),(1.08,-.31),(1.02,-.385)],-.0035,.008,.002),([(1.18,-.285),(1.11,-.33),(1.05,-.39)],-.0025,.007,.002),
 ([(1.90,1.045),(1.83,1.060),(1.76,1.085),(1.71,1.11)],-.0035,.007,.002),([(1.88,1.015),(1.80,1.030),(1.73,1.055),(1.68,1.085)],-.0028,.007,.002),([(1.85,.985),(1.77,1.0),(1.70,1.03)],-.0020,.007,.002),
 ([(.222,.63),(.205,.625),(.19,.615)],-.0018,.004,.001)])
head=Lines([   # (längs nosen, uppåt pannan)
 ([(.02,.07),(.07,.062),(.13,.066),(.19,.085),(.25,.112),(.31,.135),(.37,.140)],.0026,.0042,.003),([(.19,.085),(.175,.03),(.155,-.02),(.14,-.06)],.0024,.0042,.003),
 ([(.25,.112),(.29,.085),(.34,.075)],.0018,.0034,.003),([(.13,.066),(.16,.11),(.20,.145),(.25,.165)],.0018,.0034,.003),([(.31,.135),(.345,.165),(.37,.175)],.0014,.003,.003),([(.02,.07),(-.02,.09),(-.05,.10)],.0016,.004,.003),
 ([(.335,.063),(.37,.082),(.41,.104),(.45,.126)],-.0030,.0028,0),                                         # munnen
 ([(.315,.070),(.318,.050),(.33,.035)],-.0018,.004,.001),([(.303,.066),(.305,.046),(.315,.030)],-.0012,.004,.001),
 ([(.385,.170),(.395,.183),(.412,.187)],-.0016,.003,0),([(.378,.150),(.380,.135),(.392,.125)],-.0016,.003,0),([(.368,.155),(.369,.135),(.380,.118)],-.0010,.003,0),
 ([(.112,.108),(.128,.098),(.142,.094)],-.0014,.0035,0),([(.110,.098),(.122,.086),(.136,.080)],-.0010,.0035,0)])
A_,B_,O_=np.array([0,-.682,.731]),np.array([0,.731,.682]),np.array([0,1.87,1.22])
def height(q):
  y,z=q[:,1],q[:,2];t=(q-O_)@A_;u=(q-O_)@B_;hk=ss(-.08,.0,t)*(z>1.15);side=ss(.25,.55,np.abs(n[:,0]));o=np.zeros(len(q))
  q1,q2=body(np.c_[y,z]),head(np.c_[t,u]);o+=np.where(q1>0,.5,.75)*q1*side*(1-hk)+np.where(q2>0,.42,.8)*q2*side*hk
  rb=ss(1.10,1.20,y)*ss(1.56,1.42,y)*ss(-.34,-.20,z)*ss(.36,.26,z);o+=.0003*rb*np.sin(2*np.pi*(z+.22*(y-1.3))/.072)
  bd=ss(.72,.95,y)*(1-hk);o+=bd*(.0009*nz(q,2.2)+.0003*nz(q*np.array([1,1.,2.2]),6.,1))             # små ojämnheter i musklerna
  hf=ss(.088,.080,y);o+=hf*(.00022*np.sin(y*690+1.5*nz(q,1.,1))+.00016*nz(q*np.array([1,.06,1]),26.))
  o+=hk*ss(.36,.42,t)*.00022*nz(q,42.,1)+(1-hf)*(.00018*nz(q*np.array([1,.35,1]),30.))                # mulens hud, pälsens riktning
  return o
h0=height(p);gh=grad(height,p,.0009);gh-=(gh*hn).sum(1)[:,None]*hn;m=hn-gh;m/=np.linalg.norm(m,axis=1)[:,None]
# samma tangentram som spelets shader räknar ut
e1,e2=P[T][:,1]-P[T][:,0],P[T][:,2]-P[T][:,0];d1,d2=UV[:,1]-UV[:,0],UV[:,2]-UV[:,0];fn=np.cross(e1,e2);fa=(fn*fn).sum(1)+1e-20
dt=d1[:,0]*0
c1,c2=np.cross(e2,fn)/fa[:,None],np.cross(fn,e1)/fa[:,None]
Tu=(c1*d1[:,:1]+c2*d2[:,:1]);Tv=(c1*d1[:,1:]+c2*d2[:,1:]);k=np.maximum(np.linalg.norm(Tu,axis=1),np.linalg.norm(Tv,axis=1))+1e-9;Tu/=k[:,None];Tv/=k[:,None]
TT,BB=Tu[ti],Tv[ti];TT=TT-(TT*n).sum(1)[:,None]*n;BB=BB-(BB*n).sum(1)[:,None]*n
Z=(m*n).sum(1);a,b,c=(TT*TT).sum(1),(TT*BB).sum(1),(BB*BB).sum(1);r1,r2=(m*TT).sum(1),(m*BB).sum(1);D=a*c-b*b+1e-9
v=np.stack([(c*r1-b*r2)/D,(a*r2-b*r1)/D,np.maximum(Z,.15)],1);v/=np.linalg.norm(v,axis=1)[:,None]
im=np.zeros((S,S,3));im[...,2]=1;im[M]=v;ix=distance_transform_edt(~M,return_distances=False,return_indices=True);im=im[ix[0],ix[1]]
Image.fromarray(np.uint8(np.clip(im*.5+.5,0,1)*255+.5)[::-1]).save('nrm.png')
# skuggkartan: omgivningsskuggan plus mörkare i vecken
ao=np.asarray(Image.open('ao.png').convert('L').resize((S,S),Image.BICUBIC),float)[::-1]/255
cv=np.zeros((S,S));cv[M]=np.clip(h0*(1-ss(.088,.080,p[:,1])),-.004,.0012)*55;val=np.clip(.30+.46*ao**1.5,0,1)*(1+cv);val=val[ix[0],ix[1]]
Image.fromarray(np.uint8(np.clip(val,0,1)*255)[::-1]).convert('RGB').resize((1024,1024),Image.LANCZOS).save('detail.png')
