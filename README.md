# CandleX — Screen Analyzer

Plataforma de análise visual para gráficos de opções binárias, com foco em Forex e OTC. O usuário observa o resultado e realiza qualquer entrada manualmente.

## Screen Analyzer (experimental)

- Usa `navigator.mediaDevices.getDisplayMedia` para o usuário compartilhar uma aba ou janela.
- O usuário seleciona manualmente a região do gráfico.
- A análise de pixels acontece localmente no navegador, sem enviar imagens para um servidor.
- Detecta agrupamentos de pixels verdes/vermelhos e estima geometria de candles.
- Atualiza a leitura visual aproximadamente a cada 1,2 segundo enquanto a captura estiver ativa.
- A captura pode ser encerrada pelo usuário ou pelo controle nativo de compartilhamento do navegador.

**Limitações importantes:** isto não é uma integração oficial com a Quotex. O navegador não recebe os preços internos, ticks, timestamps ou OHLC do broker; a geometria é estimada a partir de pixels. Cores, zoom, tema, indicadores, linhas, compressão e layout podem gerar falsos candles. A pontuação técnica derivada de coordenadas visuais não é uma probabilidade de acerto e não deve ser usada como sinal operacional sem validação extensa. Testar somente em conta demo. Não há execução automática.

## Motor técnico

- EMA 9 e EMA 21.
- RSI 14.
- Momentum de três candles.
- Saída CALL, PUT ou AGUARDAR quando existem dados suficientes.
- Índice de confluência heurístico, não taxa de acerto calibrada.

## Dados históricos opcionais

O modo CSV permanece disponível como alternativa para testes offline. Formato:

```csv
timestamp,price
2026-12-01T10:00:00Z,1.08520
2026-12-01T10:00:01Z,1.08524
```

Aceita timestamp ISO ou Unix em segundos/milissegundos. O CSV não é necessário para usar o Screen Analyzer.

## Privacidade e permissões

- A captura de tela requer ação explícita do usuário e permissão do navegador.
- O usuário deve compartilhar apenas a aba/janela desejada.
- Não solicitar nem armazenar senha, cookie ou token da Quotex.
- Não há envio de ordens.

## Stack

- React + TypeScript + Vite
- Captura de tela via MediaDevices API
- Processamento local via Canvas 2D

## Executar localmente

```bash
npm install
npm run dev
```

## Próximas etapas

1. Validar detecção de candles em capturas reais da interface Quotex.
2. Adicionar calibração por tema/cores e exclusão de indicadores/elementos da tela.
3. Comparar candles visuais com dados de referência para medir erro.
4. Somente depois avaliar uso de sinais derivados dessa captura.
5. Adicionar a camada explicativa de IA quando a leitura de dados estiver validada.
