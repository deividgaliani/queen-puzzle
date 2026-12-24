# Queen Puzzle

Puzzle lógico estilo Queens (1-Star Battle) feito com **Vite + React + TypeScript + Vanilla CSS**, rodando 100% no navegador com tabuleiros aleatórios de **solução única**.

## Regras

1. **1 bolinha** por **cor** (região)
2. **1 bolinha** por **linha** e por **coluna**
3. **Bolinhas não podem se tocar** (nem na diagonal)

Todas as marcações (**`●`** e **`X`**) são feitas manualmente pelo jogador.

## Recursos

- **4 níveis de dificuldade:** Fácil (`6×6`), Médio (`8×8`), Difícil (`10×10`) e Extremo (`11×11`).
- **Geração aleatória com solução única:** motor isolado em `src/engine/` com Web Worker para não travar a interface.
- **Feedback imediato de conflitos:** sinalização visual na célula, na linha/coluna/cor afetada, nos indicadores de cor e na barra de status.
- **Controles práticos:** ciclo `Vazio → X → ● → Vazio`, clique direito para `●`, arrastar para marcar/apagar vários `X`, navegação por teclado, `Desfazer` (`Ctrl+Z`), `Limpar` e modo de `Símbolos` para acessibilidade.

## Como executar localmente

Requisito: **Node.js 20+**

```bash
git clone https://github.com/deividgaliani/queen-puzzle.git
cd queen-puzzle
npm install
npm run dev
```

## Scripts disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento
- `npm run test` — executa os testes unitários e de geração (Vitest)
- `npm run lint` — verifica o código com `oxlint`
- `npm run build` — valida tipos e gera o build de produção em `dist/`
- `npm run preview` — serve localmente o build de produção
