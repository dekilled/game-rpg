# Leitura da malha original (a do gerador) e busca do ponto mais próximo nela. ALTO: caminho do .glb original.
import os,open3d as o3d,numpy as np,cv2,struct,json
def alto():
    b=open(os.environ['ALTO'],'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; v=j['bufferViews']
    g=lambda i,t,k:np.frombuffer(B,t,j['accessors'][i]['count']*k,v[i]['byteOffset']).reshape(-1,k)
    return g(0,'<f4',3),g(1,'<f4',3),g(2,'<f4',2),g(3,'<u4',1).reshape(-1,3)
def cena(P,I):
    s=o3d.t.geometry.RaycastingScene(); s.add_triangles(o3d.core.Tensor(P.astype(np.float32)),o3d.core.Tensor(I.astype(np.uint32))); return s
