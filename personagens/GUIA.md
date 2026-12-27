# Personagens, roupas e texturas

Nada de corpo ou roupa está dentro do código do jogo. São arquivos de dados nesta pasta:

- `elfa.js`: medidas, juntas e corpo base (com top e short simples).
- `roupas/viajante.js`, `guerreira.js`, `rio.js`, `alada.js`: as peças.
- `roupas/cabelos.js`: cabelos e cores das asas.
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

## Criar uma peça em arquivo

```js
{ id: 'colete', nome: 'Colete', lugar: 'tronco', cobre: ['torso', 'top'], partes: {
  chest: [{ f: 'torno', a: [[0, 0], [.11, 0], [.15, .22], [.07, .36]], c: '#7a3b2e', c2: '#c9804f', s: [1.08, 1, .8] }],
  'elbow*': [{ f: 'cilindro', a: [.05, .04, .15], c: '#7a3b2e', p: [0, -.13, 0] }],
} }
```

- `lugar`: `tronco`, `quadril`, `bracos`, `pes`, `costas`, `cabeca`, `cabelo` ou `asas`.
- `cobre`: partes do corpo que somem debaixo da peça: `torso`, `top`, `pescoco`, `short`, `barriga`, `coxa`, `barra`, `canela`, `pe`, `iris`.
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

## Outro personagem

Copie `elfa.js`, mude `nome`, `altura`, `juntas`, `corpo` e `roupa`, e crie com `makeHero(cena, { ficha })`. As mesmas roupas servem. A passada foi calculada para as pernas do modelo atual, então mantenha as proporções das pernas e use `altura` para crescer ou encolher.
