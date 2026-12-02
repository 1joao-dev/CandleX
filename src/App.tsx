import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bot, CandlestickChart,
  ChevronDown, CircleDot, Clock3, Menu, ShieldCheck, Sparkles, Target,
  TrendingUp, Waves, X, Zap, Upload, FileSpreadsheet, CheckCircle2, LockKeyhole, Eye, EyeOff, ArrowRight, LogOut, UserRound, Users,
} from 'lucide-react';
import { analyzeCandles, buildCandles, parseMarketCsv, type Candle, type Tick } from './lib/engine';
import { scanChartPixels, type Crop, type VisualScan } from './lib/screenAnalyzer';
import { evaluateConfirm5s } from './lib/confirmStrategy';
import { createBiquoteFeed, type FeedSnapshot } from './lib/liveFeed';
import { createQuotexFeed, type QuotexSnapshot } from './lib/quotexFeed';
import Community from './Community';
import CandlynxCompanion, { CandlynxArt } from './CandlynxCompanion';

const forexAssets = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CHF'];
const otcAssets = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'BTC/USD OTC'];
const intervals: Record<string, number> = { '5s': 5, '15s': 15, '1m': 60, '5m': 300 };
type AppPage = 'overview' | 'market' | 'analysis' | 'journal' | 'community';
const pageFromHash = (): AppPage => {
  const page = window.location.hash.startsWith('#/') ? window.location.hash.slice(2).split('/')[0] : 'overview';
  return ['market', 'analysis', 'journal', 'community'].includes(page) ? page as AppPage : 'overview';
};
const otcSymbols: Record<string, string> = { 'EUR/USD OTC': 'EURUSD_otc', 'GBP/USD OTC': 'GBPUSD_otc', 'USD/JPY OTC': 'USDJPY_otc', 'AUD/USD OTC': 'AUDUSD_otc', 'BTC/USD OTC': 'BTCUSD_otc' };

type JournalItem = { id: string; asset: string; market: string; direction: string; at: number; result: 'WIN' | 'LOSS' | 'SKIP' | 'PENDING' };

function Brand({ onHome }: { onHome: () => void }) {
  return <button type="button" className="brand" onClick={onHome} aria-label="CandleX início">
    <span className="brand-symbol"><CandlestickChart size={20} strokeWidth={2.2} /></span>
    <span className="brand-word">CANDLE<span>X</span></span>
    <span className="brand-edition">MARKET LAB</span>
  </button>;
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [market, setMarket] = useState<'Forex' | 'OTC'>('Forex');
  const [asset, setAsset] = useState('EUR/USD');
  const [timeframe, setTimeframe] = useState('5s');
  const [mobileNav, setMobileNav] = useState(false);
  const [activePage, setActivePage] = useState<AppPage>(() => pageFromHash());
  const [isPageTransitioning, setIsPageTransitioning] = useState(false);
  const [pendingPage, setPendingPage] = useState<AppPage | null>(null);
  const pageTransitionTimer = useRef<number | null>(null);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [feedRetry, setFeedRetry] = useState(0);
  const [otcFeed, setOtcFeed] = useState<QuotexSnapshot>({ state: 'unsupported', symbol: '', candles: [], latestPrice: null, lastQuoteAt: null, message: 'Conecte a fonte OTCharts para habilitar o feed OTC.' });
  const [liveFeed, setLiveFeed] = useState<FeedSnapshot>({
    state: 'unsupported', ticks: [], symbol: '', source: '—',
    message: 'Selecione Forex para conectar ao feed público. OTC não é fornecido por esta fonte.',
    lastQuoteAt: null, bid: null, ask: null, spread: null,
  });
  const [fileName, setFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [journal, setJournal] = useState<JournalItem[]>([]);
  const [screenActive, setScreenActive] = useState(false);
  const [screenError, setScreenError] = useState('');
  const [screenStatus, setScreenStatus] = useState('Captura desligada');
  const [screenAspect, setScreenAspect] = useState('16 / 9');
  const [screenScan, setScreenScan] = useState<VisualScan | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragEnd, setDragEnd] = useState<{ x: number; y: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const assets = market === 'OTC' ? otcAssets : forexAssets;
  const importedCandles = useMemo(() => buildCandles(ticks, intervals[timeframe]), [ticks, timeframe]);
  const liveCandles = useMemo(() => buildCandles(liveFeed.ticks, intervals[timeframe]), [liveFeed.ticks, timeframe]);
  const liveClosed5s = useMemo(() => buildCandles(liveFeed.ticks, 5).filter(c => c.time + 5000 <= Date.now()), [liveFeed.ticks, liveFeed.state]);
  const confirm5s = useMemo(() => evaluateConfirm5s(liveClosed5s), [liveClosed5s, liveFeed.state]);
  const otcClosed5s = useMemo(() => otcFeed.candles.filter(c => c.time + 5000 <= Date.now()), [otcFeed.candles, otcFeed.state]);
  const confirmOTC5s = useMemo(() => evaluateConfirm5s(otcClosed5s), [otcClosed5s, otcFeed.state]);
  const hasLiveOTC = market === 'OTC' && otcFeed.state === 'live' && otcFeed.candles.length > 0;
  const hasLiveForex = market === 'Forex' && liveFeed.state === 'live' && liveFeed.ticks.length > 0;
  const candles = hasLiveOTC ? otcFeed.candles : hasLiveForex ? liveCandles : market === 'OTC' ? [] : importedCandles;
  const selectedClosedCandles = candles.filter(c => c.time + intervals[timeframe] * 1000 <= Date.now());
  const rawSignal = timeframe === '5s' ? market === 'OTC' ? confirmOTC5s.signal : confirm5s.signal : analyzeCandles(selectedClosedCandles);
  const feedReady = market === 'OTC' ? hasLiveOTC : hasLiveForex;
  const signal = screenActive || !feedReady
    ? { ...rawSignal, direction: 'AGUARDAR' as const, confidence: 0, reason: screenActive
      ? 'A captura visual não fornece preços OHLC reais. Sinais bloqueados.'
      : market === 'OTC'
        ? otcFeed.message || 'Aguardando fonte OTC da Quotex.'
        : liveFeed.message || 'Aguardando uma fonte de preços ao vivo confiável.' }
    : rawSignal;
  const activeTicks = hasLiveForex ? liveFeed.ticks : [];
  const latestPrice = market === 'OTC' ? otcFeed.latestPrice : hasLiveForex && activeTicks.length ? activeTicks[activeTicks.length - 1].price : null;
  const chartCandles = candles.slice(-32);
  const priceRange = chartCandles.length
    ? { min: Math.min(...chartCandles.map(c => c.low)), max: Math.max(...chartCandles.map(c => c.high)) }
    : { min: 0, max: 1 };
  const range = Math.max(priceRange.max - priceRange.min, Math.abs(priceRange.max) * 0.00001, 0.0000001);
  const priceDigits = asset.includes('JPY') ? 3 : 5;

  useEffect(() => {
    try {
      const saved = localStorage.getItem('candlex-journal');
      if (saved) setJournal(JSON.parse(saved) as JournalItem[]);
    } catch { /* Ignore invalid local journal data. */ }
  }, []);

  useEffect(() => {
    localStorage.setItem('candlex-journal', JSON.stringify(journal));
  }, [journal]);

  useEffect(() => {
    if (market !== 'Forex') {
      setLiveFeed({
        state: 'unsupported', ticks: [], symbol: '', source: '—',
        message: 'O feed Forex é independente e não representa as cotações OTC da Quotex.',
        lastQuoteAt: null, bid: null, ask: null, spread: null,
      });
      return;
    }
    const symbol = asset.replace(/[^A-Z]/g, '');
    setLiveFeed({
      state: 'connecting', ticks: [], symbol, source: 'biquote',
      message: 'Conectando ao feed público de Forex...',
      lastQuoteAt: null, bid: null, ask: null, spread: null,
    });
    const feed = createBiquoteFeed(symbol, setLiveFeed);
    return () => { void feed.stop(); };
  }, [market, asset, feedRetry]);

  useEffect(() => {
    if (market !== 'OTC') {
      setOtcFeed({ state: 'unsupported', symbol: '', candles: [], latestPrice: null, lastQuoteAt: null, message: 'Selecione OTC para conectar ao feed Quotex.' });
      return;
    }
    const symbol = otcSymbols[asset];
    if (!symbol) {
      setOtcFeed({ state: 'error', symbol: '', candles: [], latestPrice: null, lastQuoteAt: null, message: 'Ativo OTC não mapeado.' });
      return;
    }
    setOtcFeed({ state: 'connecting', symbol, candles: [], latestPrice: null, lastQuoteAt: null, message: 'Conectando à fonte OTC...' });
    const feed = createQuotexFeed(symbol, setOtcFeed);
    return () => feed.stop();
  }, [market, asset, feedRetry]);

  useEffect(() => {
    if (!hasLiveForex) return;
    const timer = window.setInterval(() => {
      setLiveFeed(current => {
        if (!current.lastQuoteAt || Date.now() - current.lastQuoteAt > 10000) {
          return { ...current, state: 'stale', message: 'Cotação sem atualização há mais de 10 segundos. Sinais bloqueados.' };
        }
        return current;
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [hasLiveForex]);

  const clearImportedData = () => {
    setTicks([]);
    setFileName('');
    setImportNotice('');
    setImportError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const changeAsset = (next: string) => {
    setAsset(next);
    clearImportedData();
  };

  const startScreenCapture = async () => {
    setScreenError('');
    setScreenStatus('Solicitando permissão do navegador...');
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenError('Seu navegador não oferece captura de tela. Use Chrome ou Edge atualizado em HTTPS.');
      setScreenStatus('Captura indisponível');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 5, max: 10 } },
        audio: false,
      });
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', () => stopScreenCapture());
      setScreenScan(null);
      setCrop(null);
      setScreenActive(true);
      setScreenStatus('Tela conectada · selecione a área do gráfico');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      setScreenError(name === 'NotAllowedError'
        ? 'Captura cancelada. Autorize o compartilhamento da aba da Quotex para continuar.'
        : 'Não foi possível iniciar a captura. Verifique as permissões do navegador.');
      setScreenStatus('Captura desligada');
    }
  };

  const stopScreenCapture = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setScreenActive(false);
    setScreenScan(null);
    setCrop(null);
    setDragStart(null);
    setDragEnd(null);
    setScreenStatus('Captura desligada');
  };

  const pointFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
      y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
    };
  };

  const beginCrop = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!screenActive) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromPointer(event);
    setDragStart(point);
    setDragEnd(point);
  };

  const moveCrop = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart) setDragEnd(pointFromPointer(event));
  };

  const finishCrop = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const end = pointFromPointer(event);
    const nextCrop = {
      x: Math.min(dragStart.x, end.x),
      y: Math.min(dragStart.y, end.y),
      width: Math.abs(end.x - dragStart.x),
      height: Math.abs(end.y - dragStart.y),
    };
    if (nextCrop.width >= 0.12 && nextCrop.height >= 0.12) {
      setCrop(nextCrop);
      setScreenStatus('Área selecionada · analisando pixels do gráfico');
      setScreenError('');
    } else {
      setScreenError('Selecione uma região maior que contenha os candles.');
    }
    setDragStart(null);
    setDragEnd(null);
  };

  useEffect(() => {
    if (!screenActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => setScreenError('Não foi possível reproduzir a captura da tela.'));
  }, [screenActive]);

  useEffect(() => {
    if (!screenActive || !crop) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const scan = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const scale = Math.min(1, 960 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = scanChartPixels(image, crop, intervals[timeframe], Date.now());
      setScreenScan(result);
      setScreenStatus(result.quality === 'good' ? 'Gráfico detectado · leitura visual ativa' : 'Ajuste a região do gráfico');
    };
    scan();
    const timer = window.setInterval(scan, 1200);
    return () => window.clearInterval(timer);
  }, [screenActive, crop, timeframe]);

  const changeMarket = (next: 'Forex' | 'OTC') => {
    setMarket(next);
    setAsset(next === 'OTC' ? otcAssets[0] : forexAssets[0]);
    clearImportedData();
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    setImportError('');
    setImportNotice('');
    try {
      const parsed = parseMarketCsv(await file.text());
      if (!parsed.ticks.length) {
        setImportError(parsed.errors[0] || 'Não foi possível ler os dados deste arquivo.');
        return;
      }
      setTicks(parsed.ticks);
      setFileName(file.name);
      setImportNotice(`${parsed.ticks.length.toLocaleString('pt-BR')} registros importados · ${buildCandles(parsed.ticks, intervals[timeframe]).length} candles no período selecionado.`);
      if (parsed.errors.length) setImportError(parsed.errors.join(' '));
    } catch {
      setImportError('Falha ao abrir o arquivo. Verifique se é um CSV válido.');
    }
  };

  const registerSignal = () => {
    if (signal.direction === 'AGUARDAR') return;
    const item: JournalItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      asset, market, direction: signal.direction, at: Date.now(), result: 'PENDING',
    };
    setJournal(current => [item, ...current].slice(0, 30));
  };

  const setResult = (id: string, result: JournalItem['result']) => {
    setJournal(current => current.map(item => item.id === id ? { ...item, result } : item));
  };

  const formatTime = (value: number) => new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formatPrice = (value: number) => value.toFixed(priceDigits);
  const signalClass = signal.direction.toLowerCase();

  const startPageTransition = (next: AppPage, pushHistory = true) => {
    setMobileNav(false);
    if (next === activePage || isPageTransitioning) return;
    if (activePage === 'market' && next !== 'market' && screenActive) stopScreenCapture();
    setPendingPage(next);
    setIsPageTransitioning(true);
    if (pageTransitionTimer.current !== null) window.clearTimeout(pageTransitionTimer.current);
    pageTransitionTimer.current = window.setTimeout(() => {
      setActivePage(next);
      if (pushHistory) window.history.pushState({ page: next }, '', '#/' + next);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setIsPageTransitioning(false);
      setPendingPage(null);
      pageTransitionTimer.current = null;
    }, 620);
  };

  useEffect(() => {
    if (!window.location.hash.startsWith('#/')) window.history.replaceState({ page: 'overview' }, '', '#/overview');
    const handlePopState = () => {
      const nextPage = pageFromHash();
      setPendingPage(nextPage);
      setIsPageTransitioning(true);
      if (pageTransitionTimer.current !== null) window.clearTimeout(pageTransitionTimer.current);
      pageTransitionTimer.current = window.setTimeout(() => {
        setActivePage(nextPage);
        setPendingPage(null);
        setIsPageTransitioning(false);
        window.scrollTo({ top: 0, behavior: 'auto' });
        pageTransitionTimer.current = null;
      }, 620);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (pageTransitionTimer.current !== null) window.clearTimeout(pageTransitionTimer.current);
    };
  }, []);

  const pageMeta = activePage === 'market'
    ? { index: '02', label: 'MARKET DATA', title: 'Dados de mercado', description: 'Acompanhe as fontes, visualize os candles e configure o ativo em observação.' }
    : activePage === 'analysis'
      ? { index: '03', label: 'SIGNAL ENGINE', title: 'Análise inteligente', description: 'Leia os filtros técnicos e a confluência antes de decidir qualquer entrada.' }
      : activePage === 'journal'
        ? { index: '04', label: 'TRADE JOURNAL', title: 'Diário de sinais', description: 'Registre suas leituras e acompanhe os resultados das decisões manuais.' }
        : null;

  return (
    <div className="site-shell" id="top">
      <header className="masthead">
        <div className="masthead-inner">
          <Brand onHome={() => startPageTransition('overview')} />
          <button className="mobile-nav-toggle" onClick={() => setMobileNav(!mobileNav)} aria-label="Abrir navegação">
            {mobileNav ? <X size={19} /> : <Menu size={19} />}
          </button>
          <nav className={mobileNav ? 'main-nav nav-open' : 'main-nav'} aria-label="Navegação principal">
            <button className={activePage === 'overview' ? 'nav-link active' : 'nav-link'} onClick={() => startPageTransition('overview')}>Overview</button>
            <button className={activePage === 'market' ? 'nav-link active' : 'nav-link'} onClick={() => startPageTransition('market')}>Market data</button>
            <button className={activePage === 'analysis' ? 'nav-link active' : 'nav-link'} onClick={() => startPageTransition('analysis')}>AI analysis</button>
            <button className={activePage === 'journal' ? 'nav-link active' : 'nav-link'} onClick={() => startPageTransition('journal')}>Journal</button>
            <button className={activePage === 'community' ? 'nav-link active community-nav-link' : 'nav-link community-nav-link'} onClick={() => startPageTransition('community')}><Users size={14}/> Community</button>
          </nav>
          <div className="masthead-meta">
            <span className="environment"><i /> {screenActive ? 'TELA CONECTADA' : market === 'OTC' ? otcFeed.state === 'live' ? 'QUOTEX OTC AO VIVO' : otcFeed.state.toUpperCase() : liveFeed.state === 'live' ? 'FOREX AO VIVO' : liveFeed.state.toUpperCase()}</span>
            <span className="owner-badge">OWNER · 1JOAO.DEV</span><button className="logout-button" onClick={onLogout}><LogOut size={13} /> Sair</button><span className="edition-date">CANDLEX / 01</span>
          </div>
        </div>
      </header>

      <main className="workspace">
        <div className="page-content" key={activePage}>
          {pageMeta && <section className="page-titlebar">
            <div><span className="page-title-kicker">{pageMeta.index} / {pageMeta.label}</span><h1>{pageMeta.title}</h1><p>{pageMeta.description}</p></div>
            <div className="page-title-state"><span><i/> CANDLEX / PRIVATE TERMINAL</span><strong>{market} <b>·</b> {asset}</strong></div>
          </section>}
        
{activePage === 'overview' && <>
<section className="market-masthead" id="mercado">
          <div className="market-masthead-topline">
            <div className="market-masthead-brand"><b>CX / 01</b><span>/</span> MARKET INTELLIGENCE</div>
            <div className={`market-masthead-connection ${feedReady ? 'is-live' : 'is-waiting'}`}><i />{feedReady ? 'MARKET FEED CONNECTED' : market === 'OTC' ? 'OTC FEED AWAITING' : 'CONNECTING TO FOREX FEED'}</div>
            <div className="market-masthead-meta">{market} <span>·</span> {asset} <span>·</span> {timeframe.toUpperCase()}</div>
          </div>
          <div className="market-masthead-grid">
            <div className="market-masthead-copy">
              <div className="market-masthead-eyebrow"><span>01</span> / MARKET OBSERVATORY</div>
              <h1>O preço se move.<br /><em>Leia a intenção.</em></h1>
              <p>Contexto, momentum e confirmação para leituras de curto prazo. Você interpreta o cenário e decide quando entrar.</p>
              <div className="market-masthead-footnote"><i /> LEITURA DE MERCADO <span>/</span> EXECUÇÃO MANUAL</div>
            </div>
            <div className="market-masthead-chart">
              <div className="market-chart-heading"><span><i /> PRICE ACTION <b>/ {asset}</b></span><span>{feedReady && !screenActive ? 'LIVE STRUCTURE' : 'AWAITING DATA'}</span></div>
              <div className="market-chart-visual">
                {feedReady && !screenActive && chartCandles.length > 1 ? <svg viewBox="0 0 480 148" preserveAspectRatio="none" role="img" aria-label="Mini gráfico dos candles recebidos pelo feed">
                  {[28,58,88,118].map(y => <line key={y} x1="0" y1={y} x2="480" y2={y} className="market-chart-gridline" />)}
                  {chartCandles.slice(-24).map((c, i, arr) => {
                    const x = 12 + i * (456 / Math.max(1, arr.length - 1));
                    const yHigh = 8 + ((priceRange.max - c.high) / range) * 124;
                    const yLow = 8 + ((priceRange.max - c.low) / range) * 124;
                    const yOpen = 8 + ((priceRange.max - c.open) / range) * 124;
                    const yClose = 8 + ((priceRange.max - c.close) / range) * 124;
                    const up = c.close >= c.open;
                    return <g key={c.time}><line x1={x} y1={yHigh} x2={x} y2={yLow} className={up ? 'market-candle-wick up' : 'market-candle-wick down'} /><rect x={x - 3.2} y={Math.min(yOpen, yClose)} width="6.4" height={Math.max(2, Math.abs(yClose - yOpen))} rx="1" className={up ? 'market-candle-body up' : 'market-candle-body down'} /></g>;
                  })}
                </svg> : <div className="market-chart-empty"><span className="market-empty-wave">⌁ ⌁ ⌁ ⌁ ⌁ ⌁ ⌁</span><b>AGUARDANDO COTAÇÕES</b><small>O gráfico será exibido quando houver candles válidos no feed selecionado.</small></div>}
                <span className="market-chart-watermark">CANDLEX / REAL-TIME STRUCTURE</span>
              </div>
              <div className="market-chart-footer">
                <span>LOW <b>{feedReady && chartCandles.length ? formatPrice(priceRange.min) : '—'}</b></span>
                <span>HIGH <b>{feedReady && chartCandles.length ? formatPrice(priceRange.max) : '—'}</b></span>
                <span>LAST <b>{latestPrice !== null ? formatPrice(latestPrice) : '—'}</b></span>
              </div>
            </div>
            <div className="market-masthead-side">
              <div className="masthead-expiry"><span>PERIOD / TARGET</span><strong>{String(intervals[timeframe]).padStart(2, '0')}<small>SEC</small></strong><i>MANUAL ENTRY</i></div>
              <div className="masthead-signal"><span>ANALYSIS STATE</span><b className={signal.direction.toLowerCase()}>{signal.direction === 'AGUARDAR' ? 'WAIT' : signal.direction}</b><small>{signal.confidence > 0 ? `${Math.round(signal.confidence)}% CONFLUENCE` : 'NO CONFIRMED SETUP'}</small></div>
              <div className="masthead-market-mode"><span>MARKET MODE</span><b>{market === 'OTC' ? 'OTC / BROKER FEED' : 'FOREX / PUBLIC FEED'}</b></div>
            </div>
          </div>
          <div className="market-masthead-bottomline"><span>READ STRUCTURE, NOT NOISE</span><span>01 — {market} SCANNER</span><span>CANDLEX TERMINAL</span></div>
        </section>
<section className="overview-launch-grid" aria-label="Atalhos do CandleX">
  <button className="overview-launch-card launch-market" onClick={() => startPageTransition('market')}>
    <span className="launch-card-index">01 / MARKET DATA</span><span className="launch-card-icon"><BarChart3 size={20}/></span>
    <strong>Dados de mercado</strong><small>Gráficos, cotações e conexão com as fontes de dados.</small><span className="launch-card-action">ABRIR TERMINAL <ArrowRight size={14}/></span>
  </button>
  <button className="overview-launch-card launch-analysis" onClick={() => startPageTransition('analysis')}>
    <span className="launch-card-index">02 / SIGNAL ENGINE</span><span className="launch-card-icon"><Sparkles size={20}/></span>
    <strong>Análise inteligente</strong><small>Confirmação técnica, momentum e leitura dos filtros.</small><span className="launch-card-action">VER ANÁLISE <ArrowRight size={14}/></span>
  </button>
  <button className="overview-launch-card launch-journal" onClick={() => startPageTransition('journal')}>
    <span className="launch-card-index">03 / JOURNAL</span><span className="launch-card-icon"><Activity size={20}/></span>
    <strong>Diário de sinais</strong><small>Acompanhe suas leituras e registre os resultados manualmente.</small><span className="launch-card-action">ABRIR DIÁRIO <ArrowRight size={14}/></span>
  </button>
  <button className="overview-launch-card launch-community" onClick={() => startPageTransition('community')}>
    <span className="launch-card-index">04 / COMMUNITY</span><span className="launch-card-icon"><Users size={20}/></span>
    <strong>Comunidade</strong><small>Compartilhe ideias, tire dúvidas e aprenda com outros membros.</small><span className="launch-card-action">ENTRAR NA COMUNIDADE <ArrowRight size={14}/></span>
  </button>
</section>
</>}

{activePage === 'market' && <>
<section className="market-controls" aria-label="Configuração de mercado">
          <div className="control-market">
            <span className="control-label">MERCADO</span>
            <div className="market-toggle">
              <button className={market === 'Forex' ? 'chosen' : ''} onClick={() => changeMarket('Forex')}>Forex Live</button>
              <button className={market === 'OTC' ? 'chosen' : ''} onClick={() => changeMarket('OTC')}>Binary OTC</button>
            </div>
          </div>
          <div className="control-asset">
            <span className="control-label">ATIVO EM OBSERVAÇÃO</span>
            <div className="asset-select-wrap">
              <select value={asset} onChange={e => changeAsset(e.target.value)} aria-label="Selecionar ativo">
                {assets.map(item => <option key={item} value={item}>{item}</option>)}
              </select><ChevronDown size={15} />
            </div>
          </div>
          <div className="control-time">
            <span className="control-label">PERÍODO DO CANDLE</span>
            <div className="time-options">
              {Object.keys(intervals).map(item => <button key={item} className={timeframe === item ? 'chosen' : ''} onClick={() => setTimeframe(item)}>{item}</button>)}
            </div>
          </div>
          <div className={`feed-status feed-${market === 'OTC' ? otcFeed.state : liveFeed.state}`}><span className="feed-status-dot" /><span>{screenActive ? 'CAPTURA DE TELA' : market === 'OTC' ? otcFeed.state === 'live' ? 'QUOTEX OTC AO VIVO' : otcFeed.state.toUpperCase() : liveFeed.state === 'live' ? 'FOREX AO VIVO' : liveFeed.state.toUpperCase()}</span></div>
        </section>
<section className="screen-panel" id="screen-analyzer">
          <div className="screen-panel-head">
            <div className="import-copy">
              <div className="import-icon"><Activity size={18} /></div>
              <div><strong>Fonte de mercado · {market === 'Forex' ? 'Forex independente' : 'OTC não disponível'}</strong><p>{market === 'Forex' ? 'Feed público biquote via SignalR, sem chave. Os preços são independentes da Quotex e servem para análise Forex, não como réplica da corretora.' : 'OTC exige feed específico da Quotex. A fonte independente não é substituída por cotações Forex.'}</p></div>
            </div>
            <div className="screen-actions">
              {!screenActive
                ? <button className="import-button" onClick={() => setFeedRetry(value => value + 1)}><Activity size={15} /> Reconectar feed</button>
                : <button className="stop-capture-button" onClick={stopScreenCapture}><X size={15} /> Encerrar captura</button>}
            </div>
          </div>
          <div className="screen-status-line"><span className={((market === 'OTC' ? otcFeed.state : liveFeed.state) === 'live') ? 'screen-live-dot' : 'screen-idle-dot'} />{market === 'OTC' ? otcFeed.message : liveFeed.message}</div>
          {market === 'Forex' && liveFeed.lastQuoteAt && <div className="feed-details">{liveFeed.symbol} · BID {liveFeed.bid?.toFixed(priceDigits) ?? '—'} · ASK {liveFeed.ask?.toFixed(priceDigits) ?? '—'} · SPREAD {liveFeed.spread?.toFixed(priceDigits) ?? '—'} · {formatTime(liveFeed.lastQuoteAt)} · {liveFeed.source}</div>}{market === 'OTC' && otcFeed.lastQuoteAt && <div className="feed-details">QUOTEX OTC · {otcFeed.symbol} · {otcFeed.latestPrice?.toFixed(priceDigits)} · {formatTime(otcFeed.lastQuoteAt)} · OTCHARTS</div>}
          {screenActive && <div className="screen-preview-wrap">
            <div
              className="screen-preview"
              ref={previewRef}
              onPointerDown={beginCrop}
              onPointerMove={moveCrop}
              onPointerUp={finishCrop}
              onPointerCancel={() => { setDragStart(null); setDragEnd(null); }}
            >
              <video ref={videoRef} autoPlay muted playsInline onLoadedMetadata={e => setScreenAspect(`${e.currentTarget.videoWidth} / ${e.currentTarget.videoHeight}`)} />
              {crop && <div className="crop-overlay" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }} />}
              {dragStart && dragEnd && <div className="crop-overlay crop-draft" style={{ left: `${Math.min(dragStart.x, dragEnd.x) * 100}%`, top: `${Math.min(dragStart.y, dragEnd.y) * 100}%`, width: `${Math.abs(dragEnd.x - dragStart.x) * 100}%`, height: `${Math.abs(dragEnd.y - dragStart.y) * 100}%` }} />}
              {!crop && !dragStart && <div className="crop-instruction">Arraste para marcar somente a área dos candles</div>}
            </div>
            <div className="screen-preview-caption">PRÉVIA DA TELA COMPARTILHADA · ARRASTE PARA SELECIONAR O GRÁFICO {crop && <button className="reset-crop" onClick={() => { setCrop(null); setScreenScan(null); setScreenStatus('Selecione novamente a área do gráfico'); }}>REDEFINIR ÁREA</button>}</div>
            <canvas ref={canvasRef} className="screen-canvas-hidden" />
          </div>}
          {screenScan && <div className="screen-metrics">
            <div><span>CANDLES VISUAIS</span><strong>{screenScan.detected}</strong></div>
            <div><span>ALTAS DETECTADAS</span><strong className="positive">{screenScan.green}</strong></div>
            <div><span>BAIXAS DETECTADAS</span><strong className="negative">{screenScan.red}</strong></div>
            <div><span>QUALIDADE DA LEITURA</span><strong>{screenScan.quality === 'good' ? 'SUFICIENTE' : screenScan.quality === 'weak' ? 'FRACA' : 'SEM LEITURA'}</strong></div>
          </div>}
          {screenError && <div className="import-message error-message">{screenError}</div>}
          {screenScan && <div className={`import-message ${screenScan.quality === 'good' ? 'success-message' : 'error-message'}`}>{screenScan.message}</div>}
          <div className="screen-privacy-note"><ShieldCheck size={13} /> Forex usa feed independente, não a cotação oficial da Quotex. OTC permanece bloqueado até existir uma fonte específica verificável. Nenhuma ordem é enviada.</div>
          <details className="csv-fallback">
            <summary>Importação CSV (alternativa para testes)</summary>
            <div className="import-copy"><div className="import-icon"><FileSpreadsheet size={18} /></div><div><strong>Importar dados históricos</strong><p>Use somente para testes offline; não representa conexão com a corretora.</p></div></div>
            <input ref={fileRef} className="file-input-hidden" type="file" accept=".csv,text/csv" onChange={e => importFile(e.target.files?.[0])} />
            <div className="import-actions"><a className="template-link" href="/exemplo-ficticio-nao-real.csv" download>Baixar exemplo fictício</a><button className="import-button" onClick={() => fileRef.current?.click()}><Upload size={15} /> Importar CSV</button></div>
            {fileName && <span className="import-file"><CheckCircle2 size={13} /> {fileName}</span>}
            {importNotice && <div className="import-message success-message">{importNotice}</div>}
            {importError && <div className="import-message error-message">{importError}</div>}
          </details>
        </section>
<section className="market-chart-page"><article className="chart-board">
            <div className="chart-header">
              <div>
                <div className="kicker"><span>02</span> / LIVE MARKET CHART</div>
                <div className="asset-heading">{asset}<span className="asset-type">{market}</span></div>
                <div className="quote-line">
                  <strong>{screenActive ? 'LEITURA VISUAL' : latestPrice === null ? '—.———' : formatPrice(latestPrice)}</strong>
                  <span><CircleDot size={12} /> {screenActive ? `${screenScan?.detected ?? 0} candles detectados visualmente` : hasLiveOTC ? `${otcFeed.candles.length} candles OTC · stream ativo` : hasLiveForex ? `${liveFeed.ticks.length.toLocaleString('pt-BR')} ticks recebidos` : 'Aguardando fonte ao vivo'}</span>
                </div>
              </div>
              <div className="chart-tools">
                <span className="chart-tool-label">TIMEFRAME</span>
                <div className="time-options compact">
                  {['5s', '15s', '1m'].map(item => <button key={item} className={timeframe === item ? 'chosen' : ''} onClick={() => setTimeframe(item)}>{item}</button>)}
                </div>
              </div>
            </div>
            <div className="chart-stage">
              {chartCandles.length ? <>
                <div className="chart-grid-lines">
                  {[0,1,2,3,4,5].map(i => {
                    const value = priceRange.max - (range * i / 5);
                    return <div className="chart-grid-line" key={i}><span>{screenActive ? value.toFixed(0) : formatPrice(value)}</span></div>;
                  })}
                </div>
                <div className="candle-field live-candle-field">
                  {chartCandles.map((c: Candle, i) => {
                    const top = ((priceRange.max - c.high) / range) * 100;
                    const bottom = ((priceRange.max - c.low) / range) * 100;
                    const bodyTop = ((priceRange.max - Math.max(c.open, c.close)) / range) * 100;
                    const bodyBottom = ((priceRange.max - Math.min(c.open, c.close)) / range) * 100;
                    const up = c.close >= c.open;
                    return <div className="candle-unit" key={`${c.time}-${i}`}>
                      <span className={`candle-wick ${up ? 'up' : 'down'}`} style={{ top: `${top}%`, height: `${Math.max(1, bottom - top)}%` }} />
                      <span className={`candle-body ${up ? 'up' : 'down'}`} style={{ top: `${bodyTop}%`, height: `${Math.max(1.2, bodyBottom - bodyTop)}%` }} />
                    </div>;
                  })}
                </div>
                <div className="chart-axis">{screenActive ? <span>COORDENADAS VISUAIS NORMALIZADAS · NÃO SÃO PREÇOS</span> : <><span>{formatTime(chartCandles[0].time)}</span><span>{formatTime(chartCandles[Math.floor(chartCandles.length / 3)].time)}</span><span>{formatTime(chartCandles[Math.floor(chartCandles.length * 2 / 3)].time)}</span><span>{formatTime(chartCandles[chartCandles.length - 1].time)}</span></>}</div>
                <div className="chart-sim-tag"><span /> {screenActive ? 'ESTIMATIVA VISUAL · NÃO SÃO PREÇOS REAIS' : hasLiveOTC ? 'QUOTEX OTC · OTCHARTS LIVE' : hasLiveForex ? `FEED FOREX INDEPENDENTE · ${liveFeed.source.toUpperCase()}` : market === 'OTC' ? 'SEM FEED OTC · SINAIS BLOQUEADOS' : fileName ? 'DADOS IMPORTADOS · OFFLINE' : 'SEM COTAÇÃO AO VIVO'}</div>
              </> : <div className="chart-empty"><CandlestickChart size={34} /><strong>Nenhum candle disponível</strong><span>{market === 'OTC' ? 'OTC usa preços próprios da corretora. A integração read-only está preparada como próxima etapa, mas precisa de chave e plano com streaming. Não mostramos sinais sem esses dados.' : 'Conectando ao feed de Forex. Aguarde a chegada de ticks reais.'}</span></div>}
            </div>
            <div className="chart-legend-row">
              <span><i className="legend-bull" /> Candle de alta</span><span><i className="legend-bear" /> Candle de baixa</span>
              <span className="chart-disclaimer">Intervalo selecionado: {timeframe}</span>
            </div>
          </article></section>
</>}

{activePage === 'analysis' && <>
<section className="analysis-signal-page"><aside className="intelligence-board" id="intelligence">
            <div className="intel-topline"><span><Sparkles size={14} /> CANDLEX SIGNAL ENGINE</span><span className="intel-version">CX / CORE</span></div>
            <div className={`signal-emblem ${signalClass}`}>
              {signal.direction === 'CALL' ? <ArrowUpRight size={31} /> : signal.direction === 'PUT' ? <ArrowDownRight size={31} /> : <Bot size={29} />}
            </div>
            <div className="intel-copy">
              <div className="intel-state"><span /> {screenActive ? 'SINAIS BLOQUEADOS · CAPTURA VISUAL' : hasLiveOTC ? 'ANÁLISE QUOTEX OTC' : hasLiveForex && liveFeed.state === 'live' ? 'ANÁLISE DE FEED FOREX' : market === 'OTC' ? 'OTC · ' + otcFeed.state.toUpperCase() : liveFeed.state === 'stale' ? 'FEED ATRASADO · SINAIS BLOQUEADOS' : 'AGUARDANDO FEED AO VIVO'}</div>
              <h2 className={`signal-title ${signalClass}`}>{signal.direction}</h2>
              <p>{signal.reason}</p>
            </div>
            <div className="signal-confidence"><div><span>{timeframe === '5s' ? 'FILTROS CONFIRM' : 'CONFLUÊNCIA TÉCNICA'}</span><strong>{signal.confidence ? timeframe === '5s' ? `${signal.confidence}/6` : `${signal.confidence}%` : '—'}</strong></div><div className="confidence-track"><i style={{ width: `${timeframe === '5s' ? signal.confidence / 6 * 100 : signal.confidence}%` }} /></div><small>{screenActive ? 'Pixels não são preços negociáveis.' : !hasLiveForex ? 'Sem dados ao vivo, não há sinal.' : timeframe === '5s' ? '6 filtros precisam passar. Pontuação de confluência, não probabilidade de acerto.' : 'Critérios técnicos, não probabilidade de acerto.'}</small></div>
            <button className="register-signal" disabled={screenActive || signal.direction === 'AGUARDAR'} onClick={registerSignal}><Target size={15} /> Registrar sinal no diário</button>
            <div className="intel-foot"><ShieldCheck size={14} /> Você decide e executa qualquer entrada manualmente.</div>
          </aside></section>
<section className="readout-strip" id="scanner">
          <div className="readout-heading"><span className="kicker"><span>03</span> / MARKET READOUT</span><span className="readout-state">{candles.length} CANDLES · {screenActive ? 'CAPTURA VISUAL' : hasLiveForex ? `${liveFeed.ticks.length} TICKS AO VIVO` : market === 'OTC' ? 'SEM FEED OTC' : 'SEM FEED AO VIVO'}</span></div>
          <div className="readout-items">
            <Readout label="TENDÊNCIA / EMA 9 × 21" value={screenActive ? 'Aguardando dados OHLC' : timeframe === '5s' ? (market === 'OTC' ? confirmOTC5s.trend : confirm5s.trend) === 'UP' ? 'Alta' : (market === 'OTC' ? confirmOTC5s.trend : confirm5s.trend) === 'DOWN' ? 'Baixa' : (market === 'OTC' ? confirmOTC5s.trend : confirm5s.trend) === 'MIXED' ? 'Mista' : '—' : signal.emaFast === null || signal.emaSlow === null ? 'Dados insuficientes' : signal.emaFast > signal.emaSlow ? 'Alta' : signal.emaFast < signal.emaSlow ? 'Baixa' : 'Neutra'} icon={<TrendingUp size={16} />} />
            <Readout label="RSI (14)" value={screenActive ? '—' : signal.rsi === null ? '—' : signal.rsi.toFixed(1)} icon={<Waves size={16} />} />
            {timeframe === '5s' && <Readout label="FILTROS APROVADOS" value={`${market === 'OTC' ? confirmOTC5s.gatesPassed : confirm5s.gatesPassed}/6`} icon={<ShieldCheck size={16} />} />}
            <Readout label="MOMENTUM (3 CANDLES)" value={screenActive ? '—' : signal.momentum === null ? '—' : signal.momentum > 0 ? 'Positivo' : signal.momentum < 0 ? 'Negativo' : 'Neutro'} icon={<Zap size={16} />} />
            <Readout label="ÚLTIMO PREÇO" value={screenActive ? 'Visual / sem cotação' : latestPrice === null ? '—' : formatPrice(latestPrice)} icon={<Activity size={16} />} />
          </div>
        </section>
<section className="analysis-method-page"><article className="method-board">
            <div className="kicker"><span>05</span> / OUR APPROACH</div>
            <h3>Think clearly.<br /><em>Trade consciously.</em></h3>
            <p>Modo Confirm 5s exige 60 candles fechados, sequência temporal regular, cotação recente, EMA 9/21 alinhadas, RSI em faixa moderada, força do candle e volatilidade normal. Forex e OTC são fontes separadas; o OTC vem da API independente OTCharts e não envia ordens.</p>
            <p className="method-note">A pontuação de confluência é um critério interno, não uma taxa de acerto medida.</p>
          </article></section>
</>}

{activePage === 'journal' && <>
<section className="journal-page"><article className="journal-board">
            <div className="section-heading">
              <div><div className="kicker"><span>04</span> / SIGNAL JOURNAL</div><h3>Opportunity history</h3></div>
              <span className="empty-counter">{journal.length} REGISTROS</span>
            </div>
            {journal.length ? <div className="journal-list">
              {journal.map(item => <div className="journal-row" key={item.id}>
                <div className="journal-symbol">{item.direction === 'CALL' ? <ArrowUpRight size={17}/> : <ArrowDownRight size={17}/>}</div>
                <div className="journal-info"><strong>{item.direction} · {item.asset}</strong><span>{item.market} · {formatTime(item.at)}</span></div>
                {item.result === 'PENDING' ? <div className="journal-actions"><button onClick={() => setResult(item.id,'WIN')}>WIN</button><button onClick={() => setResult(item.id,'LOSS')}>LOSS</button><button onClick={() => setResult(item.id,'SKIP')}>IGNORAR</button></div> : <span className={`journal-result ${item.result.toLowerCase()}`}>{item.result}</span>}
              </div>)}
            </div> : <div className="journal-empty"><div className="journal-mark"><BarChart3 size={20} /></div><div><strong>Nenhum sinal registrado.</strong><p>Quando o motor identificar CALL ou PUT, você poderá salvar a leitura e registrar manualmente o resultado.</p></div></div>}
          </article></section>
</>}

{activePage === 'community' && <Community username="1joao.dev" />}


        </div>
        <footer className="site-footer">
          <Brand onHome={() => startPageTransition('overview')} />
          <span>FERRAMENTA DE ESTUDO E ANÁLISE · NÃO É RECOMENDAÇÃO FINANCEIRA</span>
          <span>© 2026 CANDLEX</span>
        </footer>
      </main>
      <CandlynxCompanion />
      {isPageTransitioning && <div className="candlynx-page-transition" role="status" aria-live="polite">
        <div className="candlynx-transition-content">
          <div className="candlynx-transition-orbit"><span/><span/></div>
          <CandlynxArt className="candlynx-transition-mascot" />
          <span className="candlynx-transition-kicker">CANDLEX NAVIGATION PROTOCOL</span>
          <strong>O Candlynx está preparando o próximo espaço.</strong>
          <small>ABRINDO {pendingPage?.replace('-', ' ').toUpperCase() ?? 'CANDLEX'}</small>
          <i className="candlynx-transition-progress"><b/></i>
        </div>
      </div>}
    </div>
  );
}

function Readout({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="readout-item"><div className="readout-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>;
}

function LoginScreen({ onLogin }: { onLogin: (username: string, password: string) => Promise<void> }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/auth", { credentials: "include" })
      .then(response => response.json())
      .then(data => setConfigured(Boolean(data.configured)))
      .catch(() => setConfigured(false));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !password || loading) return;
    setLoading(true);
    setError("");
    try { await onLogin(username, password); }
    catch (err) { setError(err instanceof Error ? err.message : "Não foi possível entrar."); }
    finally { setLoading(false); }
  };

  return <main className="login-shell">
    <div className="login-ambient ambient-one" /><div className="login-ambient ambient-two" />
    <div className="login-grid" />
    <section className="login-card">
      <div className="login-brand-row">
        <Brand onHome={() => startPageTransition('overview')} />
        <span className="login-version">PRIVATE TERMINAL / 01</span>
      </div>
      <div className="login-art" aria-hidden="true">
        <div className="login-orbit orbit-a" /><div className="login-orbit orbit-b" />
        <div className="login-logo-core login-mascot-core"><CandlynxArt className="login-candlynx-art" /></div>
        <span className="login-particle particle-a" /><span className="login-particle particle-b" />
        <div className="login-mini-chart">
          {Array.from({length:18},(_,i)=><i key={i} style={{height:`${18+((i*17)%55)}%`,animationDelay:`${i*45}ms`}} />)}
        </div>
      </div>
      <div className="login-copy">
        <span className="login-eyebrow"><i /> MARKET INTELLIGENCE PLATFORM</span>
        <h1>Entre no seu<br /><em>próximo nível.</em></h1>
        <p>Seu espaço privado de análise para Forex e Quotex OTC. Dados, contexto e confirmação — em um só lugar.</p>
      </div>
      <form className="login-form" onSubmit={submit}>
        <div className="login-field">
          <label htmlFor="candlex-username">USUÁRIO</label>
          <div className="login-input-wrap">
            <UserRound size={17} />
            <input id="candlex-username" type="text" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Digite seu usuário" autoComplete="username" autoCapitalize="none" spellCheck={false} />
          </div>
        </div>
        <div className="login-field">
          <label htmlFor="candlex-password">SENHA DE ACESSO</label>
          <div className="login-input-wrap">
            <LockKeyhole size={17} />
            <input id="candlex-password" type={visible ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Digite sua senha" autoComplete="current-password" />
            <button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible ? "Ocultar senha" : "Mostrar senha"}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
          </div>
        </div>
        {error && <div className="login-error">{error}</div>}
        {configured === false && <div className="login-setup-note">Acesso do proprietário ainda não configurado. Confira as variáveis privadas de usuário e senha na Vercel e publique novamente.</div>}
        <button className="login-submit" type="submit" disabled={loading || configured === false}>
          {loading ? "Verificando..." : "Acessar CandleX"} <ArrowRight size={17}/>
        </button>
      </form>
      <div className="login-footer"><ShieldCheck size={14}/> ACESSO PRIVADO · SESSÃO SEGURA DE 7 DIAS <span>© 2026 CANDLEX</span></div>
    </section>
    <div className="login-side-note">READ THE MARKET.<br/><b>DON'T GUESS.</b></div>
  </main>;
}

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { credentials: "include" })
      .then(response => response.json())
      .then(data => {
        setAuthenticated(Boolean(data.configured && data.authenticated));
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);

  const login = async (username: string, password: string) => {
    const response = await fetch("/api/auth", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Falha no acesso.");
    setAuthenticated(true);
  };

  const logout = async () => {
    await fetch("/api/auth", { method: "DELETE", credentials: "include" });
    setAuthenticated(false);
  };

  if (!ready) return <div className="auth-loading"><div className="login-logo-core"><CandlestickChart size={28}/></div><span>INICIALIZANDO CANDLEX</span></div>;
  return authenticated ? <Dashboard onLogout={logout}/> : <LoginScreen onLogin={login}/>;
}

export default App;
