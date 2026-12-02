import type { Candle } from './engine';

export type Crop = { x: number; y: number; width: number; height: number };
export type VisualScan = {
  candles: Candle[];
  detected: number;
  green: number;
  red: number;
  quality: 'good' | 'weak' | 'none';
  message: string;
};

type PixelColumn = { x:number; count:number; green:number; red:number; minY:number; maxY:number; bodyRows:number[] };

const isBull = (r:number,g:number,b:number) => g > 90 && g-r > 28 && g-b > 10 && g > b*1.08;
const isBear = (r:number,g:number,b:number) => r > 115 && r-g > 32 && r-b > 22 && r > g*1.12;

/**
 * Visual-only candidate detector. It estimates candle-shaped colored components
 * in the selected crop. Pixel coordinates are NOT OHLC prices and must not be
 * used to generate trading signals.
 */
export function scanChartPixels(
  image: ImageData,
  crop: Crop,
  candleIntervalSeconds = 5,
  now = Date.now(),
): VisualScan {
  const { width, height, data } = image;
  const x0 = Math.max(0, Math.floor(crop.x * width));
  const x1 = Math.min(width, Math.floor((crop.x + crop.width) * width));
  const y0 = Math.max(0, Math.floor(crop.y * height));
  const y1 = Math.min(height, Math.floor((crop.y + crop.height) * height));
  if (x1-x0 < 80 || y1-y0 < 50) {
    return { candles:[], detected:0, green:0, red:0, quality:'none', message:'Área muito pequena. Selecione somente a região dos candles.' };
  }

  const columns: PixelColumn[] = [];
  for (let x=x0; x<x1; x++) {
    let green=0, red=0, minY=y1, maxY=y0;
    const bodyRows:number[]=[];
    for (let y=y0; y<y1; y++) {
      const i=(y*width+x)*4;
      const rr=data[i], gg=data[i+1], bb=data[i+2];
      const bull=isBull(rr,gg,bb), bear=isBear(rr,gg,bb);
      if (!bull && !bear) continue;
      if (bull) green++; else red++;
      minY=Math.min(minY,y); maxY=Math.max(maxY,y);
      bodyRows.push(y);
    }
    const count=green+red;
    // Ignore isolated anti-aliased pixels and horizontal UI noise.
    if (count >= 2 && maxY-minY >= 3 && maxY-minY <= Math.min(150,(y1-y0)*0.8)) {
      columns.push({x,count,green,red,minY,maxY,bodyRows});
    }
  }

  // Cluster neighboring colored columns into vertical candle-like components.
  const clusters:PixelColumn[][]=[];
  let cluster:PixelColumn[]=[];
  let previousX=-100;
  for (const col of columns) {
    if (cluster.length && col.x-previousX > 3) {
      clusters.push(cluster);
      cluster=[];
    }
    cluster.push(col);
    previousX=col.x;
  }
  if (cluster.length) clusters.push(cluster);

  const candidates=clusters.filter(group => {
    const span=group[group.length-1].x-group[0].x+1;
    const pixels=group.reduce((s,c)=>s+c.count,0);
    const top=Math.min(...group.map(c=>c.minY));
    const bottom=Math.max(...group.map(c=>c.maxY));
    const vertical=bottom-top+1;
    return span >= 2 && span <= 16 && pixels >= 7 && vertical >= 5 && vertical <= Math.min(150,(y1-y0)*0.8);
  }).slice(-100);

  const candles:Candle[]=candidates.map((group,index) => {
    const top=Math.min(...group.map(c=>c.minY));
    const bottom=Math.max(...group.map(c=>c.maxY));
    const green=group.reduce((s,c)=>s+c.green,0);
    const red=group.reduce((s,c)=>s+c.red,0);
    const bullish=green>=red;
    const bodyYs=group.flatMap(c=>c.bodyRows);
    const bodyTop=Math.min(...bodyYs);
    const bodyBottom=Math.max(...bodyYs);
    const mid=(bodyTop+bodyBottom)/2;
    const half=Math.max(1,(bodyBottom-bodyTop)/2);
    return {
      time:now-(candidates.length-index)*candleIntervalSeconds*1000,
      open: bullish ? mid+half : mid-half,
      high:top,
      low:bottom,
      close:bullish ? mid-half : mid+half,
      volume:green+red,
    };
  });

  const green=candidates.filter(group=>group.reduce((s,c)=>s+c.green,0)>group.reduce((s,c)=>s+c.red,0)).length;
  const red=candidates.length-green;
  const quality=candidates.length>=12?'good':candidates.length>=4?'weak':'none';
  const message=quality==='good'
    ? 'Candidatos visuais localizados. A contagem ainda precisa ser conferida; não representa cotação nem sinal.'
    : quality==='weak'
      ? 'Poucos candidatos encontrados. Ajuste o recorte para incluir os candles e excluir menus/indicadores.'
      : 'Não foi possível identificar candles com confiança. Confira o recorte, o zoom e as cores do gráfico.';
  return {candles,detected:candidates.length,green,red,quality,message};
}
