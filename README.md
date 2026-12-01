# CandleX — Smart Candle Analytics

Plataforma web de análise para opções binárias, com suporte planejado a ativos Forex e OTC e foco inicial em candles de 5 segundos. O usuário analisa os sinais e realiza qualquer entrada manualmente na própria plataforma.

## Estado atual

Esta primeira entrega contém a estrutura do frontend e um dashboard demonstrativo. **Ainda não há conexão com corretora, feed de cotações, sinais reais, previsões ou execução de operações.** O gráfico é ilustrativo e os indicadores ficam sem valores até a integração de dados e validação.

## Escopo do produto

- Mercados-alvo: Forex e OTC.
- Sinais informativos: CALL, PUT e AGUARDAR.
- Expiração inicial em estudo: 5 segundos.
- Sem login na corretora e sem execução automática de operações.
- Forex e OTC devem ser tratados como feeds distintos e validados separadamente; não presumir que cotações de terceiros reproduzem exatamente os preços de liquidação da Quotex.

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

1. Definir uma fonte de dados de mercado autorizada e confiável.
2. Implementar ingestão e normalização de ticks/candles, incluindo timestamps e latência.
3. Construir indicadores e regras transparentes para CALL, PUT e AGUARDAR.
4. Criar backtesting com custos, payout, latência e validação fora da amostra.
5. Exibir métricas com amostra, período e metodologia; nunca apresentar estimativas como resultados comprovados.

## Aviso

O CandleX é uma ferramenta de análise e pesquisa. Não garante resultados e não constitui recomendação financeira. A interface inicial opera apenas com dados demonstrativos.