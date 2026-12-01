# CandleX — Smart Candle Analytics

Plataforma de análise para opções binárias com foco em Forex e OTC. O usuário recebe leituras técnicas e realiza qualquer entrada manualmente.

## Funcionalidades implementadas

- Importação local de CSV com observações de preço e timestamp.
- Agregação de observações em candles OHLC por período selecionado.
- Indicadores EMA 9, EMA 21, RSI 14 e momentum de três candles.
- Motor heurístico de leitura: CALL, PUT ou AGUARDAR.
- Índice de confluência técnica explicável (não é probabilidade de acerto).
- Diário local de sinais com marcação manual WIN, LOSS ou IGNORAR.
- Interface responsiva com tema escuro.

## Formato de dados aceito

CSV com cabeçalho:

```csv
timestamp,price
2026-12-01T10:00:00Z,1.08520
2026-12-01T10:00:01Z,1.08524
2026-12-01T10:00:02Z,1.08518
```

Também aceita timestamp Unix em segundos ou milissegundos e separador ponto e vírgula. A coluna de preço pode se chamar `price` ou `close`. Para formar candles de 5 segundos úteis, forneça observações de preço com frequência suficiente. São necessários pelo menos 22 candles para o motor emitir CALL ou PUT; antes disso, ele retorna AGUARDAR.

## Estado da integração de mercado

**Ainda não existe feed de cotações em tempo real conectado.** O CSV é uma entrada manual para testar e utilizar o motor com dados históricos ou exportados. Os dados importados não são tratados como cotações atuais.

A Quotex não publica uma API oficial para desenvolvedores. A OTCharts oferece um feed independente de leitura para Quotex, mas o nível gratuito descrito pelo provedor não inclui transmissão ao vivo; o streaming começa em plano pago. Qualquer feed de terceiros precisa ser identificado como independente e validado contra a plataforma. Nunca compartilhar login, senha ou token de sessão da corretora.

## Segurança e escopo

- Sem login na corretora.
- Sem envio de ordens ou execução automática.
- Sem promessas de rentabilidade.
- O índice de confluência é uma pontuação interna de regras técnicas, não uma taxa de acerto nem uma probabilidade calibrada.
- OTC é um mercado de cotações próprias da plataforma; não deve ser confundido com o mercado Forex interbancário.

## Stack

- React + TypeScript
- Vite
- Lucide React
- CSS responsivo

## Executar localmente

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Próximas etapas

1. Validar uma fonte de cotações Forex e OTC compatível com o CandleX.
2. Criar um backend seguro para credenciais do provedor e streaming de ticks.
3. Implementar análise contínua em tempo real e sincronização de relógio.
4. Criar backtesting com metodologia, amostra e resultados verificáveis.
5. Só depois adicionar a camada explicativa de IA via n8n.
