import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bot, CandlestickChart,
  ChevronDown, CircleDot, Clock3, Menu, ShieldCheck, Sparkles, Target,
  TrendingUp, Waves, X, Zap, Upload, FileSpreadsheet, CheckCircle2,
} from 'lucide-react';
import { analyzeCandles, buildCandles, parseMarketCsv, type Candle, type Tick } from './lib/engine';

const forexAssets = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CHF'];
const otcAssets = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'USD/BRL OTC'];
const intervals: Record<string, number> = { '5s': 5, '15s': 15, '1m': 60, '5m': 300 };

type JournalItem = { id: string; asset: string; market: string; direction: string; at: number; result: 'WIN' | 'LOSS' | 'SKIP' | 'PENDING' };

function Brand() {
  return <a className="brand" href="#top" aria-label="CandleX início">
    <span className="brand-symbol"><CandlestickChart size={20} strokeWidth={2.2} /></span>
    <span className="brand-word">CANDLE<span>X</span></span>
    <span className="brand-edition">MARKET LAB</span>
  </a>;
}

function App() {
  const [market, setMarket] = useState<'Forex' | 'OTC'>('OTC');
  const [asset, setAsset] = useState('EUR/USD OTC');
  const [timeframe, setTimeframe] = useState('5s');
  const [mobileNav, setMobileNav] = useState(false);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [fileName, setFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [journal, setJournal] = useState<JournalItem[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const assets = market === 'OTC' ? otcAssets : forexAssets;
  const candles = useMemo(() => buildCandles(ticks, intervals[timeframe]), [ticks, timeframe]);
  const signal = useMemo(() => analyzeCandles(candles), [candles]);
  const latestPrice = ticks.length ? ticks[ticks.length - 1].price : null;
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

  return (
    <div className="site-shell" id="top">
      <header className="masthead">
        <div className="masthead-inner">
          <Brand />
          <button className="mobile-nav-toggle" onClick={() => setMobileNav(!mobileNav)} aria-label="Abrir navegação">
            {mobileNav ? <X size={19} /> : <Menu size={19} />}
          </button>
          <nav className={mobileNav ? 'main-nav nav-open' : 'main-nav'}>
            <a className="nav-link active" href="#mercado" onClick={() => setMobileNav(false)}>Terminal</a>
            <a className="nav-link" href="#scanner" onClick={() => setMobileNav(false)}>Scanner</a>
            <a className="nav-link" href="#intelligence" onClick={() => setMobileNav(false)}>Intelligence</a>
            <a className="nav-link" href="#journal" onClick={() => setMobileNav(false)}>Diário</a>
          </nav>
          <div className="masthead-meta">
            <span className="environment"><i /> {ticks.length ? 'DADOS IMPORTADOS' : 'SEM FONTE DE DADOS'}</span>
            <span className="edition-date">CANDLEX / 01</span>
          </div>
        </div>
      </header>

      <main className="workspace">
        <section className="intro" id="mercado">
          <div className="intro-copy">
            <div className="kicker"><span>01</span> / OBSERVATÓRIO DE MERCADO</div>
            <h1>Leia o ritmo.<br /><em>Não adivinhe.</em></h1>
            <p>Análise técnica baseada nos dados que você importar. Sem cotações inventadas e sem execução automática.</p>
          </div>
          <div className="intro-aside">
            <div className="aside-orbit">
              <div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" />
              <div className="orbit-core"><CandlestickChart size={29} /></div>
              <span className="orbit-point point-a" /><span className="orbit-point point-b" />
            </div>
            <div className="aside-caption"><span>EXPIRAÇÃO-ALVO</span><strong>5s <small>ENTRADA MANUAL</small></strong></div>
          </div>
        </section>

        <section className="market-controls" aria-label="Configuração de mercado">
          <div className="control-market">
            <span className="control-label">MERCADO</span>
            <div className="market-toggle">
              <button className={market === 'Forex' ? 'chosen' : ''} onClick={() => changeMarket('Forex')}>Forex</button>
              <button className={market === 'OTC' ? 'chosen' : ''} onClick={() => changeMarket('OTC')}>OTC</button>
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
          <div className="feed-status"><span className="feed-status-dot" /><span>{ticks.length ? 'ARQUIVO LOCAL' : 'FEED NÃO CONECTADO'}</span></div>
        </section>

        <section className="data-import-panel">
          <div className="import-copy">
            <div className="import-icon"><FileSpreadsheet size={18} /></div>
            <div><strong>Alimente o motor de análise</strong><p>Importe um CSV de observações de preço (timestamp, price), com timestamps frequentes para formar candles de 5 segundos.</p></div>
          </div>
          <input ref={fileRef} className="file-input-hidden" type="file" accept=".csv,text/csv" onChange={e => importFile(e.target.files?.[0])} />
          <div className="import-actions"><a className="template-link" href="/exemplo-ficticio-nao-real.csv" download>Baixar exemplo fictício</a><button className="import-button" onClick={() => fileRef.current?.click()}><Upload size={15} /> Importar CSV</button></div>
          {fileName && <span className="import-file"><CheckCircle2 size={13} /> {fileName}</span>}
          {importNotice && <div className="import-message success-message">{importNotice}</div>}
          {importError && <div className="import-message error-message">{importError}</div>}
        </section>

        <section className="primary-grid">
          <article className="chart-board">
            <div className="chart-header">
              <div>
                <div className="kicker"><span>02</span> / PRICE ACTION</div>
                <div className="asset-heading">{asset}<span className="asset-type">{market}</span></div>
                <div className="quote-line">
                  <strong>{latestPrice === null ? '—.———' : formatPrice(latestPrice)}</strong>
                  <span><CircleDot size={12} /> {ticks.length ? `${ticks.length.toLocaleString('pt-BR')} pontos carregados` : 'Aguardando dados'}</span>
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
                    return <div className="chart-grid-line" key={i}><span>{formatPrice(value)}</span></div>;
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
                <div className="chart-axis"><span>{formatTime(chartCandles[0].time)}</span><span>{formatTime(chartCandles[Math.floor(chartCandles.length / 3)].time)}</span><span>{formatTime(chartCandles[Math.floor(chartCandles.length * 2 / 3)].time)}</span><span>{formatTime(chartCandles[chartCandles.length - 1].time)}</span></div>
                <div className="chart-sim-tag"><span /> {fileName.includes('exemplo-ficticio') ? 'DADOS FICTÍCIOS PARA TESTE' : 'DADOS IMPORTADOS · NÃO É FEED AO VIVO'}</div>
              </> : <div className="chart-empty"><CandlestickChart size={34} /><strong>Nenhum candle disponível</strong><span>Importe um CSV para construir o gráfico real a partir dos seus dados.</span></div>}
            </div>
            <div className="chart-legend-row">
              <span><i className="legend-bull" /> Candle de alta</span><span><i className="legend-bear" /> Candle de baixa</span>
              <span className="chart-disclaimer">Intervalo selecionado: {timeframe}</span>
            </div>
          </article>

          <aside className="intelligence-board" id="intelligence">
            <div className="intel-topline"><span><Sparkles size={14} /> CANDLEX SIGNAL ENGINE</span><span className="intel-version">CX / CORE</span></div>
            <div className={`signal-emblem ${signalClass}`}>
              {signal.direction === 'CALL' ? <ArrowUpRight size={31} /> : signal.direction === 'PUT' ? <ArrowDownRight size={31} /> : <Bot size={29} />}
            </div>
            <div className="intel-copy">
              <div className="intel-state"><span /> {ticks.length ? 'ANÁLISE CALCULADA' : 'AGUARDANDO DADOS'}</div>
              <h2 className={`signal-title ${signalClass}`}>{signal.direction}</h2>
              <p>{signal.reason}</p>
            </div>
            <div className="signal-confidence"><div><span>CONFLUÊNCIA TÉCNICA</span><strong>{signal.confidence ? `${signal.confidence}%` : '—'}</strong></div><div className="confidence-track"><i style={{ width: `${signal.confidence}%` }} /></div><small>Índice heurístico de critérios alinhados; não é probabilidade de acerto.</small></div>
            <button className="register-signal" disabled={signal.direction === 'AGUARDAR'} onClick={registerSignal}><Target size={15} /> Registrar sinal no diário</button>
            <div className="intel-foot"><ShieldCheck size={14} /> Você decide e executa qualquer entrada manualmente.</div>
          </aside>
        </section>

        <section className="readout-strip" id="scanner">
          <div className="readout-heading"><span className="kicker"><span>03</span> / MARKET READOUT</span><span className="readout-state">{candles.length} CANDLES · {ticks.length} TICKS</span></div>
          <div className="readout-items">
            <Readout label="TENDÊNCIA / EMA 9 × 21" value={signal.emaFast === null || signal.emaSlow === null ? 'Dados insuficientes' : signal.emaFast > signal.emaSlow ? 'Alta' : signal.emaFast < signal.emaSlow ? 'Baixa' : 'Neutra'} icon={<TrendingUp size={16} />} />
            <Readout label="RSI (14)" value={signal.rsi === null ? '—' : signal.rsi.toFixed(1)} icon={<Waves size={16} />} />
            <Readout label="MOMENTUM (3 CANDLES)" value={signal.momentum === null ? '—' : signal.momentum > 0 ? 'Positivo' : signal.momentum < 0 ? 'Negativo' : 'Neutro'} icon={<Zap size={16} />} />
            <Readout label="ÚLTIMO PREÇO" value={latestPrice === null ? '—' : formatPrice(latestPrice)} icon={<Activity size={16} />} />
          </div>
        </section>

        <section className="lower-grid" id="journal">
          <article className="journal-board">
            <div className="section-heading">
              <div><div className="kicker"><span>04</span> / TRADE JOURNAL</div><h3>Registro de sinais</h3></div>
              <span className="empty-counter">{journal.length} REGISTROS</span>
            </div>
            {journal.length ? <div className="journal-list">
              {journal.map(item => <div className="journal-row" key={item.id}>
                <div className="journal-symbol">{item.direction === 'CALL' ? <ArrowUpRight size={17}/> : <ArrowDownRight size={17}/>}</div>
                <div className="journal-info"><strong>{item.direction} · {item.asset}</strong><span>{item.market} · {formatTime(item.at)}</span></div>
                {item.result === 'PENDING' ? <div className="journal-actions"><button onClick={() => setResult(item.id,'WIN')}>WIN</button><button onClick={() => setResult(item.id,'LOSS')}>LOSS</button><button onClick={() => setResult(item.id,'SKIP')}>IGNORAR</button></div> : <span className={`journal-result ${item.result.toLowerCase()}`}>{item.result}</span>}
              </div>)}
            </div> : <div className="journal-empty"><div className="journal-mark"><BarChart3 size={20} /></div><div><strong>Nenhum sinal registrado.</strong><p>Quando o motor identificar CALL ou PUT, você poderá salvar a leitura e registrar manualmente o resultado.</p></div></div>}
          </article>
          <article className="method-board">
            <div className="kicker"><span>05</span> / MÉTODO</div>
            <h3>Primeiro observar.<br /><em>Depois validar.</em></h3>
            <p>O motor usa EMA 9/21, RSI 14, momentum e confirmação do candle. A regra é conservadora: sem confluência, o resultado é AGUARDAR.</p>
            <p className="method-note">A pontuação de confluência é um critério interno, não uma taxa de acerto medida.</p>
          </article>
        </section>

        <footer className="site-footer">
          <Brand />
          <span>FERRAMENTA DE ESTUDO E ANÁLISE · NÃO É RECOMENDAÇÃO FINANCEIRA</span>
          <span>© 2026 CANDLEX</span>
        </footer>
      </main>
    </div>
  );
}

function Readout({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="readout-item"><div className="readout-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>;
}

export default App;
