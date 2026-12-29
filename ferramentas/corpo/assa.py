# Assa a textura da malha original na malha leve. Uso: assa.py base saida.glb [textura.png] ; sem textura, pinta por regiões.
import sys,json,struct; from malha import *; import xatlas
def ilhas(P,I):
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc
    return cc(sp.coo_matrix((np.ones(len(I)*2),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),shape=(len(P),)*2),False)[1][I[:,0]]
base,saida=sys.argv[1:3]; tex=cv2.imread(sys.argv[3]) if len(sys.argv)>3 else None; LADO=int(sys.argv[4]) if len(sys.argv)>4 else 2048
P,N,U,I=alto(); s=cena(P,I); isl=ilhas(P,I); tam=np.bincount(isl)
lp=np.fromfile(base+'.pos','<f4').reshape(-1,3); ln=np.fromfile(base+'.nor','<f4').reshape(-1,3); li=np.fromfile(base+'.idx','<u4').reshape(-1,3)
at=xatlas.Atlas(); at.add_mesh(lp,li,ln); co=xatlas.ChartOptions(); co.max_iterations=4; co.normal_deviation_weight=1.2; po=xatlas.PackOptions(); po.resolution=LADO; po.padding=4; po.bilinear=True; at.generate(co,po); vm,ti,uv=at[0]
print('uv',len(vm),'ilhas',at.chart_count,'uso',at.utilization)
lp=lp[vm]; ln=ln[vm]
# rasteriza
px=uv*LADO; TI=np.full((LADO,LADO),-1,np.int32); B=np.zeros((LADO,LADO,3),np.float32)
for t,(a,b,c) in enumerate(ti):
    q=px[[a,b,c]]; x0,y0=np.floor(q.min(0)-1).astype(int); x1,y1=np.ceil(q.max(0)+1).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,LADO),min(y1,LADO)
    X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
    if abs(d)<1e-9: continue
    w1=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d; w2=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d; w0=1-w1-w2; m=(w0>=-.002)&(w1>=-.002)&(w2>=-.002)
    TI[y0:y1,x0:x1][m]=t; B[y0:y1,x0:x1][m]=np.stack([w0,w1,w2],-1)[m]
ys,xs=np.where(TI>=0); T=ti[TI[ys,xs]]; W=B[ys,xs]; p=(lp[T]*W[...,None]).sum(1); n=(ln[T]*W[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
r=s.compute_closest_points(o3d.core.Tensor(p.astype(np.float32))); pr=r['primitive_ids'].numpy(); q=r['points'].numpy(); buv=r['primitive_uvs'].numpy(); w=np.stack([1-buv.sum(1),buv[:,0],buv[:,1]],-1); hn=(N[I[pr]]*w[...,None]).sum(1); hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9
if tex is not None:
    hu=(U[I[pr]]*w[...,None]).sum(1); mx=(hu[:,0]*tex.shape[1]-.5).astype(np.float32); my=(hu[:,1]*tex.shape[0]-.5).astype(np.float32)
    k=32000; cor=np.concatenate([cv2.remap(tex,mx[i:i+k,None],my[i:i+k,None],cv2.INTER_LINEAR)[:,0] for i in range(0,len(mx),k)]).astype(np.float32)
else:
    H=lambda h:np.float32([int(h[i:i+2],16) for i in (5,3,1)]); PELE,PRETO,BOTA,SOLA,CAB1,CAB2=map(H,['#f2c4a0','#26262e','#5a3526','#3f2419','#a7afc0','#f6f7fb'])
    x,y,z=q.T; ax=np.abs(x); g=isl[pr]; cor=np.tile(PELE,(len(q),1)); f=z>.0
    # maiô: gola, tronco com recortes do lado e costas abertas
    armh=np.interp(y,[1.44,1.47,1.53,1.6],[.135,.128,.104,.112]); sup=(y>1.385-.3*z)&(ax<armh)&(y<1.66)
    corte=np.interp(y,[1.15,1.165,1.2,1.24,1.28,1.32,1.36,1.4],[.14,.085,.06,.055,.058,.075,.098,.13]); meio=f&(z>-.02)&(ax<corte)&(y>1.15)&(y<1.45)
    perna=np.where(z>0,1.02+np.clip(ax-.012,0,1)*.93,1.0+np.clip(ax-.03,0,1)*1.2); baixo=(y>np.minimum(perna,1.152))&(y<np.where(z>0,1.165+.0*ax+np.clip(ax-.1,0,1)*.5,1.17+.15*ax))
    gola=(y>1.6)&(y<1.648+.04*np.clip(-z,0,.06))&(ax<.062); cabeca_=np.isin(g,[1072,7256,2457,611,1255]); gola&=~cabeca_; sup&=~cabeca_; cor[(sup|meio|baixo|gola)&(ax<.2)]=PRETO
    b=y<.3; cor[b]=BOTA; cor[y<.075]=SOLA
    pele=np.isin(g,[1072,7256,2457,611,1255,3516,5533,5457,1970]); c=np.zeros((len(tam),3)); 
    for k in range(3): c[:,k]=np.bincount(isl,P[I].mean(1)[:,k],len(tam))/np.maximum(tam,1)
    peq=(tam<400)&(np.abs(c[:,0])<.066)&(c[:,2]>.045)&(c[:,1]<1.779)&(c[:,1]>1.64); pele|=peq[g]; pele&=~((g==1072)&(y>1.836))
    cab=(y>1.649)&~pele&~gola; t=np.clip(.5+.55*(hn[:,1]*.5+hn[:,2]*.35)+.0,0,1)[:,None]; cor[cab]=(CAB1*(1-t)+CAB2*t)[cab]
    ro=cv2.imread(os.path.join(os.path.dirname(__file__),'../../personagens/texturas/aiko-rosto.webp')).astype(np.float32); ff=pele&(y>1.655)&(y<1.835)&(z>.03)&(ax<.066); X=(398+x/.00039-90)/616*768; yy=np.interp(1.9-y,[1.9-1.835,1.9-1.775,1.9-1.755,1.9-1.711,1.9-1.69,1.9-1.655],[170,349,400,538,609,718]); Y=(yy-130)/616*768
    k=np.where(ff)[0]; cc=np.concatenate([cv2.remap(ro,X[k[i:i+30000],None].astype(np.float32),Y[k[i:i+30000],None].astype(np.float32),cv2.INTER_LINEAR)[:,0] for i in range(0,len(k),30000)]); cor[k]=cc
    rel=1+.45*((hn-n)*np.stack([0*z,0*z+.7,np.sign(z)*.6],-1)).sum(1); cor*=np.clip(rel,.72,1.18)[:,None]
for ox,oy,oz,R in json.loads(os.environ.get('OLHOS','[]')): # íris azul por cima da original: centro no espaço do modelo e raio, em metros
    dx,dy=q[:,0]-ox,q[:,1]-oy; d=np.hypot(dx,dy)/R; perto=(np.abs(q[:,2]-oz)<.012)&(d<1.15); st=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1)); an=np.arctan2(dy,dx)
    raio=.5+.5*np.sin(an*17+np.sin(an*5)*2); claro,fundo,aro,pup=map(np.float32,([255,214,120],[226,128,40],[110,48,16],[34,16,10])) # BGR
    c=fundo+(claro-fundo)*(np.clip(1-d,0,1)*.75+raio*.25+np.clip(-dy/R,0,1)*.35).clip(0,1)[:,None]; c=c+(aro-c)*(st(.74,.98,d)*.85)[:,None]; c=c+(pup-c)*(1-st(.3,.42,d))[:,None]
    c*=(1-.42*st(.35,.95,dy/R))[:,None]; b=1-st(.12,.24,np.hypot(dx/R+.3,dy/R-.32)); c=c+(np.float32([255,252,246])-c)*b[:,None]
    a=((1-st(.88,1.08,d))*(1-st(.72,.92,dy/R))*perto)[:,None]; cor=cor*(1-a)+c*a; k=np.argmin(np.where(perto,d,9)); print('olho',int(perto.sum()),'texels, uv',((xs[k]+.5)/LADO).round(5),((ys[k]+.5)/LADO).round(5))
img=np.zeros((LADO,LADO,3),np.float32); img[ys,xs]=cor; m=np.zeros((LADO,LADO),np.uint8); m[ys,xs]=1
for _ in range(8): # estica a borda das ilhas
    kk=np.ones((3,3)); so=cv2.filter2D(img*m[...,None],-1,kk); ct=cv2.filter2D(m.astype(np.float32),-1,kk); nv=(m==0)&(ct>0); img[nv]=so[nv]/ct[nv][:,None]; m[nv]=1
img[m==0]=np.float32([160,196,242]); ok,j=cv2.imencode('.jpg',np.clip(img,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88]); j=j.tobytes()
bl=[lp.astype('<f4').tobytes(),ln.astype('<f4').tobytes(),uv.astype('<f4').tobytes(),ti.astype('<u2').tobytes(),j]; b=b'';v=[]
for d in bl: v.append(dict(buffer=0,byteOffset=len(b),byteLength=len(d))); b+=d+b'\0'*(-len(d)%4)
A=lambda i,t,k,c,**e:dict(bufferView=i,componentType=t,type=k,count=c,**e)
g=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='aiko')],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0))],textures=[dict(source=0)],images=[dict(bufferView=4,mimeType='image/jpeg')],buffers=[dict(byteLength=len(b))],bufferViews=v,accessors=[A(0,5126,'VEC3',len(lp),min=lp.min(0).tolist(),max=lp.max(0).tolist()),A(1,5126,'VEC3',len(lp)),A(2,5126,'VEC2',len(lp)),A(3,5123,'SCALAR',ti.size)])
h=json.dumps(g).encode(); h+=b' '*(-len(h)%4); open(saida,'wb').write(struct.pack('<III',0x46546c67,2,28+len(h)+len(b))+struct.pack('<II',len(h),0x4e4f534a)+h+struct.pack('<II',len(b),0x4e4942)+b); print('bytes',28+len(h)+len(b))
