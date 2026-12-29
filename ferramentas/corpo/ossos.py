# Põe esqueleto numa criatura já leve. Uso: ossos.py entrada.glb saida.glb criatura.json
# O peso de cada osso vem da distância andando por dentro do corpo, então braço perto da barriga não gruda nela.
import sys,json,struct,numpy as np,open3d as o3d,heapq
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
ent,sai,cfg=sys.argv[1:4]; C=json.load(open(cfg)); b=open(ent,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; v=j['bufferViews']; A=j['accessors']
le=lambda i,t,k:np.frombuffer(B,t,A[i]['count']*k,v[i]['byteOffset']).reshape(-1,k)
P=le(0,'<f4',3); I=le(3,'<u2',1).reshape(-1,3); nomes=list(C['juntas']); J={k:np.float64(a[1:]) for k,a in C['juntas'].items()}; pai={k:a[0] for k,a in C['juntas'].items()}
# volume em cubinhos: dentro do corpo, mais a casca
H=C.get('cubo',.016); lo=P.min(0)-2*H; N=np.ceil((P.max(0)+2*H-lo)/H).astype(int); s=o3d.t.geometry.RaycastingScene(); s.add_triangles(o3d.core.Tensor(P.astype(np.float32)),o3d.core.Tensor(I.astype(np.uint32)))
g=np.stack(np.meshgrid(*[np.arange(k) for k in N],indexing='ij'),-1); q=(lo+(g+.5)*H).astype(np.float32); d=s.compute_signed_distance(o3d.core.Tensor(q.reshape(-1,3))).numpy().reshape(N); cheio=d<H*.55
num=np.full(N,-1); num[cheio]=np.arange(cheio.sum()); pts=q[cheio]; prof=np.clip(-d[cheio],0,.1); de,pa,w=[],[],[]
for o in [(1,0,0),(0,1,0),(0,0,1),(1,1,0),(1,-1,0),(1,0,1),(1,0,-1),(0,1,1),(0,1,-1)]:
    a=[slice(max(0,-k),N[i]-max(0,k)) for i,k in enumerate(o)]; c=[slice(max(0,k),N[i]-max(0,-k)) for i,k in enumerate(o)]; x,y=num[tuple(a)].ravel(),num[tuple(c)].ravel(); m=(x>=0)&(y>=0); de.append(x[m]); pa.append(y[m]); w.append(np.full(m.sum(),np.linalg.norm(o)*H))
de,pa,w=map(np.concatenate,(de,pa,w)); G=coo_matrix((w,(de,pa)),shape=(len(pts),)*2).tocsr(); print('cubos',len(pts))
from scipy.spatial import cKDTree; arv=cKDTree(pts); viz=arv.query(P,k=4); D=np.zeros((len(P),len(nomes)))
for k,nome in enumerate(nomes): # linhas: enchem ossos largos, como o peito. Cada osso vai da junta até a filha ou até a ponta dada
    a=J[nome]; f=C['pontas'].get(nome); f=np.float64(f) if f else J[next(x for x in nomes if pai[x]==nome and x not in C.get('moles',{}))]
    l=np.linspace(0,1,24)[:,None]; pp=[a+(f-a)*l]+[np.float64(x)+(np.float64(y)-np.float64(x))*l for x,y in C.get('linhas',{}).get(nome,[])]; sem=np.unique(arv.query(np.concatenate(pp))[1]); dist=dijkstra(G,directed=False,indices=sem,min_only=True); D[:,k]=(dist[viz[1]]+viz[0]).min(1)
moles=C.get('moles',{}); W=1/np.maximum(D,.012)**C.get('forca',5); 
for m in moles: W[:,nomes.index(m)]=0
W[W<W.max(1,keepdims=True)*.02]=0; W/=W.sum(1,keepdims=True)
E=np.r_[I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]; u,inv=np.unique(P.round(5),axis=0,return_inverse=True); inv=inv.ravel(); M=coo_matrix((np.ones(len(E)*2),(np.r_[inv[E[:,0]],inv[E[:,1]]],np.r_[inv[E[:,1]],inv[E[:,0]]])),shape=(len(u),)*2).tocsr(); M.data[:]=1; gr=np.asarray(M.sum(1)).ravel()[:,None]
S=np.zeros((len(u),len(nomes))); S[inv]=W
for _ in range(C.get('alisa',4)): S=S*.5+(M@S)/gr*.5
W=S[inv]
if 'saia' in C: # pano solto em volta das coxas: segue as pernas aos poucos, de cima para baixo, e as duas se misturam no meio
    z=C['saia']; leg=np.stack([J['legL'],J['kneeL'],J['legR'],J['kneeR']]); x,y=P[:,0],P[:,1]; t=np.clip((leg[0,1]-y)/(leg[0,1]-leg[1,1]),0,1); cx=np.sign(x)*(leg[0,0]+(leg[1,0]-leg[0,0])*t); cz=leg[0,2]+(leg[1,2]-leg[0,2])*t; r=np.hypot(x-cx,P[:,2]-cz)
    st=lambda a,b,q:(lambda t:t*t*(3-2*t))(np.clip((q-a)/(b-a),0,1)); mao=W[:,[nomes.index(k) for k in nomes if k[:-1] in('arm','elbow','hand')]].sum(1); e=st(*z['raio'],r)*st(z['y'][0]-.03,z['y'][0]+.03,y)*st(z['y'][1]+.03,z['y'][1]-.03,y)*(1-st(.1,.4,mao)); des=st(z['y'][1],z['y'][0]+z.get('cheio',.1),y)*z['segue']; la=st(-z['meio'],z['meio'],x); pano=np.zeros_like(W); pano[:,nomes.index('legL')]=des*la; pano[:,nomes.index('legR')]=des*(1-la); pano[:,nomes.index('pelvis')]=1-des; W=W*(1-e[:,None])+pano*e[:,None]
for m,(c,raio,f) in moles.items(): # gordura que balança: bolha de peso que cai do centro para a borda, só no tronco
    tr=W[:,nomes.index(pai[m])]+W[:,nomes.index('pelvis')]; e=f*np.exp(-(((P-np.float64(c))/np.float64(raio))**2).sum(1))*np.clip(tr,0,1); W*=(1-e)[:,None]; W[:,nomes.index(m)]+=e
o=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,o,1); w4[w4<.01]=0; w4/=w4.sum(1,keepdims=True); o[w4==0]=0
for k,nome in enumerate(nomes): print(nome.ljust(9),int((W[:,k]>.5).sum()))
bl=bytearray(B[:sum(x['byteLength']+(-x['byteLength']%4) for x in v)])
def poe(x,t,ct,**e):
    v.append(dict(buffer=0,byteOffset=len(bl),byteLength=len(x))); bl.extend(x+b'\0'*(-len(x)%4)); A.append(dict(bufferView=len(v)-1,componentType=ct,type=t,**e)); return len(A)-1
at=j['meshes'][0]['primitives'][0]['attributes']; at['JOINTS_0']=poe(o.astype('u1').tobytes(),'VEC4',5121,count=len(P)); at['WEIGHTS_0']=poe(w4.astype('<f4').tobytes(),'VEC4',5126,count=len(P))
im=np.tile(np.eye(4),(len(nomes),1,1)); im[:,:3,3]=[-J[k] for k in nomes]; ib=poe(im.transpose(0,2,1).astype('<f4').tobytes(),'MAT4',5126,count=len(nomes))
j['nodes']=[dict(mesh=0,skin=0,name=C['nome'])]+[dict(name=k,translation=(J[k]-(J[pai[k]] if pai[k] else 0)).tolist(),**({'children':[1+nomes.index(x) for x in nomes if pai[x]==k]} if k in pai.values() else {})) for k in nomes]
j['skins']=[dict(joints=[1+i for i in range(len(nomes))],inverseBindMatrices=ib)]; j['scenes']=[dict(nodes=[0,1+nomes.index(next(k for k in nomes if not pai[k]))])]; j['buffers']=[dict(byteLength=len(bl))]
h=json.dumps(j).encode(); h+=b' '*(-len(h)%4); open(sai,'wb').write(struct.pack('<III',0x46546c67,2,28+len(h)+len(bl))+struct.pack('<II',len(h),0x4e4f534a)+h+struct.pack('<II',len(bl),0x4e4942)+bl); print('bytes',28+len(h)+len(bl))
