# CandleX — Live Market Lab

Plataforma de leitura técnica para Forex e OTC, com expiração-alvo de 5 segundos e decisão manual pelo usuário.

## Feed Forex ao vivo

O terminal integra o feed público da biquote:

- Conexão SignalR em `https://biquote.io/hubs/tick`.
- Não exige API key ou cadastro para endpoints públicos de leitura, conforme documentação do provedor.
- Carrega histórico recente de ticks por REST e depois recebe atualizações por streaming.
- Usa `mid` como preço de referência (média entre bid e ask) para construir candles OHLC locais.
- Exibe bid, ask, spread, timestamp, origem e estado da cotação.
- Marca dados atrasados/mercado fechado e bloqueia oportunidades quando a cotação não está fresca.
- Reconecta automaticamente e permite reconexão manual.

**Limitação de mercado:** esse feed é independente da Quotex e não reproduz a cotação da corretora. Não use os preços Forex desse provedor como substitutos dos ativos OTC da Quotex. O feed é uma fonte de mercado de terceiros, não uma fita consolidada oficial de câmbio.

## Quotex OTC

OTC permanece bloqueado até conectar uma fonte específica e validar o fluxo. A Quotex não publica uma API oficial. Uma opção independente é OTCharts: API somente leitura, sem login/SSID da corretora. O plano gratuito documentado oferece cinco símbolos OTC e 200 requisições no primeiro mês, mas **não inclui streaming ao vivo**; streaming começa nos planos pagos. Portanto, o nível gratuito serve para integração inicial e testes pontuais, não para um analisador 5s contínuo. O CandleX não mistura Forex com OTC nem lê credenciais, cookies ou sessão da Quotex. Consulte https://otcharts.com/api e https://otcharts.com/quotex-api.

## Gráfico e candles

- Candles de 5 segundos construídos a partir dos ticks recebidos.
- OHLC local com timestamps do provedor.
- Timeframes adicionais calculados a partir dos mesmos ticks em memória.
- Indicador explícito quando não há feed ou quando os dados ficam atrasados.
- CSV é mantido apenas como ferramenta de teste offline; dados importados não liberam sinais.

## Estratégia Confirm 5s (experimental)

- Requer no mínimo 60 candles fechados.
- Verifica regularidade temporal dos candles e frescor da última cotação.
- Exige seis filtros simultâneos: EMA 9/21 alinhadas, inclinação da EMA rápida, RSI em faixa moderada, sequência de fechamentos, candle com corpo dominante e volatilidade normal.
- Sem todos os filtros, sem dados recentes ou sem feed Forex ao vivo: `AGUARDAR`.
- A contagem de filtros não é probabilidade de acerto e não representa vantagem estatística comprovada.

## Screen Analyzer

A captura de tela permanece como ferramenta auxiliar de inspeção visual. Pixels não são preços, OHLC ou timestamps de mercado e não podem alimentar o motor de oportunidades.

## Segurança e escopo

- Somente leitura de dados públicos de mercado.
- Sem integração de login, senha, cookies ou tokens da Quotex.
- Sem envio de ordens, cliques automáticos ou execução de operações.
- Testar qualquer hipótese em ambiente demo e medir os resultados incluindo payout, spread, latência e diferenças entre o provedor e a corretora.

## Stack

- React + TypeScript + Vite
- Microsoft SignalR client
- biquote public market-data API

## Executar localmente

```bash
npm install
npm run dev
```

## Próximas etapas

1. Confirmar o formato real do histórico de ticks e a estabilidade do streaming em execução.
2. Validar timestamps, gaps, spread e latência em vários períodos.
3. Comparar Forex feed com a cotação da corretora apenas para estudo, sem assumir equivalência.
4. Implementar replay/backtest com ticks históricos e resultado líquido condicionado ao payout.
5. Integrar OTC somente após selecionar uma fonte específica e validar os seus dados.
