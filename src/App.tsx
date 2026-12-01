import { useState } from 'react';
import {
  Activity, BarChart3, Bell, CandlestickChart, ChevronDown, CircleHelp,
  Clock3, Gauge, LayoutDashboard, LineChart, Menu, Settings, ShieldCheck,
  SlidersHorizontal, Sparkles, Target, TrendingDown, TrendingUp, Wallet,
  X,
} from 'lucide-react';

const regularAssets = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD'];
const otcAssets = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'USD/BRL OTC', 'USD/PKR OTC'];
const candles: Array<[number, number, number, number, 'up' | 'down']> = [
  [42, 28, 18, 54, 'up'], [55, 34, 24, 66, 'up'], [48, 20, 16, 60, 'down'],
  [37, 47, 24, 58, 'down'], [44, 26, 19, 56, 'up'], [31, 40, 20, 55, 'down'],
  [39, 23, 17, 49, 'up'], [28, 36, 18, 50, 'down'], [35, 18, 14, 45, 'up'],
  [23, 33, 18, 49, 'down'], [32, 15, 12, 43, 'up'], [20, 29, 16, 42, 'down'],
  [29, 13, 12, 39, 'up'], [18, 26, 15, 39, 'down'], [25, 11, 10, 34, 'up'],
  [15, 23, 14, 36, 'down'], [22, 9, 9, 31, 'up'], [12, 20, 12, 31, 'down'],
  [19, 7, 8, 28, 'up'], [10, 17, 11, 27, 'down'], [17, 6, 7, 25, 'up'],
  [8, 14, 9, 23, 'down'], [14, 4, 6, 21, 'up'], [6, 12, 8, 20, 'down'],
];

function Logo() {
  return <div className="brand-mark"><CandlestickChart size={27} strokeWidth={2.3}/><span>Candle<span className="green">X</span></span></div>;
}

function App() {
  const [marketType, setMarketType] = useState('OTC');
  const [asset, setAsset] = useState('EUR/USD OTC');
  const [period, setPeriod] = useState('5s');
  const availableAssets = marketType === 'OTC' ? otcAssets : regularAssets;
  const [active, setActive] = useState('Dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);

  const nav = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Análise ao vivo', icon: Activity },
    { label: 'Sinais', icon: Target },
    { label: 'Estratégias', icon: SlidersHorizontal },
    { label: 'Backtest', icon: BarChart3 },
    { label: 'Desempenho', icon: Gauge },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <Logo />
          <button className="icon-button mobile-close" onClick={() => setMobileMenu(false)} aria-label="Fechar menu"><X size={19}/></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {nav.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setMobileMenu(false); }}>
              <Icon size={18}/><span>{label}</span>
              {label === 'Análise ao vivo' && <span className="live-dot"/>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-divider"/>
          <button className="nav-item" onClick={() => setActive('Configurações')}><Settings size={18}/><span>Configurações</span></button>
          <button className="nav-item" onClick={() => setActive('Ajuda')}><CircleHelp size={18}/><span>Central de ajuda</span></button>
          <div className="profile-card">
            <div className="avatar">CX</div>
            <div><strong>Meu workspace</strong><small>Plano inicial</small></div>
            <ChevronDown size={15} className="muted"/>
          </div>
        </div>
      </aside>

      {mobileMenu && <button className="scrim" onClick={() => setMobileMenu(false)} aria-label="Fechar menu"/>}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileMenu(true)} aria-label="Abrir menu"><Menu size={20}/></button>
            <div><div className="eyebrow">MARKET INTELLIGENCE</div><h1>{active}</h1></div>
          </div>
          <div className="topbar-actions">
            <div className="connection"><span className="status-dot"/> Ambiente de demonstração</div>
            <button className="icon-button notification" aria-label="Notificações"><Bell size={18}/><i/></button>
            <div className="avatar small-avatar">CX</div>
          </div>
        </header>

        <section className="welcome-row">
          <div><h2>Visão geral do mercado</h2><p>Acompanhe os dados e valide suas estratégias com disciplina.</p></div>
          <div className="demo-tag"><ShieldCheck size={15}/> MODO SIMULADO</div>
        </section>

        <section className="control-row">
          <div className="control-group">
            <label>MERCADO</label>
            <div className="select-wrap"><select value={marketType} onChange={e => { const next = e.target.value; setMarketType(next); setAsset(next === 'OTC' ? otcAssets[0] : regularAssets[0]); }}><option value="Forex">Forex</option><option value="OTC">OTC</option></select><ChevronDown size={15}/></div>
          </div>
          <div className="control-group">
            <label>ATIVO</label>
            <div className="select-wrap"><select value={asset} onChange={e => setAsset(e.target.value)}>{availableAssets.map(a => <option key={a}>{a}</option>)}</select><ChevronDown size={15}/></div>
          </div>
          <div className="control-group">
            <label>INTERVALO</label>
            <div className="period-switch">{['5s', '15s', '1m'].map(p => <button key={p} className={period === p ? 'selected' : ''} onClick={() => setPeriod(p)}>{p}</button>)}</div>
          </div>
          <div className="market-status"><span className="status-dot"/> Dados demonstrativos</div>
        </section>

        <section className="metric-grid">
          <Metric label="ATIVO SELECIONADO" value={asset} detail={`Opções binárias · ${marketType}`} icon={<CandlestickChart/>}/>
          <Metric label="TIMEFRAME" value={period} detail="Intervalo de análise" icon={<Clock3/>}/>
          <Metric label="SINAIS VALIDADOS" value="—" detail="Aguardando dados reais" icon={<Target/>}/>
          <Metric label="TAXA DE ACERTO" value="—" detail="Sem histórico validado" icon={<Gauge/>}/>
        </section>

        <section className="analysis-grid">
          <div className="panel chart-panel">
            <div className="panel-heading">
              <div><h3><LineChart size={17}/> Gráfico de candles</h3><p>{asset} <span className="muted">·</span> {marketType} <span className="muted">·</span> {period}</p></div>
              <div className="chart-legend"><span className="legend-up"/> Alta <span className="legend-down"/> Baixa</div>
            </div>
            <div className="chart-area">
              <div className="chart-grid">
                {[0,1,2,3,4].map(i => <div key={i} className="grid-line"><span>{(1.0870 - i * 0.0002).toFixed(5)}</span></div>)}
              </div>
              <div className="candles">
                {candles.map(([top, body, wick, height, direction], i) => (
                  <div className="candle-slot" key={i}>
                    <span className={`wick ${direction}`} style={{top: `${top}%`, height: `${height}%`}}/>
                    <span className={`body ${direction}`} style={{top: `${body}%`, height: `${Math.max(5, height - wick)}%`}}/>
                  </div>
                ))}
              </div>
              <div className="time-axis"><span>10:24:30</span><span>10:24:40</span><span>10:24:50</span><span>10:25:00</span></div>
            </div>
            <div className="chart-foot"><span><i className="legend-up"/> Visual ilustrativo — não representa cotação ao vivo</span><span>Fonte de dados: não conectada</span></div>
          </div>

          <div className="panel signal-panel">
            <div className="panel-heading"><div><h3><Sparkles size={17}/> Central de análise</h3><p>Leitura das condições atuais</p></div><span className="pending-pill">PENDENTE</span></div>
            <div className="signal-empty">
              <div className="signal-icon"><Activity size={25}/></div>
              <h4>Nenhum sinal confirmado</h4>
              <p>Conecte uma fonte de cotações e valide os critérios da estratégia para liberar análises.</p>
              <span className="wait-label">AGUARDANDO DADOS REAIS</span>
            </div>
            <div className="signal-meta"><span>Expiração pretendida</span><strong>5 segundos</strong></div>
            <div className="signal-meta"><span>Execução automática</span><strong className="muted">Desativada</strong></div>
          </div>
        </section>

        <section className="bottom-grid">
          <div className="panel">
            <div className="panel-heading"><div><h3><Activity size={17}/> Indicadores de mercado</h3><p>Resumo técnico demonstrativo</p></div></div>
            <div className="indicator-list">
              <Indicator name="Tendência" value="Sem leitura" state="neutral"/>
              <Indicator name="Volatilidade" value="Sem leitura" state="neutral"/>
              <Indicator name="Momentum" value="Sem leitura" state="neutral"/>
              <Indicator name="Suporte / resistência" value="Não calculado" state="neutral"/>
            </div>
          </div>
          <div className="panel">
            <div className="panel-heading"><div><h3><BarChart3 size={17}/> Desempenho</h3><p>Resultados após backtesting</p></div></div>
            <div className="empty-performance"><div className="empty-bars"><span/><span/><span/><span/><span/><span/><span/></div><strong>Sem resultados disponíveis</strong><p>Execute um backtest com dados históricos para visualizar métricas confiáveis.</p></div>
          </div>
        </section>

        <footer><span>© 2026 CandleX <b>·</b> Smart Candle Analytics</span><span><ShieldCheck size={14}/> Ferramenta analítica — não é recomendação financeira.</span></footer>
      </main>
    </div>
  );
}

function Metric({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: React.ReactNode }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><div className="metric-icon">{icon}</div></div><strong>{value}</strong><small>{detail}</small></div>;
}

function Indicator({ name, value, state }: { name: string; value: string; state: string }) {
  return <div className="indicator-row"><span>{name}</span><span className={`indicator-value ${state}`}><i/>{value}</span></div>;
}

export default App;