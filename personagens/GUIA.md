# Personagens, roupas e texturas

Nada de corpo ou roupa está dentro do código do jogo. São arquivos de dados nesta pasta:

- `elfa.js`: medidas, juntas e corpo base (com top e short simples).
- `roupas/viajante.js`, `guerreira.js`, `rio.js`, `alada.js`: as peças.
- `roupas/cabelos.js`: cabelos e cores das asas.
- `roupas/rostos.js` e `texturas/`: a cabeça e a pintura do rosto.
- `roupas/indice.js`: a lista do que aparece no guarda-roupa e os conjuntos prontos.

## Trocar sem mexer em arquivo nenhum

No jogo: Guarda-roupa, "Modificar com outra ferramenta". Escolha a peça antes. O que você trouxer fica salvo só naquele aparelho.

**Textura.** Baixe o molde (PNG de 1024 x 1024). Cada quadro é uma parte da peça, com o nome escrito. Pinte por cima e traga de volta. Os dois lados do corpo usam o mesmo quadro. PNG, JPG e WebP servem.

**Modelo 3D.** Baixe o modelo: um `.glb` com o manequim e as roupas atuais, em metros, de pé, olhando para +Z (no Blender, para -Y).

1. Faça a peça por cima do manequim, sem mudar escala nem posição dele. A altura do modelo é 1,79 m; o jogo ajusta para a altura do personagem.
2. Separe a peça por junta: um objeto para cada parte do corpo que se mexe, com o nome da junta depois de `_`, como `casaco_chest` ou `casaco_armL`. Sem nome de junta, a peça segue o lugar escolhido (Tronco vai para `chest`).
3. Não use esqueleto nem animação: cada objeto acompanha a junta inteiro.
4. Exporte só a peça em `.glb`, sem compressão Draco. O que tiver nome começando com `corpo` é ignorado.
5. Limites: 12 MB e 30 mil triângulos. Para celular, mire em 3 mil.

Juntas: `pelvis`, `chest`, `head`, `armL/R`, `elbowL/R`, `handL/R`, `legL/R`, `kneeL/R`, `footL/R`. `L` é o lado esquerdo dela.

## Trazer uma cabeça pronta (Tripo3D e parecidos)

O jogo aceita uma cabeça em `.glb` com textura no lugar da atual. Não precisa de nome de junta, escala ou posição certos.

1. Gere só a cabeça, de uma imagem de frente, com fundo liso, rosto reto e boca fechada. Cabelo curto e preso dentro da mesma peça funciona melhor.
2. Exporte em **GLB**, com textura e sem compressão (Draco, Meshopt e KTX2 não abrem). Se houver escolha de quantidade de polígonos, use a menor que ainda pareça com ela.
3. No jogo: Guarda-roupa, toque em **Rosto**, abra "Modificar com outra ferramenta" e toque em **Trazer peça 3D**.
4. Acerte nos botões que aparecem embaixo do Rosto: menor, maior, subir, descer, para trás, para a frente, girar, cortar pescoço. Se ela vier olhando para o lado, use Girar.
5. O cabelo do jogo sai sozinho, porque a cabeça costuma vir com o dela. Se quiser o do jogo, escolha em Cabelo.

O que o jogo faz: centraliza, acerta o tamanho, reduz para até 12 mil triângulos e diminui a textura para 1024 pixels. Se vier um corpo inteiro, usa só a cabeça. Limite: 40 MB. A cabeça entra inteira, sem piscar nem mexer a boca. Fica salva só naquele aparelho.

Corpo inteiro com esqueleto próprio ainda não entra.

## Criar uma peça em arquivo

```js
{ id: 'colete', nome: 'Colete', lugar: 'tronco', cobre: ['torso', 'top'], partes: {
  chest: [{ f: 'torno', a: [[0, 0], [.11, 0], [.15, .22], [.07, .36]], c: '#7a3b2e', c2: '#c9804f', s: [1.08, 1, .8] }],
  'elbow*': [{ f: 'cilindro', a: [.05, .04, .15], c: '#7a3b2e', p: [0, -.13, 0] }],
} }
```

- `lugar`: `rosto`, `tronco`, `quadril`, `bracos`, `pes`, `costas`, `cabeca`, `cabelo` ou `asas`.
- `cobre`: partes do corpo que somem debaixo da peça: `torso`, `top`, `pescoco`, `short`, `barriga`, `coxa`, `barra`, `canela`, `pe`.
- `partes`: por junta. `*` no fim vale para os dois lados.
- `saia: { n, comp, larg, raio, c, c2, reta }` e `capa: { p, elos, elo, larg, c, c2 }` criam as partes que balançam.
- `saiao: { comp, raio, abre, fenda, bico, c, c2 }`: saia comprida de pano, que acompanha as pernas. `fenda` é a abertura na frente e `bico` alonga as pontas.
- `fios: [{ p, elo, raios, larg, solto, c, c2 }]`: mechas de cabelo que balançam.
- `asas: { osso, clara, escura, ponta }`: as quatro cores das penas.

Cada parte tem `f` (forma), `a` (medidas), `c` e `c2` (cor embaixo e em cima), `p` (posição a partir da junta), `r` (rotação em radianos) e `s` (escala). `liso: true` tira o contorno preto, bom para detalhes pequenos do rosto.

| forma | medidas |
|---|---|
| `capsula` | raio, comprimento |
| `esfera`, `octaedro` | raio |
| `cilindro` | raio em cima, raio embaixo, altura |
| `cone` | raio, altura, lados |
| `torno` | pontos `[raio, altura]` de baixo para cima |
| `aro` | raio, espessura, lados, voltas |
| `caixa` | largura, altura, fundo |
| `pena` | comprimento, largura |
| `cabeca` | cortes `[altura, meia largura, frente, centro, atrás]` relevos `[x, y, sx, sy, altura]` e perfil `[y, frente, espalha]` (a linha do meio vista de lado), em pixels do desenho de frente |
| `mecha` | pontos da linha, largura, espessura |

`pintura: 'arquivo.webp'` na peça e `pintura: true` na parte usam uma imagem de `texturas/` projetada de frente, como no rosto da Aiko.

## Outro personagem

Copie `elfa.js`, mude `nome`, `altura`, `juntas`, `corpo` e `roupa`, e crie com `makeHero(cena, { ficha })`. As mesmas roupas servem. A passada foi calculada para as pernas do modelo atual, então mantenha as proporções das pernas e use `altura` para crescer ou encolher.
