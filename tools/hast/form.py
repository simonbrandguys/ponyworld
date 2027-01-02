# Egen häst: formen beskrivs som mått på en riktig häst och blir ett nät. x = åt sidan, y = upp, z = framåt.
import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
H=float(sys.argv[1]) if len(sys.argv)>1 else .01
open('h.txt','w').write(str(H))
lo=np.array([-.03,-.02,-1.02]);hi=np.array([.42,2.24,1.76])
n=np.ceil((hi-lo)/H).astype(int)+1
F=np.full(n,1.,np.float32)
ax=[lo[i]+H*np.arange(n[i]) for i in range(3)]
V=lambda *a:np.array(a,float)
def box(a,b,m):
  s=[]
  for i in range(3):
    i0=max(0,int((a[i]-m-lo[i])/H));i1=min(n[i],int((b[i]+m-lo[i])/H)+2);s.append(slice(i0,max(i0,i1)))
  s=tuple(s);g=np.meshgrid(*[ax[i][s[i]] for i in range(3)],indexing='ij');return s,np.stack(g,-1)
def smin(a,b,k):
  h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def put(s,d,k,op='+'):
  f=F[s]
  F[s]=smin(f,d.astype(np.float32),k) if op=='+' else -smin(-f,d.astype(np.float32),k)
def frame(ang):  # lutning i sidled sett
  c,s=np.cos(ang),np.sin(ang);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ell(c,r,k=.03,R=None,op='+'):
  c=np.array(c,float);r=np.array(r,float);R=np.eye(3) if R is None else R
  m=max(r);s,g=box(c-m,c+m,k*1.6+.01);q=(g-c)@R;a=np.linalg.norm(q/r,axis=-1);b=np.linalg.norm(q/r**2,axis=-1)
  put(s,a*(a-1)/np.maximum(b,1e-6),k,op)
def RX(d): return frame(np.radians(d))
def tube(st,k=.03,N=70,p=2.,egg=0.,op='+',caps=(1,1)):
  """st: rader (c xyz, u xyz, r_upp, r_ner, r_sida). Tvärsnitten ligger vinkelrätt mot banan."""
  st=np.array(st,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(st[:,:3],axis=0),axis=1))]
  T=np.linspace(0,t[-1],N);S=PchipInterpolator(t,st,axis=0)(T);C=S[:,:3];tg=np.gradient(C,axis=0);tg/=np.linalg.norm(tg,axis=1)[:,None]
  U=S[:,3:6]-(S[:,3:6]*tg).sum(1)[:,None]*tg;U/=np.linalg.norm(U,axis=1)[:,None];L=np.cross(tg,U)
  m=S[:,6:9].max();s,g=box(C.min(0)-m,C.max(0)+m,k*1.6+.01);q=g.reshape(-1,3);i=cKDTree(C).query(q,workers=-1)[1]
  ds=t[-1]/(N-1);e=((q-C[i])*tg[i]).sum(1);fr=np.clip(i+e/ds,0,N-1);i0=np.minimum(fr.astype(int),N-2);w1=(fr-i0)[:,None]
  mix=lambda M:M[i0]*(1-w1)+M[i0+1]*w1
  Ci,Ui,Li,Ti,Ri=mix(C),mix(U),mix(L),mix(tg),mix(S[:,6:9])
  d=q-Ci;a=(d*Ui).sum(1);b=(d*Li).sum(1);e=(d*Ti).sum(1)
  ra=np.where(a>0,Ri[:,0],Ri[:,1]);rb=Ri[:,2]*(1-egg*np.clip(a/ra,-1,1))
  w=np.zeros_like(e);z=fr<=0;w[z]=np.minimum(e[z],0)*caps[0];z=fr>=N-1;w[z]=np.maximum(e[z],0)*caps[1]
  rho=((np.abs(a)/ra)**p+(np.abs(b)/rb)**p+(np.abs(w)/np.minimum(ra,rb))**p)**(1/p)
  l=np.sqrt(a*a+b*b+w*w);dd=np.where(rho>1e-3,(rho-1)*l/np.maximum(rho,1e-3),-np.minimum(ra,rb));dd=np.maximum(dd,-np.minimum(ra,rb))
  put(s,dd.reshape(g.shape[:3]),k,op)
def span(top,bot,w):  # rad ur överlinje och underlinje
  top,bot=np.array(top,float),np.array(bot,float);c=(top+bot)/2;u=top-bot;r=np.linalg.norm(u)/2
  return [0,*c,0,*(u/r/2),r,r,w]
A=V(0,-.682,.731);B=V(0,.731,.682);O=V(0,1.87,1.22)
hd=lambda t,u,x=0:O+A*t+B*u+V(x,0,0)
HR=np.stack([V(1,0,0),B,A],1)   # huvudets axlar: sida, uppåt pannan, längs nosen

# ---- bål ----
tube([span((1.50,-.90),(1.24,-.89),.05),span((1.60,-.82),(1.14,-.84),.15),span((1.672,-.68),(1.07,-.70),.215),span((1.702,-.50),(1.045,-.50),.245),
 span((1.692,-.33),(1.045,-.33),.247),span((1.662,-.17),(1.05,-.17),.252),span((1.632,.02),(1.0,.02),.268),span((1.642,.2),(.965,.2),.262),
 span((1.71,.37),(.955,.37),.228),span((1.752,.50),(.985,.52),.200),span((1.74,.62),(1.06,.68),.178),span((1.66,.74),(1.13,.80),.14)],k=.02,N=90,p=2.1,egg=.17)
# ---- hals ----
tube([span((1.36,.33),(1.20,.53),.10),span((1.685,.43),(1.15,.72),.18),span((1.83,.58),(1.285,.86),.15),span((1.935,.74),(1.445,.945),.112),span((2.01,.90),(1.585,1.03),.088),span((2.052,1.04),(1.69,1.115),.078),span((2.05,1.16),(1.76,1.21),.074)],k=.12,N=70,p=2.,egg=.22)
# ---- bakdel ----
for c,r,a,k in [((.125,1.40,-.62),(.155,.27,.24),-8,.07),((.15,1.24,-.60),(.125,.27,.20),8,.07),((.120,1.26,-.79),(.088,.27,.105),-10,.06),((.165,1.05,-.645),(.062,.20,.095),-16,.09),
 ((.15,1.13,-.44),(.085,.15,.10),22,.12),((.14,1.585,-.40),(.085,.07,.13),0,.10)]: ell(c,r,k,RX(a))
# ---- bog, överarm, bröst ----
for c,r,a,k in [((.118,1.36,.55),(.100,.24,.11),-24,.10),((.178,1.20,.47),(.078,.16,.115),25,.06),((.185,1.19,.64),(.072,.14,.085),-12,.06),((.080,1.24,.74),(.085,.15,.085),-10,.09),((.09,1.03,.56),(.10,.09,.17),0,.10)]: ell(c,r,k,RX(a))
# ---- framben: (y, z, fram, bak, sida, x) ----
def leg(rows,k,N=60,p=2.): tube([[r[5],r[0],r[1],0,0,1,r[2],r[3],r[4]] for r in rows],k=k,N=N,p=p)
leg([(1.12,0.565,0.114,0.114,0.0855,0.185),(1.02,0.565,0.1003,0.1003,0.07752,0.19),(0.9,0.572,0.08976,0.08712,0.07128,0.192),(0.78,0.578,0.07203,0.06779,0.05932,0.193),(0.69,0.58,0.0577,0.05367,0.04964,0.194),(0.635,0.583,0.06038,0.05501,0.05501,0.194),(0.59,0.582,0.05904,0.05501,0.05367,0.194),(0.545,0.576,0.0496,0.05102,0.04534,0.194),(0.47,0.575,0.03968,0.04392,0.03614,0.194),(0.34,0.577,0.03826,0.04534,0.03614,0.194),(0.285,0.578,0.04251,0.05102,0.0411,0.194),(0.245,0.582,0.0496,0.0581,0.04818,0.194),(0.205,0.594,0.04392,0.04818,0.04392,0.194),(0.16,0.614,0.04251,0.04251,0.04392,0.194),(0.115,0.634,0.0378,0.0378,0.0399,0.194)],.03)
ell((.194,.625,.617),(.034,.042,.016),.02); ell((.194,.618,.542),(.02,.036,.018),.02)      # framknä
tube([[.194,.59,.533,0,0,-1,.012,.012,.013],[.194,.44,.530,0,0,-1,.011,.011,.012],[.194,.28,.536,0,0,-1,.013,.013,.014]],k=.012)  # böjsena
ell((.194,.232,.542),(.022,.026,.018),.02)
ell((.225,.97,.60),(.05,.13,.06),.04,RX(6))      # underarmens muskel
# ---- bakben ----
leg([(1.16,-0.56,0.171,0.1824,0.1026,0.165),(1.05,-0.55,0.1425,0.1596,0.0969,0.178),(0.95,-0.575,0.132,0.132,0.0924,0.185),(0.85,-0.612,0.09636,0.08976,0.066,0.19),(0.76,-0.645,0.07062,0.07062,0.0565,0.193),(0.69,-0.668,0.06172,0.06709,0.05367,0.194),(0.62,-0.678,0.05904,0.06172,0.05233,0.194),(0.56,-0.674,0.0483,0.05233,0.04428,0.194),(0.47,-0.665,0.04251,0.04818,0.03826,0.194),(0.34,-0.65,0.0411,0.04818,0.03826,0.194),(0.285,-0.643,0.04534,0.05385,0.04251,0.194),(0.245,-0.635,0.05102,0.05951,0.0496,0.194),(0.205,-0.618,0.04534,0.0496,0.04534,0.194),(0.16,-0.596,0.04392,0.04392,0.04534,0.194),(0.115,-0.574,0.0378,0.0378,0.0399,0.194)],.03)
tube([[.187,.96,-.63,0,0,-1,.03,.03,.03],[.19,.86,-.672,0,0,-1,.022,.022,.018],[.194,.745,-.726,0,0,-1,.02,.022,.018],[.194,.69,-.732,0,0,-1,.016,.02,.018],[.194,.60,-.722,0,0,-1,.013,.016,.014],[.194,.44,-.706,0,0,-1,.010,.011,.011],[.194,.28,-.688,0,0,-1,.012,.012,.013]],k=.018)  # hälsena och has
ell((.194,.232,-.675),(.022,.026,.018),.02)
ell((.205,1.0,-.54),(.055,.17,.09),.08,RX(-16))
# ---- hovar ----
HOOF=[]
for z0 in(.628,-.58):
  tube([[.194,.006,z0+.027,0,0,1,.082,.070,.076],[.194,.05,z0+.012,0,0,1,.073,.062,.067],[.194,.088,z0-.002,0,0,1,.058,.053,.057]],k=.006,N=40,p=2.2,caps=(50,3))
  ell((.194,.096,z0-.002),(.0595,.012,.058),.012)   # kronranden
# ---- svansrot ----
tube([[0,1.59,-.77,0,1,0,.05,.05,.05],[0,1.565,-.85,0,1,.3,.034,.034,.034],[0,1.53,-.885,0,.4,-1,.02,.02,.02]],k=.04)
def sx(y,z):
  c=F[:,int(round((y-lo[1])/H)),int(round((z-lo[2])/H))];i=np.where(c<0)[0].max();return ax[0][i]+H*c[i]/(c[i]-c[i+1])
def groove(pts,rad,dep,k=.03):
  p=[(y,z,sx(y,z)) for y,z in pts]; tube([[x+rad-dep*(0.25 if q in(0,len(p)-1) else 1),y,z,1,0,0,rad,rad,rad] for q,(y,z,x) in enumerate(p)],k=k,op='-')
groove([(1.56,.37),(1.42,.335),(1.28,.325),(1.14,.35)],.030,.011)          # bakom bogen
groove([(1.66,.56),(1.54,.645),(1.40,.72),(1.27,.765)],.030,.014)          # framför bogbladet
groove([(1.40,.56),(1.30,.535),(1.20,.555),(1.12,.60)],.022,.011)          # mellan bog och överarm
groove([(1.66,1.06),(1.55,.985),(1.42,.91),(1.32,.86)],.022,.010)          # halsrännan
groove([(1.50,-.28),(1.36,-.31),(1.22,-.315),(1.10,-.32)],.035,.009)       # flanken
groove([(1.50,-.74),(1.34,-.75),(1.18,-.73),(1.03,-.685)],.022,.007)       # lårets bakkant
groove([(1.36,-.50),(1.22,-.47),(1.10,-.48)],.030,.008)                    # lårets framkant
groove([(.99,-.53),(.90,-.575),(.80,-.625)],.016,.007,.02)                 # skanken
groove([(1.00,.56),(.90,.565),(.78,.57)],.016,.006,.02)                    # underarmen
def muscle(pts,rad,k=.03,up=.35):   # en lång muskel som ligger delvis nere i ytan
  p=[(y,z,sx(y,z),q) for (y,z),q in zip(pts,rad)]; tube([[x-q*(1-up),y,z,1,0,0,q,q,q*1.5] for y,z,x,q in p],k=k)
muscle([(1.84,1.04),(1.73,.90),(1.60,.77),(1.47,.68)],[.02,.034,.038,.02],.035)     # halsens långa muskel
muscle([(1.93,.93),(1.84,.76),(1.74,.62)],[.018,.03,.018],.035)                     # under manen
muscle([(1.60,.47),(1.47,.525),(1.34,.60)],[.018,.03,.016],.03)                     # på bogbladet
muscle([(1.53,.42),(1.40,.41),(1.25,.44),(1.14,.49)],[.02,.038,.044,.024],.04,.3)      # triceps
muscle([(1.12,.64),(1.02,.625),(.90,.61),(.80,.60)],[.016,.026,.022,.012],.02)      # underarmens framsida
muscle([(1.59,-.62),(1.45,-.66),(1.28,-.64),(1.12,-.58)],[.03,.055,.055,.03],.055,.28)    # lårets stora muskel
muscle([(1.52,-.82),(1.38,-.83),(1.22,-.79),(1.06,-.72)],[.02,.034,.032,.02],.045,.22)   # bakre lårmuskeln
muscle([(1.05,-.47),(.96,-.51),(.86,-.575),(.77,-.625)],[.016,.028,.022,.012],.02)  # skankens framsida
from scipy.ndimage import gaussian_filter
SM=gaussian_filter(F,[.006/H]*3); Y=ax[1][None,:,None]; M=np.clip((Y-.10)/.06,0,1)*(.35+.65*np.clip((Y-.62)/.25,0,1)); F=(F*(1-M)+SM*M).astype(np.float32)
# ---- huvud ----
def h(t,l,u,x): a=hd(t,u);b=hd(t,l);return span(a[1:],b[1:],x)
tube([h(-.10,-.07,.150,.070),h(-.03,-.125,.168,.082),h(.04,-.135,.184,.090),h(.10,-.115,.196,.090),h(.16,-.072,.201,.077),h(.22,-.032,.203,.064),h(.28,-.004,.204,.056),h(.34,.012,.203,.051),h(.39,.022,.196,.049),h(.43,.045,.178,.046)],k=.06,N=70,p=2.25,egg=-.08)
K=lambda t,u,x,r,k,op='+',rot=0:ell(hd(t,u,x),r,k,HR@RX(rot),op)   # r = sida, upp, längs
K(.035,-.055,.050,(.048,.095,.098),.03)                 # kind
K(.085,.140,.052,(.034,.036,.06),.045)                    # pannans bredd vid ögat
K(.18,.088,.050,(.020,.015,.085),.035,rot=-7)            # kindbensåsen
K(.060,.160,.066,(.018,.012,.032),.022,rot=8)            # ögonbrynet
K(.165,.145,.080,(.009,.030,.045),.04,'-')               # gropen framför ögat
K(.005,.150,.088,(.009,.018,.022),.02,'-')                # gropen ovanför ögat
K(.255,.110,.076,(.012,.030,.075),.04,'-')                  # insjunket mellan kind och nos
K(.405,.150,.036,(.026,.030,.036),.022)                  # näsvinge
K(.43,.105,.026,(.030,.030,.030),.02)                    # överläpp
K(.412,.058,.014,(.028,.022,.030),.022)                  # underläpp
K(.372,.034,.0,(.030,.020,.032),.03)                     # haka
K(.412,.155,.062,(.018,.0125,.021),.009,'-',rot=-28)     # näsborre
K(.418,.149,.050,(.012,.008,.015),.006,'-',rot=-28)
def surf(t,u):
  p=hd(t,u);j=int(round((p[1]-lo[1])/H));l=int(round((p[2]-lo[2])/H));c=F[:,j,l];i=np.where(c<0)[0].max();return ax[0][i]+H*c[i]/(c[i]-c[i+1])
ET,EU=.07,.128; XS=surf(ET,EU); ER=.0235; EX=XS-.0165; open('xs.txt','w').write(str(XS))
K(ET,EU,XS+.002,(.014,.0165,.028),.010,'-')
SH=ER+.0036                                            # locken är ett skal utanpå ögongloben
ell(hd(ET,EU,EX),(SH,)*3,.005)
AL=lambda t:(EU+.0005+.36*(t-ET),.0125*np.clip(1-((t-ET)/.0265)**2,0,1)**.62,.0105*np.clip(1-((t-ET)/.0265)**2,0,1)**.7)
def eyecut():
  c=hd(ET,EU,XS);sl,g=box(c-.045,c+.045,.01);q=g-O;t=q@A;u=q@B;x=g[...,0];m,hu_,hd_=AL(t)
  e=u-m;d=np.where(e>0,e-hu_,-e-hd_)*.9;d=np.maximum(d,(EX+.004)-x);d=np.maximum(d,np.abs(t-ET)-.028);f=F[sl];F[sl]=-smin(-f,d.astype(np.float32),.0016)
T_=lambda t:np.array(t)
def fold(off,rad,dep,lo_,hi_,sg):   # veck längs locket
  L=[]
  for t in np.linspace(ET-lo_,ET+hi_,9):
    m,a1,a2=AL(np.array(t));u=m+(a1+off if sg>0 else -a2-off);L.append([*hd(t,u,surf(t,u)+rad-dep),1,0,0,rad,rad,rad])
  tube(L,k=.004,N=40,op='-')
fold(.0095,.0045,.0022,.024,.024,1);fold(.0085,.0045,.0015,.020,.022,-1)
eyecut()
# tårkanalens lilla veck i främre ögonvrån
# öron
e0,e1=hd(-.065,.140,.050),hd(-.155,.262,.078);ed=(e1-e0)/np.linalg.norm(e1-e0);ef=V(.35,0,1.);ef-=ef@ed*ed;ef/=np.linalg.norm(ef)
E=lambda t,rf,rs,off=0:[*(e0+(e1-e0)*t+ef*off),*ef,rf,rf,rs]
tube([E(-.05,.024,.026),E(.2,.026,.031),E(.45,.024,.032),E(.7,.018,.024),E(.88,.011,.014),E(1.02,.004,.005)],k=.018)
tube([E(.16,.014,.012,.024),E(.4,.018,.0215,.022),E(.7,.012,.0145,.016),E(.9,.005,.006,.009)],k=.005,op='-')
np.save('F.npy',F)
# spegla och gör nät
i0=int(round((0-lo[0])/H));G=F[i0:];G=np.concatenate([G[:0:-1],G],0)
# mjukare ljumske
v,f,_,_=marching_cubes(G,0.,spacing=(H,)*3);v+=np.array([-(F.shape[0]-i0-1)*H,lo[1],lo[2]]);f=f[:,::-1] if 0 else f
np.savez('hi.npz',v=v.astype(np.float32),f=f);print(len(v),len(f))
