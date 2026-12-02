import { useEffect, useMemo, useState } from "react";
import {
  MessageCircle, Heart, Send, Plus, Search, TrendingUp, Users, Hash,
  MoreHorizontal, Image as ImageIcon, BarChart3, ShieldCheck, Sparkles,
  ArrowUpRight, ArrowDownRight, Radio, X, Bookmark, Clock3,
} from "lucide-react";

type Comment = { id: string; author: string; text: string; at: number };
type Post = {
  id: string; author: string; handle: string; role?: string; avatar: string;
  color: string; at: number; topic: string; text: string;
  asset?: string; market?: "Forex" | "OTC"; direction?: "CALL" | "PUT" | "AGUARDAR";
  timeframe?: string; likes: number; liked: boolean; comments: Comment[];
  demo?: boolean;
};

const seedPosts: Post[] = [
  {
    id:"demo-1",author:"Marina Costa",handle:"@marinacosta",avatar:"MC",color:"#8c78ff",
    at:Date.now()-1000*60*12,topic:"Análise técnica",
    text:"Alguém mais está acompanhando EUR/USD? Estou observando a região de suporte e esperando o candle fechar antes de considerar qualquer cenário. O que vocês estão vendo?",
    asset:"EUR/USD",market:"Forex",direction:"AGUARDAR",timeframe:"5s",likes:12,liked:false,comments:[
      {id:"c1",author:"Rafael M.",text:"Também estou esperando confirmação. Sem pressa.",at:Date.now()-1000*60*8}
    ],demo:true
  },
  {
    id:"demo-2",author:"Rafael Mendes",handle:"@rafa.trader",avatar:"RM",color:"#55cdbb",
    at:Date.now()-1000*60*48,topic:"Aprendizado",
    text:"Uma coisa que melhorou minhas análises: registrar também as operações que eu decidi NÃO fazer. Isso ajuda a entender quando a melhor decisão era ficar de fora.",
    likes:24,liked:false,comments:[],demo:true
  },
  {
    id:"demo-3",author:"Lucas Ferreira",handle:"@lucasf",avatar:"LF",color:"#e77bb5",
    at:Date.now()-1000*60*130,topic:"OTC",
    text:"Quais cuidados vocês tomam ao analisar OTC? Gosto de comparar o comportamento por horário e não assumir que o preço segue o Forex tradicional.",
    asset:"GBP/USD OTC",market:"OTC",direction:"AGUARDAR",timeframe:"5s",likes:8,liked:false,comments:[],demo:true
  }
];

const storageKey = "candlex-community-preview-v1";
const timeAgo = (time:number) => {
  const minutes=Math.max(1,Math.floor((Date.now()-time)/60000));
  if(minutes<60) return `há ${minutes} min`;
  const hours=Math.floor(minutes/60);
  if(hours<24) return `há ${hours} h`;
  return `há ${Math.floor(hours/24)} d`;
};

export default function Community({ username="1joao.dev" }: { username?: string }) {
  const [posts,setPosts]=useState<Post[]>(seedPosts);
  const [tab,setTab]=useState<"recentes"|"populares"|"perguntas">("recentes");
  const [filter,setFilter]=useState("Todos");
  const [query,setQuery]=useState("");
  const [draft,setDraft]=useState("");
  const [topic,setTopic]=useState("Geral");
  const [direction,setDirection]=useState<"CALL"|"PUT"|"AGUARDAR">("AGUARDAR");
  const [asset,setAsset]=useState("");
  const [market,setMarket]=useState<"Forex"|"OTC">("OTC");
  const [expanded,setExpanded]=useState<string|null>(null);
  const [commentDraft,setCommentDraft]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{
    try {
      const saved=localStorage.getItem(storageKey);
      if(saved) {
        const parsed=JSON.parse(saved) as Post[];
        if(Array.isArray(parsed)&&parsed.length) setPosts(parsed);
      }
    } catch { /* Keep preview posts if local storage is unavailable. */ }
  },[]);
  useEffect(()=>{
    try { localStorage.setItem(storageKey,JSON.stringify(posts)); } catch { /* Preview remains usable in memory. */ }
  },[posts]);

  const visible=useMemo(()=>{
    let result=[...posts];
    if(filter!=="Todos") result=result.filter(post=>post.topic===filter || post.market===filter);
    if(tab==="populares") result.sort((a,b)=>b.likes-a.likes);
    if(tab==="perguntas") result=result.filter(post=>post.text.includes("?"));
    if(query.trim()) {
      const q=query.toLowerCase();
      result=result.filter(post=>[post.author,post.handle,post.text,post.topic,post.asset||""].join(" ").toLowerCase().includes(q));
    }
    return result;
  },[posts,tab,filter,query]);

  const publish=()=>{
    const text=draft.trim();
    if(text.length<8) {setNotice("Escreva um pouco mais para compartilhar sua ideia.");return;}
    const post:Post={
      id:crypto.randomUUID(),author:username,handle:`@${username}`,avatar:username.slice(0,2).toUpperCase(),
      color:"#9a83ff",at:Date.now(),topic,text,asset:asset.trim()||undefined,
      market:asset.trim()?market:undefined,direction:asset.trim()?direction:undefined,
      timeframe:asset.trim()?"5s":undefined,likes:0,liked:false,comments:[]
    };
    setPosts(current=>[post,...current]);setDraft("");setAsset("");setNotice("Publicação salva nesta prévia local.");
  };

  const toggleLike=(id:string)=>{
    setPosts(current=>current.map(post=>post.id===id?{...post,liked:!post.liked,likes:Math.max(0,post.likes+(post.liked?-1:1))}:post));
  };
  const addComment=(id:string)=>{
    const text=commentDraft.trim();if(!text)return;
    setPosts(current=>current.map(post=>post.id===id?{...post,comments:[...post.comments,{id:crypto.randomUUID(),author:username,text,at:Date.now()}]}:post));
    setCommentDraft("");
  };

  return <section className="community-page">
    <div className="community-hero">
      <div className="community-hero-copy">
        <span className="community-eyebrow"><span/> CANDLEX / COMMUNITY</span>
        <h1>O mercado muda.<br/><em>Aprendemos juntos.</em></h1>
        <p>Compartilhe leituras, faça perguntas e troque experiências com outros membros. Conhecimento cresce quando circula.</p>
        <div className="community-hero-stats">
          <span><Users size={15}/> Comunidade em construção</span>
          <span><Radio size={14}/> Prévia interativa</span>
        </div>
      </div>
      <div className="community-hero-art" aria-hidden="true">
        <div className="community-orbit orbit-one"/><div className="community-orbit orbit-two"/>
        <div className="community-orbit-core"><Users size={35}/></div>
        <div className="community-float float-a"><MessageCircle size={17}/></div>
        <div className="community-float float-b"><Sparkles size={17}/></div>
        <div className="community-bars">{Array.from({length:13},(_,i)=><i key={i} style={{height:`${18+(i*19)%56}%`}}/>)}</div>
      </div>
    </div>

    <div className="community-preview-alert"><ShieldCheck size={17}/><div><strong>Prévia local da comunidade</strong><span>As publicações e curtidas ficam salvas somente neste navegador. Para conectar todos os usuários, falta provisionar o banco exclusivo do CandleX.</span></div></div>

    <div className="community-layout">
      <div className="community-main">
        <article className="community-compose">
          <div className="community-compose-top">
            <div className="community-avatar owner-avatar">{username.slice(0,2).toUpperCase()}</div>
            <div><strong>Compartilhe com a comunidade</strong><span>Uma dúvida, uma análise ou algo que você aprendeu hoje.</span></div>
          </div>
          <textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="O que você está observando no mercado hoje?" maxLength={1200}/>
          <div className="community-compose-tools">
            <div className="community-compose-selects">
              <select value={topic} onChange={e=>setTopic(e.target.value)} aria-label="Categoria da publicação">
                <option>Geral</option><option>Análise técnica</option><option>Aprendizado</option><option>OTC</option><option>Forex</option><option>Pergunta</option>
              </select>
              <button className="community-add-context" onClick={()=>setAsset(v=>v?"":market==="OTC"?"EUR/USD OTC":"EUR/USD")}><BarChart3 size={14}/> {asset?"Remover ativo":"Adicionar contexto"}</button>
            </div>
            <button className="community-publish" onClick={publish} disabled={draft.trim().length<8}><Send size={14}/> Publicar</button>
          </div>
          {asset&&<div className="community-context-fields">
            <input value={asset} onChange={e=>setAsset(e.target.value)} placeholder="Ativo (ex.: EUR/USD OTC)"/>
            <select value={market} onChange={e=>setMarket(e.target.value as "Forex"|"OTC")}><option value="OTC">OTC</option><option value="Forex">Forex</option></select>
            <select value={direction} onChange={e=>setDirection(e.target.value as typeof direction)}><option value="AGUARDAR">AGUARDAR</option><option value="CALL">CALL</option><option value="PUT">PUT</option></select>
          </div>}
          {notice&&<div className="community-notice">{notice}</div>}
        </article>

        <div className="community-feed-head">
          <div><span className="community-eyebrow">DISCUSSÕES</span><h2>Feed da comunidade</h2></div>
          <div className="community-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar publicações"/></div>
        </div>
        <div className="community-filter-row">
          <div className="community-tabs">
            <button className={tab==="recentes"?"active":""} onClick={()=>setTab("recentes")}>Recentes</button>
            <button className={tab==="populares"?"active":""} onClick={()=>setTab("populares")}>Populares</button>
            <button className={tab==="perguntas"?"active":""} onClick={()=>setTab("perguntas")}>Perguntas</button>
          </div>
          <select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filtrar categoria">
            <option>Todos</option><option>Geral</option><option>Análise técnica</option><option>Aprendizado</option><option>OTC</option><option>Forex</option>
          </select>
        </div>

        <div className="community-feed">
          {visible.length?visible.map(post=><article className="community-post" key={post.id}>
            <div className="community-post-top">
              <div className="community-avatar" style={{background:`linear-gradient(135deg,${post.color},#263653)`}}>{post.avatar}</div>
              <div className="community-author"><strong>{post.author} {post.role&&<span className="community-role">{post.role}</span>}</strong><span>{post.handle} · {timeAgo(post.at)}</span></div>
              <span className="community-topic">{post.topic}</span>
              <button className="community-more" aria-label="Mais opções"><MoreHorizontal size={18}/></button>
            </div>
            <p className="community-post-text">{post.text}</p>
            {post.asset&&<div className="community-signal-card">
              <div><span>CONTEXTO DE MERCADO</span><strong>{post.asset}</strong><small>{post.market} · EXPIRAÇÃO {post.timeframe}</small></div>
              <span className={`community-direction ${post.direction?.toLowerCase()}`}>{post.direction==="CALL"?<ArrowUpRight size={15}/>:post.direction==="PUT"?<ArrowDownRight size={15}/>:<Clock3 size={14}/>} {post.direction}</span>
            </div>}
            {post.demo&&<span className="community-demo-label">PUBLICAÇÃO DE EXEMPLO</span>}
            <div className="community-post-actions">
              <button className={post.liked?"liked":""} onClick={()=>toggleLike(post.id)}><Heart size={16} fill={post.liked?"currentColor":"none"}/> {post.likes} curtidas</button>
              <button onClick={()=>setExpanded(expanded===post.id?null:post.id)}><MessageCircle size={16}/> {post.comments.length} comentários</button>
              <button onClick={()=>navigator.clipboard?.writeText(post.text)}><Bookmark size={15}/> Copiar</button>
            </div>
            {expanded===post.id&&<div className="community-comments">
              {post.comments.map(comment=><div className="community-comment" key={comment.id}><strong>{comment.author}</strong><span>{comment.text}</span></div>)}
              <div className="community-comment-input"><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")addComment(post.id)}} placeholder="Escreva um comentário..."/><button onClick={()=>addComment(post.id)} disabled={!commentDraft.trim()}><Send size={14}/></button></div>
            </div>}
          </article>):<div className="community-empty"><Search size={22}/><strong>Nenhuma publicação encontrada</strong><span>Tente outra busca ou filtro.</span></div>}
        </div>
      </div>

      <aside className="community-sidebar">
        <article className="community-side-card">
          <span className="community-eyebrow">ESPAÇO SEGURO</span><h3>Aprender antes de arriscar.</h3>
          <p>Debates respeitosos, análises com contexto e transparência sobre resultados. Nenhuma publicação representa garantia de retorno.</p>
          <div className="community-rule"><ShieldCheck size={15}/> Sem promessas de lucro ou sinais garantidos</div>
          <div className="community-rule"><Users size={15}/> Respeito a todos os membros</div>
          <div className="community-rule"><Hash size={15}/> Compartilhe contexto, não apenas direção</div>
        </article>
        <article className="community-side-card community-coming">
          <div className="community-coming-icon"><Sparkles size={18}/></div><span className="community-eyebrow">PRÓXIMAS ETAPAS</span>
          <h3>Mais conexão, no mesmo lugar.</h3>
          <ul><li>Chat em tempo real</li><li>Perfis e reputação</li><li>Notificações</li><li>Moderação do proprietário</li></ul>
        </article>
      </aside>
    </div>
  </section>;
}
