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

## Trazer o corpo inteiro

O jogo aceita uma personagem inteira em `.glb`, com ou sem esqueleto. A malha dobra nas juntas do jogo, então andar, voar, rolar, nadar, golpear e a primeira pessoa funcionam com os mesmos movimentos.

**O que o arquivo precisa ter**

- Uma personagem só, vestida, de pé, com os braços abertos em T (ou em A) e as pernas um pouco separadas.
- Mãos vazias e longe do corpo. Cabelo curto, sem encostar nos ombros.
- Braços e pernas à mostra ou com roupa justa. Pano solto entre as pernas estica quando ela corre.
- GLB com textura, sem compressão (Draco, Meshopt e KTX2 não abrem), até 60 MB.
- Tamanho, posição e direção não importam: o jogo acerta.

**O que é melhor deixar de fora:** asas, espada e saia comprida. As do jogo já se mexem sozinhas e entram por cima. Se vier tudo junto, também abre: as asas do arquivo passam a bater no lugar das do jogo, mas a saia dobra com as pernas em vez de balançar, e a espada fica dura no quadril.

**Passo a passo com o Tripo3D**

1. Peça ao gerador de imagens a mesma personagem em três vistas, sem asas, sem espada e sem saia. Um pedido que serve: "Mesma personagem, mesmo rosto, cabelo e proporções, em pose de T, corpo inteiro, fundo cinza liso, luz uniforme. Sem asas, sem espada e sem saia: no lugar da saia, short preto justo com o mesmo cinto. Mantenha o peitoral de metal, a malha preta de gola alta e as botas. Faça uma imagem de frente, uma de costas e uma de lado."
2. No Tripo3D, use a entrada de várias imagens, com frente, costas e lado.
3. Se houver redução de polígonos, algo entre 20 mil e 50 mil faces já basta. O jogo reduz para até 18 mil triângulos.
4. Exporte em GLB. Não precisa de esqueleto: o jogo acha ombro, cotovelo, quadril e joelho pela forma. Se o arquivo tiver esqueleto com nomes do Tripo3D, Mixamo, Unreal, VRM ou Blender, o jogo usa o dele.
5. No jogo: Guarda-roupa, toque em **Corpo**, abra "Modificar com outra ferramenta" e toque em **Trazer peça 3D**.
6. Confira e ajuste nos botões: girar, ombros e quadril mais altos ou mais baixos, e usar a cabeça do arquivo ou a do jogo.

A roupa do jogo sai ao trazer o corpo e volta quando você escolhe "Do jogo". Dá para vestir peças do jogo por cima, como a saia. O corpo fica salvo só naquele aparelho.

Sobre o plano grátis do Tripo3D (visto na página deles em 27/12/2026): só exporta modelos da versão H2.5, com limite por mês, os modelos ficam públicos e o uso é não comercial. Confira antes de usar em algo que vá vender.

## A Aiko do Rodin

O corpo padrão da Aiko foi gerado no Rodin (hyper3d.ai) e fica em `personagens/modelos/aiko.glb`: 18 mil triângulos e uma textura de 2048 pixels, feitos a partir do original de 900 mil. Ele é listado em `CORPOS`, em `personagens/roupas/indice.js`, e só é baixado quando está em uso. A Aiko anterior continua no Guarda-roupa, em **Corpo**, "Do jogo".

- No Rodin, baixe a versão **shaded** em GLB, que é a que traz a cor.
- Arquivo pesado demais para o celular: os passos para reduzir estão em `ferramentas/corpo/LEIA.md`.
- Peitorais, tiaras e elmos do jogo foram feitos nas medidas do corpo anterior e atravessam este. Os conjuntos entram sem eles.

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
