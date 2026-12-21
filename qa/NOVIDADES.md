# Novidades do app: como anunciar uma versão grande

Vale para implementações ou melhorias grandes, que a pessoa vai notar na tela. Ajustes pequenos e ciclos da IA não ganham aviso; eles entram na próxima versão grande.

## 1. Dar número e nome
- Número: x.0 para mudanças de tela ou de jeito de usar; x.y para recursos novos.
- Nome: um objeto ou imagem da fé ligado ao que a versão trouxe. Já usados: 1.0 Gênesis, 1.1 Rosa dos Ventos, 1.2 Pergaminho, 1.3 Pastor, 2.0 Vitral.
- `window.B90_VER = "<número> <Nome> · <data><letra>"`.

## 2. No módulo de novidades (script "Novidades do app" em work.html)
- Acrescentar a versão em `VERSOES` (v, n, d, o = uma linha do que mudou).
- Acrescentar uma entrada em `NEWS` com: `id` (data AAAA-MM-DD, maior que a anterior), `t` (título curto), `resumo` (3 a 4 itens) e `steps`.
- Os passos seguem o padrão dos outros tours: um vídeo de celular (`nxMock(k)` + `nxPlay(k)`, com dedo, toques e legendas) e, embaixo, os controles de verdade (botões ou chaves que já mudam o app).
- Primeiro passo: apresentação com o selo "Versão x · Nome". Último: onde ficam as opções.

## 3. Nos tours fixos
- Os mesmos passos entram no tour do assunto (lista `h` do item em `TG`) e no tour inicial (`TOUR_ADD`). Assim quem instala do zero vê tudo sem receber o aviso.

## 3b. Se for uma opção de personalização
- A opção mora na tela Personalizar a tela (menu ☰ ou Ajustes), não espalhada por outros painéis.
- A tela Preferências e personalização ocupa a tela toda, como os tours. A prévia fixa no topo muda conforme a seção (tema e fundo, letras em tamanho real, botões, como o texto aparece com ▶, ajuste da tela): ligue a opção nova a uma seção em `SECF` (ou crie uma em `pvCard`/`pvHTML`) e escreva a frase da mudança em `pvDiff`/`lookChanged`.
- O passo do tour usa a mesma mini tela em vídeo (`nxMock`/`nxPlay`).

## 4. Testar
- Aviso aparece para quem já usava (b90_toured = true).
- "Ver o tutorial" abre o tour Novidades; os vídeos rodam sem erro.
- "Não quero ver" grava b90_newsSeen e o aviso não volta depois de recarregar.
- Menu ☰ → "Novidades do app" mostra a versão nova.
- Tour do assunto contém os passos novos.

## 5. Publicar
Pipeline de sempre: standalone, PWA (cache +1), biblia90 e docs, commit/push e o artifact.
