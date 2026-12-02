import { useState } from "react";
import { X, Sparkles, MessageCircle } from "lucide-react";

export function CandlynxArt({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 180 190" role="img" aria-label="Candlynx, mascote do CandleX">
    <defs>
      <linearGradient id="lynx-fur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e7f1ff"/><stop offset=".38" stopColor="#7888ad"/><stop offset=".72" stopColor="#303d5d"/><stop offset="1" stopColor="#111a31"/></linearGradient>
      <linearGradient id="lynx-edge" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#55f0d0"/><stop offset=".55" stopColor="#8a7cff"/><stop offset="1" stopColor="#f15ab8"/></linearGradient>
      <linearGradient id="lynx-eye" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8dffdc"/><stop offset="1" stopColor="#00d98b"/></linearGradient>
      <filter id="lynx-glow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <path d="M34 65 19 8 66 42 Q90 29 111 43 L157 9 145 75 Q162 97 151 130 Q141 166 91 176 Q40 166 27 131 Q17 96 34 65Z" fill="#121b31" stroke="url(#lynx-edge)" strokeWidth="3"/>
    <path d="M34 57 28 20 58 49 65 70Z" fill="#55e6d1" opacity=".82"/>
    <path d="m145 56 8-36-31 31-5 20Z" fill="#ed68bd" opacity=".85"/>
    <path d="M42 69 Q56 43 88 49 Q121 41 139 71 L147 112 Q143 151 91 164 Q42 151 34 112Z" fill="url(#lynx-fur)" stroke="#9bb4d8" strokeOpacity=".5" strokeWidth="1.5"/>
    <path d="M48 84 Q62 63 81 77 L68 91 48 94Z" fill="#e8f2ff"/>
    <path d="M99 77 Q121 60 137 83 L135 95 111 91Z" fill="#e8f2ff"/>
    <path d="M46 95 Q62 77 82 91 Q65 104 47 101Z" fill="#111a2c"/>
    <path d="M98 91 Q119 76 136 95 Q119 104 99 98Z" fill="#111a2c"/>
    <path d="M53 92 Q66 83 78 92 Q67 99 54 96Z" fill="url(#lynx-eye)" filter="url(#lynx-glow)"/>
    <path d="M104 92 Q117 82 130 92 Q118 100 105 96Z" fill="url(#lynx-eye)" filter="url(#lynx-glow)"/>
    <ellipse cx="67" cy="92" rx="2.1" ry="5" fill="#071522"/><ellipse cx="118" cy="92" rx="2.1" ry="5" fill="#071522"/>
    <path d="M84 104 Q91 98 98 104 L94 111 Q90 114 86 110Z" fill="#f07cb9"/>
    <path d="M91 112 Q80 126 67 116 M91 112 Q103 126 116 116" fill="none" stroke="#111a2c" strokeWidth="3" strokeLinecap="round"/>
    <path d="M65 115 29 108 M65 121 27 124 M117 115 151 108 M117 121 153 124" stroke="#e5edff" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round"/>
    <path d="M43 133 Q61 153 91 151 Q123 153 140 132 L132 163 Q111 181 91 181 Q66 177 49 161Z" fill="#17233c" stroke="url(#lynx-edge)" strokeWidth="2"/>
    <path d="M70 152 Q91 164 111 152" fill="none" stroke="#dce9ff" strokeWidth="5" strokeLinecap="round"/>
    <path d="M18 78 29 67 M152 76 163 66" stroke="#55e6d1" strokeWidth="3" strokeLinecap="round"/>
    <g filter="url(#lynx-glow)" stroke="#00e58b" strokeWidth="2" fill="none" strokeLinecap="round">
      <path d="M21 145v-12m7 12v-20m7 20v-28m7 28v-15"/>
    </g>
    <g stroke="#ed68bd" strokeWidth="2" fill="none" strokeLinecap="round">
      <path d="M136 40v-13m7 13v-21m7 21v-15"/>
    </g>
    <path d="M60 37 50 23 M120 37 131 22" stroke="#c9d8f2" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}

export default function CandlynxCompanion() {
  const [open,setOpen]=useState(false);
  return <div className={`candlynx-companion ${open?"is-open":""}`}>
    {open&&<div className="candlynx-bubble">
      <button className="candlynx-close" onClick={()=>setOpen(false)} aria-label="Fechar"><X size={14}/></button>
      <span className="candlynx-bubble-kicker"><Sparkles size={12}/> CANDLYNX · SEU PARCEIRO</span>
      <strong>Olhos no mercado. Cabeça fria.</strong>
      <p>Estou aqui para lembrar: espere a confirmação, confira os dados e não force uma entrada.</p>
      <span className="candlynx-bubble-status"><i/> Sempre de olho · sem promessas de lucro</span>
    </div>}
    <button className="candlynx-float-button" onClick={()=>setOpen(v=>!v)} aria-label={open?"Fechar Candlynx":"Conversar com Candlynx"} title="Candlynx · Mascote CandleX">
      <span className="candlynx-aura"/><CandlynxArt className="candlynx-art"/>
      <span className="candlynx-float-label"><span>CANDLYNX</span><small>MARKET GUARDIAN</small></span>
      <span className="candlynx-spark"><Sparkles size={13}/></span>
    </button>
  </div>;
}
