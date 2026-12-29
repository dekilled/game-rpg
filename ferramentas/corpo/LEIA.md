# Preparar um corpo pesado para o jogo

O original da Aiko (Rodin, 900 mil triângulos) fica fora do repositório, em `jogo-3d/modelos/` nos arquivos do projeto.

1. `npm i meshoptimizer@0.22` e `pip install open3d xatlas scipy opencv-python-headless`.
2. `node reduz.mjs original.glb leve 18000` reduz a malha, com mais triângulos no rosto e nas mãos.
3. `ALTO=original.glb python3 assa.py leve ../../personagens/modelos/aiko.glb textura.png` passa a textura do original para a malha leve. A textura precisa usar as UVs do original. No GLB "shaded" do Rodin ela vem embutida como emissiva: extraia a imagem e passe aqui, que ela entra como cor base.

Sem `textura.png`, o passo 3 pinta cores provisórias por região. Essa pintura só vale para este arquivo da Aiko.

Olhos: a variável `OLHOS` pinta uma íris azul por cima da original no passo 3, com centro e raio em metros no espaço do original. A Aiko usa `OLHOS='[[-0.03278,1.75467,0.0728,0.0053],[0.03533,1.75422,0.0727,0.0053]]'`. O brilho ao usar magia é o campo `olhos` em `CORPOS`; quando ele acende é decidido em `get olhar()`, em `js/player.js`.
