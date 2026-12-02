import type { Candle, Signal } from './engine';

export type ConfirmDiagnostics = {
  sampleSize: number;
  intervalSeconds: number | null;
  dataFresh: boolean;
  trend: 'UP' | 'DOWN' | 'MIXED' | 'UNKNOWN';
  rsi: number | null;
  bodyRatio: number | null;
  volatility: 'LOW' | 'NORMAL' | 'HIGH' | 'UNKNOWN';
  gatesPassed: number;
  gatesTotal: number;
  signal: Signal;
};

function ema(values:number[], period:number):number|null {
  if(values.length<period) return null;
  const k=2/(period+1);
  let value=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
  for(let i=period;i<values.length;i++) value=values[i]*k+value*(1-k);
  return value;
}

function rsi(values:number[], period=14):number|null {
  if(values.length<=period) return null;
  let gains=0, losses=0;
  for(let i=1;i<=period;i++) {
    const d=values[i]-values[i-1];
    if(d>0) gains+=d; else losses-=d;
  }
  let avgGain=gains/period, avgLoss=losses/period;
  for(let i=period+1;i<values.length;i++) {
    const d=values[i]-values[i-1];
    avgGain=(avgGain*(period-1)+Math.max(0,d))/period;
    avgLoss=(avgLoss*(period-1)+Math.max(0,-d))/period;
  }
  if(avgLoss===0) return 100;
  return 100-100/(1+avgGain/avgLoss);
}

const emptySignal=(reason:string, candles:Candle[], relativeStrength:number|null, fast:number|null, slow:number|null):Signal=>({
  direction:'AGUARDAR', confidence:0, reason, rsi:relativeStrength,
  emaFast:fast, emaSlow:slow,
  momentum:candles.length>=4?candles[candles.length-1].close-candles[candles.length-4].close:null,
  updatedAt:candles.length?candles[candles.length-1].time:null,
});

/**
 * Conservative 5-second setup filter. Requires a fresh, regularly spaced OHLC
 * stream. It is a research filter, not a calibrated probability or guarantee.
 */
export function evaluateConfirm5s(candles:Candle[], now=Date.now()):ConfirmDiagnostics {
  const closes=candles.map(c=>c.close);
  const fast=ema(closes,9), slow=ema(closes,21), relativeStrength=rsi(closes);
  const previousFast=ema(closes.slice(0,-1),9);
  const last=candles[candles.length-1];
  const empty=(reason:string, intervalSeconds:number|null=null, dataFresh=false, trend:ConfirmDiagnostics['trend']='UNKNOWN', bodyRatio:number|null=null, volatility:ConfirmDiagnostics['volatility']='UNKNOWN', passed=0):ConfirmDiagnostics=>({
    sampleSize:candles.length, intervalSeconds, dataFresh, trend, rsi:relativeStrength,
    bodyRatio, volatility, gatesPassed:passed, gatesTotal:6,
    signal:emptySignal(reason,candles,relativeStrength,fast,slow),
  });
  if(candles.length<60) return empty('Aguardando pelo menos 60 candles fechados de 5 segundos para o filtro conservador.');
  const recent=candles.slice(-20);
  const gaps=recent.slice(1).map((c,i)=>(c.time-recent[i].time)/1000);
  const medianGap=[...gaps].sort((a,b)=>a-b)[Math.floor(gaps.length/2)];
  if(!Number.isFinite(medianGap)||medianGap<4.5||medianGap>5.5) {
    return empty('A fonte não apresenta candles regulares de 5 segundos. Aguardar uma fonte compatível.',medianGap);
  }
  const age=now-(last.time+5000);
  const fresh=age>=0&&age<=10000;
  if(!fresh) return empty(age<0?'Último candle ainda está em formação. Aguardar o fechamento.':'Dados desatualizados. Aguardar novas cotações.',medianGap,false);
  if(fast===null||slow===null||previousFast===null||relativeStrength===null) return empty('Dados insuficientes para calcular os indicadores.',medianGap,true);
  const previous=candles[candles.length-2];
  const body=Math.abs(last.close-last.open);
  const candleRange=Math.max(1e-12,last.high-last.low);
  const bodyRatio=body/candleRange;
  const ranges=candles.slice(-15).map(c=>Math.max(1e-12,c.high-c.low)).sort((a,b)=>a-b);
  const medianRange=ranges[Math.floor(ranges.length/2)];
  const volatilityRatio=candleRange/medianRange;
  const volatility=volatilityRatio<0.45?'LOW':volatilityRatio>2.2?'HIGH':'NORMAL';
  const bullishTrend=fast>slow;
  const bearishTrend=fast<slow;
  const bullishEmaSlope=fast>previousFast;
  const bearishEmaSlope=fast<previousFast;
  const trend=bullishTrend?'UP':bearishTrend?'DOWN':'MIXED';
  const lastFour=candles.slice(-4);
  const upCloses=lastFour.slice(1).filter((c,i)=>c.close>lastFour[i].close).length;
  const downCloses=lastFour.slice(1).filter((c,i)=>c.close<lastFour[i].close).length;
  const bullishRsi=relativeStrength>=52&&relativeStrength<=64;
  const bearishRsi=relativeStrength>=36&&relativeStrength<=48;
  const bullishCandle=last.close>last.open&&last.close>previous.close&&bodyRatio>=0.55;
  const bearishCandle=last.close<last.open&&last.close<previous.close&&bodyRatio>=0.55;
  const normalVolatility=volatility==='NORMAL';
  const callGates=[bullishTrend,bullishEmaSlope,bullishRsi,upCloses>=2,bullishCandle,normalVolatility];
  const putGates=[bearishTrend,bearishEmaSlope,bearishRsi,downCloses>=2,bearishCandle,normalVolatility];
  const callPassed=callGates.filter(Boolean).length;
  const putPassed=putGates.filter(Boolean).length;
  const passed=Math.max(callPassed,putPassed);
  const diagnostics=empty('Sem confluência suficiente. O modo Confirm prefere perder uma oportunidade a forçar uma entrada.',medianGap,true,trend,bodyRatio,volatility,passed);
  if(callPassed===6) diagnostics.signal={...diagnostics.signal,direction:'CALL',confidence:6,reason:'Candidato CALL: tendência, RSI, sequência, candle de força e volatilidade passaram os 6 filtros. Validar em demonstração; não é probabilidade de acerto.'};
  else if(putPassed===6) diagnostics.signal={...diagnostics.signal,direction:'PUT',confidence:6,reason:'Candidato PUT: tendência, RSI, sequência, candle de força e volatilidade passaram os 6 filtros. Validar em demonstração; não é probabilidade de acerto.'};
  return diagnostics;
}
