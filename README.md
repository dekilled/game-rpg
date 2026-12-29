# Elfa dos Ventos

Protótipo de mecânica de combate no chão e no ar, feito para jogar no navegador do celular (Three.js, sem etapa de build).

Gráficos: Leve (padrão no celular: 30 quadros/s, resolução 1x, sem sombra projetada), Equilibrado e Bonito. As medidas ficam em `GRAF`, em `js/main.js`.

Para rodar: sirva a pasta com qualquer servidor estático (`python3 -m http.server`) e abra `index.html`.

| Arquivo | O que tem |
| --- | --- |
| `js/player.js` | Movimento, voo, acrobacias, golpes, guarda e esquiva |
| `js/criatura.js` | Criaturas com malha e esqueleto em `.glb`: baixa uma vez e reaproveita |
| `js/ogro.js` | O ogro: aviso, golpes, martelo de tronco, passada, tranco ao apanhar e queda |
| `js/enemies.js` | Inimigos, IA e projéteis |
| `personagens/` | Corpo, cabelo e roupas, só dados. Formato e troca de texturas e modelos em `personagens/GUIA.md` |
| `js/roupeiro.js` | Monta corpo e roupas a partir dos dados, molde de textura, entrada e saída de `.glb` |
| `js/cabeca.js` | Cabeça pronta em `.glb` (Tripo3D e parecidos): encaixa, corta e deixa leve |
| `js/corpo3d.js` | Corpo inteiro em `.glb`, com ou sem esqueleto: acha as juntas e liga às do jogo |
| `personagens/modelos/` | Corpos prontos em `.glb`. Como reduzir um original pesado: `ferramentas/corpo/LEIA.md` |
| `js/guardaroupa.js` | Tela de guarda-roupa e arquivos trazidos pelo jogador |
| `js/agua.js` | Entrar na água, nadar, molhar, secar e sacudir as asas |
| `js/hero.js` | Esqueleto, asas, cabelo e poses |
| `js/world.js` | Cenário, anéis de vento e colisão |
| `js/input.js` | Toque, gestos, tela girada e teclado |
| `js/main.js` | Câmera (terceira e primeira pessoa), interface, treino e ondas |
| `js/fx.js` | Partículas, rastros e som |

`lib/three.module.min.js` é o Three.js 0.160.0 (licença MIT em `lib/three.LICENSE`).

`lib/gltf/` são os módulos GLTFLoader, GLTFExporter e BufferGeometryUtils do three.js r160 (MIT), carregados só ao trazer ou baixar um modelo.

## Outros personagens

Armas e interações não dependem da elfa. Um personagem novo precisa das mesmas juntas (`pelvis`, `chest`, `head`, `arm`, `elbow`, `hand`, `leg`, `knee`, `foot`, com `L` e `R`):

- `js/corpo.js`: mãos que alcançam um ponto e agachar com os pés plantados. Mede o próprio esqueleto.
- `js/armas.js`: sacar, guardar, empunhar com uma ou duas mãos, puxar a corda do arco.
- `js/objetos.js`: baú, itens e porta. O ator precisa ter `p`, `v`, `yaw`, `corpo`, `ars` e `ganha(item)`. O item pego fica em `carrega`; dá para colocar em móveis ou no chão, ou usar (`usaItem`). A porta abre e fecha.
- `js/magias.js`: tabela `MAGIAS` (custo em mana, dano, duração) e os efeitos. Quem conjura precisa de `c`, `v`, `corpo`, `ars`, `magias` (lista do que sabe), `mana`, `gastaMana(custo)`, `rumo()`, `target(alcance)`, `tk` e `carrega`. Cada raça pode ter a sua lista.
- `makeHero(scene, { altura })`: altura em metros.

Os gastos de fôlego ficam todos na tabela `ESFORCO`, em `js/player.js`. A evolução alivia até 35%.
