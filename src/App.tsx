import { useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bot, CandlestickChart,
  ChevronDown, CircleDot, Clock3, Compass, Menu, Radio, ScanSearch,
  ShieldCheck, Sparkles, Target, TrendingUp, Waves, X, Zap,
} from 'lucide-react';

type Candle = [number, number, number, number, 'up' | 'down'];

const candles: Candle[] = [
  [8, 18, 72, 18, 'up'], [14, 25, 64, 22, 'down'], [11, 30, 69, 17, 'up'],
  [18, 38, 57, 21, 'up'], [20, 34, 62, 18, 'down'], [16, 42, 60, 24, 'down'],
  [25, 39, 56, 19, 'up'], [21, 48, 54, 18, 'up'], [28, 45, 51, 22, 'down'],
  [26, 54, 48, 18, 'up'], [32, 49, 45, 23, 'down'], [29, 58, 44, 17, 'up'],
  [36, 55, 42, 19, 'up'], [34, 63, 39, 20, 'down'], [40, 59, 37, 18, 'up'],
  [38, 68, 35, 17, 'down'], [45, 63, 32, 20, 'up'], [42, 72, 30, 16, 'up'],
  [49, 68, 27, 18, 'down'], [46, 78, 24, 15, 'up'], [54, 73, 22, 17, 'down'],
  [51, 82, 20, 14, 'up'], [58, 78, 17, 15, 'up'], [56, 87, 14, 12, 'down'],
  [63, 83, 12, 13, 'up'], [60, 91, 10, 10, 'up'], [68, 88, 8, 10, 'down'],
  [66, 94, 7, 8, 'up'], [72, 91, 6, 8, 'up'], [70, 96, 5, 7, 'down'],
];

const forexAssets = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CHF'];
const otcAssets = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'USD/BRL OTC'];

function Brand() {
  return (
    <a className="brand" href="#top" aria-label="CandleX início">
      <span className="brand-symbol"><CandlestickChart size={20} strokeWidth={2.2} /></span>
      <span className="brand-word">CANDLE<span>X</span></span>
      <span className="brand-edition">MARKET LAB</span>
    </a>
  );
}

function App() {
  const [market, setMarket] = useState<'Forex' | 'OTC'>('OTC');
  const [asset, setAsset] = useState('EUR/USD OTC');
  const [timeframe, setTimeframe] = useState('5s');
  const [mobileNav, setMobileNav] = useState(false);
  const assets = market === 'OTC' ? otcAssets : forexAssets;

  const changeMarket = (next: 'Forex' | 'OTC') => {
    setMarket(next);
    setAsset(next === 'OTC' ? otcAssets[0] : forexAssets[0]);
  };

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
            <span className="environment"><i /> AMBIENTE SIMULADO</span>
            <span className="edition-date">01 DEZ 2026</span>
          </div>
        </div>
      </header>

      <main className="workspace">
        <section className="intro" id="mercado">
          <div className="intro-copy">
            <div className="kicker"><span>01</span> / OBSERVATÓRIO DE MERCADO</div>
            <h1>Leia o ritmo.<br /><em>Não adivinhe.</em></h1>
            <p>Uma estação de análise para observar preço, contexto e comportamento dos candles antes de qualquer decisão.</p>
          </div>
          <div className="intro-aside">
            <div className="aside-orbit">
              <div className="orbit-ring ring-one" />
              <div className="orbit-ring ring-two" />
              <div className="orbit-core"><CandlestickChart size={29} /></div>
              <span className="orbit-point point-a" />
              <span className="orbit-point point-b" />
            </div>
            <div className="aside-caption"><span>PRECISÃO SOBRE PRESSA</span><strong>5s <small>EXPIRAÇÃO-ALVO</small></strong></div>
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
              <select value={asset} onChange={e => setAsset(e.target.value)} aria-label="Selecionar ativo">
                {assets.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
          <div className="control-time">
            <span className="control-label">PERÍODO DO CANDLE</span>
            <div className="time-options">
              {['5s', '15s', '1m', '5m'].map(item => (
                <button key={item} className={timeframe === item ? 'chosen' : ''} onClick={() => setTimeframe(item)}>{item}</button>
              ))}
            </div>
          </div>
          <div className="feed-status"><span className="feed-status-dot" /><span>FEED NÃO CONECTADO</span></div>
        </section>

        <section className="primary-grid">
          <article className="chart-board">
            <div className="chart-header">
              <div>
                <div className="kicker"><span>02</span> / PRICE ACTION</div>
                <div className="asset-heading">{asset}<span className="asset-type">{market}</span></div>
                <div className="quote-line"><strong>—.———</strong><span><CircleDot size={12} /> Cotação indisponível</span></div>
              </div>
              <div className="chart-tools">
                <span className="chart-tool-label">TIMEFRAME</span>
                <div className="time-options compact">
                  {['5s', '15s', '1m'].map(item => (
                    <button key={item} className={timeframe === item ? 'chosen' : ''} onClick={() => setTimeframe(item)}>{item}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="chart-stage">
              <div className="chart-watermark">CANDLE<span>X</span></div>
              <div className="chart-grid-lines">
                {[0, 1, 2, 3, 4, 5].map(i => <div className="chart-grid-line" key={i}><span>{(1.0878 - i * 0.0002).toFixed(5)}</span></div>)}
              </div>
              <div className="candle-field">
                {candles.map(([wickTop, bodyTop, wickHeight, bodyHeight, direction], i) => (
                  <div className="candle-unit" key={i}>
                    <span className={`candle-wick ${direction}`} style={{ top: `${wickTop}%`, height: `${wickHeight}%` }} />
                    <span className={`candle-body ${direction}`} style={{ top: `${bodyTop}%`, height: `${bodyHeight}%` }} />
                  </div>
                ))}
              </div>
              <div className="chart-axis">
                <span>10:24:30</span><span>10:24:40</span><span>10:24:50</span><span>10:25:00</span>
              </div>
              <div className="chart-sim-tag"><span /> VISUALIZAÇÃO ILUSTRATIVA</div>
            </div>
            <div className="chart-legend-row">
              <span><i className="legend-bull" /> Candle de alta</span>
              <span><i className="legend-bear" /> Candle de baixa</span>
              <span className="chart-disclaimer">Gráfico cenográfico · sem cotação em tempo real</span>
            </div>
          </article>

          <aside className="intelligence-board" id="intelligence">
            <div className="intel-topline"><span><Sparkles size={14} /> CANDLEX INTELLIGENCE</span><span className="intel-version">CX / 01</span></div>
            <div className="intel-graphic">
              <div className="intel-orbit orbit-outer" />
              <div className="intel-orbit orbit-inner" />
              <div className="intel-core"><Bot size={28} /></div>
              <span className="intel-spark spark-one" /><span className="intel-spark spark-two" /><span className="intel-spark spark-three" />
            </div>
            <div className="intel-copy">
              <div className="intel-state"><span /> CAMADA DE IA EM PREPARAÇÃO</div>
              <h2>Contexto antes<br />do sinal.</h2>
              <p>O agente vai interpretar os dados do motor CandleX, explicar confluências e apontar quando o cenário não oferecer qualidade suficiente.</p>
            </div>
            <div className="intel-checks">
              <div><span>Leitura de tendência</span><b>Aguardando feed</b></div>
              <div><span>Confluência técnica</span><b>Aguardando feed</b></div>
              <div><span>Explicação do cenário</span><b>IA / n8n planejado</b></div>
            </div>
            <div className="intel-foot"><ShieldCheck size={14} /> Sem promessas de acerto. Sem sinais inventados.</div>
          </aside>
        </section>

        <section className="readout-strip" id="scanner">
          <div className="readout-heading"><span className="kicker"><span>03</span> / MARKET READOUT</span><span className="readout-state">AGUARDANDO DADOS REAIS</span></div>
          <div className="readout-items">
            <Readout label="TENDÊNCIA" value="Sem leitura" icon={<TrendingUp size={16} />} />
            <Readout label="VOLATILIDADE" value="Não calculada" icon={<Waves size={16} />} />
            <Readout label="MOMENTUM" value="Sem leitura" icon={<Zap size={16} />} />
            <Readout label="SINAL VALIDADO" value="—" icon={<Target size={16} />} />
          </div>
        </section>

        <section className="lower-grid" id="journal">
          <article className="journal-board">
            <div className="section-heading">
              <div><div className="kicker"><span>04</span> / TRADE JOURNAL</div><h3>Registro de leitura</h3></div>
              <span className="empty-counter">0 EVENTOS</span>
            </div>
            <div className="journal-empty">
              <div className="journal-mark"><BarChart3 size={20} /></div>
              <div><strong>Seu histórico começa com dados confiáveis.</strong><p>As leituras e resultados aparecerão aqui depois da conexão com uma fonte de mercado e da validação das estratégias.</p></div>
            </div>
          </article>
          <article className="method-board">
            <div className="kicker"><span>05</span> / MÉTODO</div>
            <h3>Primeiro observar.<br /><em>Depois validar.</em></h3>
            <p>O CandleX separa análise, confirmação e execução. O sistema não deve transformar ruído de mercado em oportunidade.</p>
            <a href="#mercado" className="method-link">VOLTAR AO TERMINAL <ArrowUpRight size={14} /></a>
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
