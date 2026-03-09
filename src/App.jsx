import { useState, useEffect, useCallback } from "react";

// ─── KAYNAK VERİTABANI ───────────────────────────────────────
const DEFAULT_SOURCE_DB = {
  "reuters":             { tier: "A+", label: "Reuters" },
  "associated press":    { tier: "A+", label: "AP News" },
  "ap news":             { tier: "A+", label: "AP News" },
  "afp":                 { tier: "A+", label: "AFP" },
  "bbc":                 { tier: "A",  label: "BBC" },
  "financial times":     { tier: "A",  label: "Financial Times" },
  "the economist":       { tier: "A",  label: "The Economist" },
  "economist":           { tier: "A",  label: "The Economist" },
  "deutsche welle":      { tier: "A",  label: "DW" },
  "dw.com":              { tier: "A",  label: "DW" },
  "nhk":                 { tier: "A",  label: "NHK World" },
  "der spiegel":         { tier: "A",  label: "Der Spiegel" },
  "le monde":            { tier: "A",  label: "Le Monde" },
  "nikkei":              { tier: "A",  label: "Nikkei" },
  "new york times":      { tier: "A",  label: "NY Times" },
  "ny times":            { tier: "A",  label: "NY Times" },
  "propublica":          { tier: "A",  label: "ProPublica" },
  "the times":           { tier: "A",  label: "The Times" },
  "guardian":            { tier: "B",  label: "The Guardian" },
  "washington post":     { tier: "B",  label: "Washington Post" },
  "politico":            { tier: "B",  label: "Politico" },
  "cnn":                 { tier: "B",  label: "CNN" },
  "al jazeera":          { tier: "B",  label: "Al Jazeera" },
  "aljazeera":           { tier: "B",  label: "Al Jazeera" },
  "bloomberg":           { tier: "B",  label: "Bloomberg" },
  "euronews":            { tier: "B",  label: "Euronews" },
  "axios":               { tier: "B",  label: "Axios" },
  "france 24":           { tier: "B",  label: "France 24" },
  "newsweek":            { tier: "B",  label: "Newsweek" },
  "independent":         { tier: "B",  label: "The Independent" },
  "time":                { tier: "B",  label: "TIME" },
  "foreign policy":      { tier: "B",  label: "Foreign Policy" },
  "abc news":            { tier: "B",  label: "ABC News" },
  "nbc news":            { tier: "B",  label: "NBC News" },
  "the hill":            { tier: "B",  label: "The Hill" },
  "scmp":                { tier: "B",  label: "SCMP" },
  "south china morning": { tier: "B",  label: "SCMP" },
  "daily mail":          { tier: "C",  label: "Daily Mail" },
  "the sun":             { tier: "C",  label: "The Sun" },
  "new york post":       { tier: "C",  label: "NY Post" },
  "fox news":            { tier: "C",  label: "Fox News" },
  "newsmax":             { tier: "C",  label: "Newsmax" },
  "rt.com":              { tier: "D",  label: "RT" },
  "cgtn":                { tier: "D",  label: "CGTN" },
  "tass":                { tier: "D",  label: "TASS" },
  "sputnik":             { tier: "D",  label: "Sputnik" },
  "presstv":             { tier: "D",  label: "PressTV" },
  "xinhua":              { tier: "D",  label: "Xinhua" },
  "global times":        { tier: "D",  label: "Global Times" },
  "breitbart":           { tier: "D",  label: "Breitbart" },
};

const TIER_COLORS = {
  "A+": "#55a878", "A": "#55a878",
  "B":  "#d4a843",
  "C":  "#e05555", "D": "#e05555",
  "?":  "#7070a0",
};
const TRUSTED = new Set(["A+", "A", "B"]);

function loadCustomDB()    { try { return JSON.parse(localStorage.getItem("lens_custom") || "{}"); }  catch { return {}; } }
function saveCustomDB(d)   { localStorage.setItem("lens_custom", JSON.stringify(d)); }
function loadUnknown()     { try { return JSON.parse(localStorage.getItem("lens_unknown") || "[]"); } catch { return []; } }
function saveUnknown(q)    { localStorage.setItem("lens_unknown", JSON.stringify(q)); }

function getSource(name = "", customDB = {}) {
  const l = name.toLowerCase();
  for (const [k, v] of Object.entries(customDB)) {
    if (l.includes(k.toLowerCase().trim())) return { ...v, color: TIER_COLORS[v.tier] || "#7070a0" };
  }
  for (const [k, v] of Object.entries(DEFAULT_SOURCE_DB)) {
    if (l.includes(k.trim())) return { ...v, color: TIER_COLORS[v.tier] || "#7070a0" };
  }
  return { tier: "?", label: name || "Bilinmiyor", color: "#7070a0" };
}

const CATEGORIES = [
  { id: "dunya",     icon: "🌍", label: "Dünya",     q: "world news international",     lang: "en" },
  { id: "siyaset",   icon: "🏛", label: "Siyaset",   q: "politics government election",  lang: "en" },
  { id: "ekonomi",   icon: "💰", label: "Ekonomi",   q: "economy finance markets",       lang: "en" },
  { id: "spor",      icon: "⚽", label: "Spor",       q: "sports football basketball",    lang: "en" },
  { id: "teknoloji", icon: "🤖", label: "Teknoloji", q: "technology AI science",         lang: "en" },
  { id: "iklim",     icon: "🌱", label: "İklim",     q: "climate environment energy",    lang: "en" },
  { id: "saglik",    icon: "🏥", label: "Sağlık",    q: "health medicine WHO",           lang: "en" },
];

function autoType(title = "", desc = "") {
  const t = (title + " " + desc).toLowerCase();
  if (/opinion|analysis|comment|editorial|column|\bwhy\b|argues|explainer/.test(t)) return "kose";
  if (/reportedly|sources say|alleged|unconfirmed|claim|leaked|anonymous/.test(t))  return "iddia";
  if (/breaking|urgent|just in|killed|dead|crash|explosion|attack|emergency/.test(t)) return "son-dakika";
  return "dogrulandi";
}

function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60)    return `${Math.floor(s)} sn önce`;
  if (s < 3600)  return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  return `${Math.floor(s / 86400)} gün önce`;
}

async function fetchGNews(query, lang = "en") {
  const res = await fetch(`/api/news?q=${encodeURIComponent(query)}&lang=${lang}`);
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j?.error || `Sunucu hatası: ${res.status}`); }
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return (data.articles || []).map(a => ({
    title:   a.title || "",
    summary: a.description || "",
    source:  a.source?.name || "",
    type:    autoType(a.title, a.description),
    pubDate: a.publishedAt,
    time:    timeAgo(a.publishedAt),
    url:     a.url || "",
    image:   a.image || null,
  }));
}

const C = {
  bg: "#09090b", surface: "#111115", border: "#1e1e28",
  text: "#e4e4f0", muted: "#606080", accent: "#c8a96e",
  accent2: "#6e9dc8", red: "#e05555", green: "#55a878", yellow: "#d4a843",
};
const TC = {
  "son-dakika": { label: "⚡ Son Dakika", bg: "#e05555", fg: "#fff", bar: "#e05555" },
  "dogrulandi":  { label: "✓ Doğrulandı", bg: "#55a878", fg: "#fff", bar: "#55a878" },
  "iddia":       { label: "⚠ İddia",      bg: "#d4a843", fg: "#000", bar: "#d4a843" },
  "kose":        { label: "✍ Köşe",       bg: "#6e9dc8", fg: "#fff", bar: "#6e9dc8" },
};

export default function App() {
  const [catId,    setCatId]    = useState("dunya");
  const [filter,   setFilter]   = useState("all");
  const [page,     setPage]     = useState("news");
  const [cache,    setCache]    = useState({});
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);
  const [selected, setSelected] = useState(null);
  const [customDB, setCustomDB] = useState(loadCustomDB);
  const [unknownQ, setUnknownQ] = useState(loadUnknown);
  const [editKey,  setEditKey]  = useState("");
  const [editTier, setEditTier] = useState("B");
  const [editLabel,setEditLabel]= useState("");
  const [saveMsg,  setSaveMsg]  = useState("");

  useEffect(() => saveCustomDB(customDB), [customDB]);
  useEffect(() => saveUnknown(unknownQ),  [unknownQ]);

  const now   = new Date();
  const clock = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const date  = now.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

  const load = useCallback(async (id, force = false) => {
    if (cache[id] && !force) return;
    setLoading(true); setError(null);
    try {
      const cat   = CATEGORIES.find(c => c.id === id);
      const items = await fetchGNews(cat.q, cat.lang);

      // Tanınmayan kaynakları kuyruğa topla
      setUnknownQ(prev => {
        const next = [...prev];
        items.forEach(item => {
          if (!item.source) return;
          const src = getSource(item.source, customDB);
          if (src.tier !== "?") return;
          const existing = next.find(u => u.name === item.source);
          if (existing) existing.count = (existing.count || 1) + 1;
          else next.push({ name: item.source, seenAt: new Date().toISOString(), count: 1 });
        });
        return next;
      });

      // Sadece güvenilir kaynakları göster
      const trusted = items.filter(item => TRUSTED.has(getSource(item.source, customDB).tier));
      setCache(prev => ({ ...prev, [id]: trusted }));
    } catch(e) { setError(e.message); }
    setLoading(false);
  }, [cache, customDB]);

  useEffect(() => { if (page === "news") load(catId); }, [catId, page]);

  const news  = (cache[catId] || []).map(item => ({ ...item, time: timeAgo(item.pubDate) }));
  const shown = filter === "all" ? news : news.filter(n => n.type === filter);
  const activeCat = CATEGORIES.find(c => c.id === catId);
  const unknownCount = unknownQ.length;

  function handleSave() {
    if (!editKey.trim()) return;
    const key = editKey.trim().toLowerCase();
    setCustomDB(prev => ({ ...prev, [key]: { tier: editTier, label: editLabel || editKey.trim() } }));
    setUnknownQ(prev => prev.filter(u => !u.name.toLowerCase().includes(key)));
    setEditKey(""); setEditLabel(""); setEditTier("B");
    setSaveMsg("✓ Kaydedildi"); setTimeout(() => setSaveMsg(""), 2000);
    setCache({});
  }

  const Btn = ({ onClick, active, color, children, ml }) => (
    <button onClick={onClick} style={{ border:`1px solid ${active?color:C.border}`, background:active?`${color}22`:"transparent", color:active?color:C.muted, fontFamily:"IBM Plex Mono", fontSize:".62rem", letterSpacing:".07em", padding:".28rem .75rem", borderRadius:2, cursor:"pointer", transition:"all .2s", marginLeft:ml||0 }}>{children}</button>
  );

  return (
    <div style={{ fontFamily:"'IBM Plex Sans',sans-serif", background:C.bg, minHeight:"100vh", color:C.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0} body{background:#09090b}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#2a2a38}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes slideIn{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:translateX(0)}}
        .fc{animation:fadeUp .3s ease both} .mp{animation:slideIn .25s ease both}
        .card:hover{border-color:#c8a96e!important;background:rgba(200,169,110,.04)!important}
        .nb:hover{color:#e4e4f0!important} .row:hover{background:rgba(255,255,255,.03)!important}
        button{outline:none;cursor:pointer} a{text-decoration:none}
        input,select{outline:none;font-family:'IBM Plex Mono',monospace}
      `}</style>

      {/* HEADER */}
      <header style={{ borderBottom:`1px solid ${C.border}`, padding:"0 1.5rem", position:"sticky", top:0, zIndex:100, background:"rgba(9,9,11,.97)", backdropFilter:"blur(12px)", display:"flex", alignItems:"center", justifyContent:"space-between", height:56 }}>
        <div onClick={()=>setPage("news")} style={{ cursor:"pointer" }}>
          <span style={{ fontFamily:"'Playfair Display',serif", fontSize:"1.7rem", fontWeight:900, color:C.accent }}>LENS</span>
          <span style={{ fontFamily:"IBM Plex Mono", fontSize:".52rem", letterSpacing:".25em", color:C.muted, textTransform:"uppercase", display:"block", marginTop:-3 }}>canlı haber platformu</span>
        </div>
        <nav style={{ display:"flex", gap:4 }}>
          {[["news","Haberler"],["sources","Kaynaklar"],["admin","⚙ Yönetim"]].map(([id,lbl])=>(
            <button key={id} onClick={()=>setPage(id)} className="nb" style={{ background:page===id?"rgba(200,169,110,.12)":"transparent", border:`1px solid ${page===id?C.accent:"transparent"}`, color:page===id?C.accent:C.muted, fontFamily:"IBM Plex Mono", fontSize:".62rem", letterSpacing:".08em", padding:".32rem .85rem", borderRadius:2, transition:"all .2s", position:"relative" }}>
              {lbl}
              {id==="admin" && unknownCount>0 && <span style={{ position:"absolute", top:-4, right:-4, background:C.red, color:"#fff", borderRadius:"50%", width:15, height:15, fontSize:".5rem", display:"flex", alignItems:"center", justifyContent:"center" }}>{unknownCount>9?"9+":unknownCount}</span>}
            </button>
          ))}
        </nav>
        <div style={{ fontFamily:"IBM Plex Mono", fontSize:".6rem", color:C.muted, textAlign:"right", lineHeight:1.8 }}>
          <div><span style={{ width:5, height:5, background:C.red, borderRadius:"50%", display:"inline-block", marginRight:4, animation:"pulse 1.5s infinite" }}/>CANLI · SADECE GÜVENİLİR</div>
          <div>{clock} · {date}</div>
        </div>
      </header>

      {/* ══ HABERLER ══ */}
      {page==="news" && (<>
        <div style={{ borderBottom:`1px solid ${C.border}`, display:"flex", overflowX:"auto", background:C.surface }}>
          {CATEGORIES.map(c=>(
            <button key={c.id} onClick={()=>{setCatId(c.id);setFilter("all");}} style={{ padding:".72rem 1.1rem", fontFamily:"IBM Plex Mono", fontSize:".65rem", letterSpacing:".05em", whiteSpace:"nowrap", background:"transparent", border:"none", borderBottom:`2px solid ${catId===c.id?C.accent:"transparent"}`, color:catId===c.id?C.accent:C.muted, transition:"all .2s" }}>
              {c.icon} {c.label}
            </button>
          ))}
        </div>

        <div style={{ maxWidth:1280, margin:"0 auto", padding:"1.5rem", display:"grid", gridTemplateColumns:"1fr 285px", gap:"1.5rem" }}>
          <div>
            <div style={{ display:"flex", gap:6, marginBottom:"1.2rem", flexWrap:"wrap", alignItems:"center" }}>
              <Btn onClick={()=>setFilter("all")}        active={filter==="all"}        color={C.muted}>Tümü {news.length>0?`(${news.length})`:""}</Btn>
              <Btn onClick={()=>setFilter("son-dakika")} active={filter==="son-dakika"} color={C.red}>⚡ Son Dakika</Btn>
              <Btn onClick={()=>setFilter("dogrulandi")} active={filter==="dogrulandi"} color={C.green}>✓ Doğrulandı</Btn>
              <Btn onClick={()=>setFilter("iddia")}      active={filter==="iddia"}      color={C.yellow}>⚠ İddia</Btn>
              <Btn onClick={()=>setFilter("kose")}       active={filter==="kose"}       color={C.accent2}>✍ Köşe</Btn>
              <Btn onClick={()=>load(catId,true)}        active={false}                 color={C.muted} ml="auto">↻ Güncelle</Btn>
            </div>

            {loading && (
              <div style={{ textAlign:"center", padding:"5rem 2rem" }}>
                <div style={{ width:32, height:32, border:`2px solid ${C.border}`, borderTopColor:C.accent, borderRadius:"50%", margin:"0 auto 1rem", animation:"spin .7s linear infinite" }}/>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:".65rem", letterSpacing:".15em", color:C.muted }}>HABERLER YÜKLENİYOR</div>
                <div style={{ fontSize:".65rem", color:C.muted, marginTop:6, opacity:.5 }}>Güvenilir kaynaklar filtreleniyor…</div>
              </div>
            )}
            {!loading && error && (
              <div style={{ border:`1px solid ${C.red}`, padding:"1.2rem", marginBottom:12 }}>
                <div style={{ color:C.red, fontFamily:"IBM Plex Mono", fontSize:".7rem", marginBottom:8 }}>⚠ Hata</div>
                <div style={{ color:C.muted, fontSize:".73rem", fontFamily:"IBM Plex Mono", marginBottom:12 }}>{error}</div>
                <button onClick={()=>load(catId,true)} style={{ background:"none", border:`1px solid ${C.red}`, color:C.red, padding:".22rem .65rem", fontFamily:"IBM Plex Mono", fontSize:".62rem" }}>↻ Tekrar Dene</button>
              </div>
            )}
            {!loading && !error && shown.length===0 && news.length>0 && <div style={{ color:C.muted, fontFamily:"IBM Plex Mono", fontSize:".7rem", padding:"2rem 0" }}>Bu filtrede haber yok.</div>}
            {!loading && !error && shown.length===0 && news.length===0 && (
              <div style={{ border:`1px solid ${C.border}`, padding:"2rem", textAlign:"center" }}>
                <div style={{ color:C.muted, fontSize:".8rem", marginBottom:8 }}>Bu kategoride güvenilir kaynaklardan haber bulunamadı.</div>
                <div style={{ fontFamily:"IBM Plex Mono", fontSize:".65rem", color:C.muted, opacity:.6 }}>Tanınmayan kaynakları ⚙ Yönetim panelinden ekleyebilirsiniz.</div>
              </div>
            )}

            {!loading && !error && shown.map((item,i)=>{
              const src=getSource(item.source,customDB); const tc=TC[item.type]||TC["dogrulandi"];
              return (
                <div key={i} onClick={()=>setSelected(item)} className="fc card" style={{ border:`1px solid ${C.border}`, marginBottom:10, padding:"1.1rem 1.2rem 1.1rem 1.4rem", position:"relative", transition:"all .2s", cursor:"pointer", animationDelay:`${i*.04}s` }}>
                  <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3, background:tc.bar }}/>
                  {item.image && <div style={{ float:"right", marginLeft:12, marginBottom:8 }}><img src={item.image} alt="" style={{ width:100, height:70, objectFit:"cover", borderRadius:2, opacity:.85 }} onError={e=>e.target.style.display="none"}/></div>}
                  <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:8, flexWrap:"wrap" }}>
                    <span style={{ background:tc.bg, color:tc.fg, fontFamily:"IBM Plex Mono", fontSize:".57rem", letterSpacing:".1em", padding:".1rem .42rem" }}>{tc.label}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:src.color, display:"flex", alignItems:"center", gap:4 }}><span style={{ width:5, height:5, borderRadius:"50%", background:src.color }}/>{src.label}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:src.color, background:`${src.color}18`, padding:".06rem .32rem" }}>{src.tier}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:C.muted, marginLeft:"auto" }}>{item.time}</span>
                  </div>
                  <div style={{ fontFamily:"'Playfair Display',serif", fontSize:"1.05rem", fontWeight:700, lineHeight:1.4, marginBottom:7 }}>{item.title}</div>
                  {item.summary && <div style={{ fontSize:".78rem", color:C.muted, lineHeight:1.65, clear:"both" }}>{item.summary}</div>}
                </div>
              );
            })}
          </div>

          {/* SİDEBAR */}
          <div style={{ position:"sticky", top:68, height:"fit-content", display:"flex", flexDirection:"column", gap:12 }}>
            <div style={{ border:`1px solid ${C.border}` }}>
              <div style={{ borderBottom:`1px solid ${C.border}`, padding:".55rem 1rem", fontFamily:"IBM Plex Mono", fontSize:".56rem", letterSpacing:".15em", color:C.muted, textTransform:"uppercase" }}>{activeCat?.icon} {activeCat?.label} — Kaynaklar</div>
              {news.length===0 ? <div style={{ padding:".7rem 1rem", color:C.muted, fontSize:".72rem" }}>—</div>
                : [...new Map(news.map(n=>[n.source,n])).values()].map((item,i)=>{
                    const info=getSource(item.source,customDB);
                    return <div key={i} className="row" style={{ padding:".48rem 1rem", display:"flex", alignItems:"center", justifyContent:"space-between", borderBottom:`1px solid ${C.border}22`, transition:"background .15s" }}>
                      <span style={{ fontSize:".75rem" }}>{info.label}</span>
                      <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:info.color, background:`${info.color}18`, padding:".06rem .32rem" }}>{info.tier}</span>
                    </div>;
                  })
              }
            </div>
            {news.length>0 && (
              <div style={{ border:`1px solid ${C.border}` }}>
                <div style={{ borderBottom:`1px solid ${C.border}`, padding:".55rem 1rem", fontFamily:"IBM Plex Mono", fontSize:".56rem", letterSpacing:".15em", color:C.muted, textTransform:"uppercase" }}>Dağılım</div>
                <div style={{ padding:".7rem 1rem" }}>
                  {[["son-dakika","⚡",C.red],["dogrulandi","✓",C.green],["iddia","⚠",C.yellow],["kose","✍",C.accent2]].map(([t,icon,color])=>{
                    const cnt=news.filter(n=>n.type===t).length; const pct=Math.round((cnt/news.length)*100)||0;
                    return <div key={t} style={{ marginBottom:10 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:3 }}><span style={{ fontSize:".68rem", color }}>{icon} {t}</span><span style={{ fontFamily:"IBM Plex Mono", fontSize:".62rem", color:C.muted }}>{cnt}</span></div>
                      <div style={{ height:3, background:C.border, borderRadius:2, overflow:"hidden" }}><div style={{ width:`${pct}%`, height:"100%", background:color, borderRadius:2 }}/></div>
                    </div>;
                  })}
                </div>
              </div>
            )}
            <div style={{ border:`1px solid ${C.border}`, padding:".7rem 1rem" }}>
              <div style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", letterSpacing:".12em", color:C.muted, marginBottom:8, textTransform:"uppercase" }}>Kaynak Kalitesi</div>
              {[["A+",C.green,"Bağımsız Ajans"],["A",C.green,"Güvenilir Medya"],["B",C.yellow,"Orta · Eğilim Var"],["C",C.red,"Tabloid"],["D",C.red,"Devlet / Prop."]].map(([tier,color,desc])=>(
                <div key={tier} style={{ display:"flex", gap:8, alignItems:"center", marginBottom:5 }}>
                  <span style={{ fontFamily:"IBM Plex Mono", fontSize:".63rem", color, minWidth:22 }}>{tier}</span>
                  <span style={{ fontSize:".68rem", color:C.muted }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DETAY PANELİ */}
        {selected && (()=>{
          const src=getSource(selected.source,customDB); const tc=TC[selected.type]||TC["dogrulandi"];
          const related=news.filter(n=>n!==selected&&n.type===selected.type).slice(0,4);
          return (
            <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex" }}>
              <div onClick={()=>setSelected(null)} style={{ position:"absolute", inset:0, background:"rgba(0,0,0,.72)", backdropFilter:"blur(3px)" }}/>
              <div className="mp" style={{ position:"relative", marginLeft:"auto", width:"min(660px,95vw)", height:"100vh", background:C.surface, borderLeft:`1px solid ${C.border}`, overflowY:"auto", display:"flex", flexDirection:"column" }}>
                <div style={{ padding:"1rem 1.5rem", borderBottom:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, background:C.surface, zIndex:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ background:tc.bg, color:tc.fg, fontFamily:"IBM Plex Mono", fontSize:".57rem", letterSpacing:".1em", padding:".1rem .42rem" }}>{tc.label}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:src.color, display:"flex", alignItems:"center", gap:4 }}><span style={{ width:5, height:5, borderRadius:"50%", background:src.color }}/>{src.label}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:src.color, background:`${src.color}18`, padding:".06rem .32rem" }}>{src.tier}</span>
                  </div>
                  <button onClick={()=>setSelected(null)} style={{ background:"transparent", border:`1px solid ${C.border}`, color:C.muted, width:32, height:32, borderRadius:2, fontSize:"1.2rem", lineHeight:1, cursor:"pointer" }}>×</button>
                </div>
                <div style={{ padding:"2rem 1.5rem", flex:1 }}>
                  {selected.image && <img src={selected.image} alt="" style={{ width:"100%", height:200, objectFit:"cover", marginBottom:"1.5rem", borderRadius:2 }} onError={e=>e.target.style.display="none"}/>}
                  <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:"1.55rem", fontWeight:900, lineHeight:1.35, marginBottom:"1.25rem" }}>{selected.title}</h1>
                  <div style={{ display:"flex", gap:20, marginBottom:"1.5rem", paddingBottom:"1.5rem", borderBottom:`1px solid ${C.border}`, flexWrap:"wrap" }}>
                    {[["Kaynak",src.label,src.color],["Kalite",src.tier,src.color],["Zaman",selected.time,C.muted]].map(([lbl,val,clr])=>(
                      <div key={lbl}><div style={{ fontFamily:"IBM Plex Mono", fontSize:".53rem", color:C.muted, letterSpacing:".1em", textTransform:"uppercase", marginBottom:3 }}>{lbl}</div><div style={{ fontSize:".8rem", color:clr, fontWeight:500 }}>{val}</div></div>
                    ))}
                  </div>
                  <p style={{ fontSize:".95rem", lineHeight:1.8, color:C.text, marginBottom:"1.5rem" }}>{selected.summary}</p>
                  {selected.url && <a href={selected.url} target="_blank" rel="noopener noreferrer" style={{ display:"inline-flex", alignItems:"center", gap:6, border:`1px solid ${C.accent}`, color:C.accent, padding:".5rem 1rem", fontFamily:"IBM Plex Mono", fontSize:".65rem", letterSpacing:".08em", marginBottom:"2rem" }} onMouseEnter={e=>e.currentTarget.style.background=`${C.accent}18`} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>→ Orijinal habere git</a>}
                  <div style={{ border:`1px solid ${C.border}`, padding:"1rem 1.2rem", marginBottom:"1.5rem" }}>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:C.muted, letterSpacing:".12em", textTransform:"uppercase", marginBottom:8 }}>Bu Kaynak Hakkında</div>
                    <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:6 }}><span style={{ width:8, height:8, borderRadius:"50%", background:src.color }}/><span style={{ fontSize:".85rem", fontWeight:600 }}>{src.label}</span><span style={{ fontFamily:"IBM Plex Mono", fontSize:".6rem", color:src.color, background:`${src.color}18`, padding:".1rem .4rem", marginLeft:"auto" }}>{src.tier}</span></div>
                    <p style={{ fontSize:".75rem", color:C.muted, lineHeight:1.6 }}>
                      {src.tier==="A+"&&"Bağımsız haber ajansı. En yüksek editoryal standartlar, düşük siyasi eğilim."}
                      {src.tier==="A"&&"Güvenilir medya kuruluşu. Yüksek doğruluk sicili, editoryal bağımsızlık."}
                      {src.tier==="B"&&"Orta güvenilirlik. Haberler genel olarak doğru ancak siyasi eğilim taşıyabilir."}
                      {src.tier==="C"&&"Tabloid. Sensasyonalist başlıklar, düşük editoryal standartlar."}
                      {src.tier==="D"&&"Devlet medyası / propaganda. Bağımsız gazetecilik standartları yok."}
                      {src.tier==="?"&&"Bu kaynak henüz değerlendirme kapsamında değil."}
                    </p>
                  </div>
                  {related.length>0 && <div>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:C.muted, letterSpacing:".12em", textTransform:"uppercase", marginBottom:12 }}>Benzer Haberler</div>
                    {related.map((rel,i)=>{ const rs=getSource(rel.source,customDB); return (
                      <div key={i} onClick={()=>setSelected(rel)} style={{ border:`1px solid ${C.border}`, padding:".75rem 1rem .75rem 1.1rem", marginBottom:8, cursor:"pointer", position:"relative", transition:"border-color .2s" }} onMouseEnter={e=>e.currentTarget.style.borderColor=C.accent} onMouseLeave={e=>e.currentTarget.style.borderColor=C.border}>
                        <div style={{ position:"absolute", left:0, top:0, bottom:0, width:2, background:tc.bar }}/>
                        <div style={{ fontFamily:"IBM Plex Mono", fontSize:".56rem", color:rs.color, marginBottom:4 }}>{rs.label} · {rel.time}</div>
                        <div style={{ fontSize:".83rem", fontWeight:600, lineHeight:1.35, color:C.text }}>{rel.title}</div>
                      </div>
                    );})}
                  </div>}
                </div>
              </div>
            </div>
          );
        })()}
      </>)}

      {/* ══ KAYNAKLAR ══ */}
      {page==="sources" && (
        <div style={{ maxWidth:1080, margin:"0 auto", padding:"2rem 1.5rem" }}>
          <div style={{ textAlign:"center", marginBottom:"2.5rem" }}>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:"2.1rem", fontWeight:900, marginBottom:8 }}>Kaynak <em>Kalite</em> Haritası</h1>
            <p style={{ color:C.muted, fontSize:".82rem", maxWidth:520, margin:"0 auto" }}>Editoryal bağımsızlık, doğruluk sicili ve şeffaflığa göre sınıflandırma</p>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16 }}>
            {[
              { tier:"A+/A", color:C.green, label:"Güvenilir", sub:"Bağımsız · Yüksek standart", sources:[["Reuters","Ajans"],["AP News","Ajans"],["AFP","Ajans"],["BBC","Yayıncı"],["Financial Times","Basılı"],["The Economist","Dergi"],["NHK World","Yayıncı"],["Deutsche Welle","Yayıncı"],["Der Spiegel","Dergi"],["Le Monde","Basılı"],["NY Times","Basılı"],["ProPublica","Dijital"],["Nikkei Asia","Basılı"]] },
              { tier:"B",    color:C.yellow, label:"Orta Güvenilir", sub:"Doğru ama eğilim olabilir", sources:[["The Guardian","sol-liberal"],["Washington Post","sol-merkez"],["Politico","Dijital"],["CNN","dramatize"],["Al Jazeera","Katar bağlı"],["Bloomberg","finans odaklı"],["Axios","Dijital"],["France 24","Yayıncı"],["Euronews","Yayıncı"],["ABC News","Yayıncı"],["NBC News","Yayıncı"],["Newsweek","değişken"]] },
              { tier:"C/D",  color:C.red,    label:"Dikkatli Kullan", sub:"Propaganda · Tabloid · Devlet", sources:[["RT","Rus devleti"],["CGTN","Çin devleti"],["TASS","Rus ajansı"],["Sputnik","Rus devleti"],["PressTV","İran devleti"],["Daily Mail","tabloid"],["The Sun","tabloid"],["New York Post","Murdoch"],["Fox News","sağ-yanlı"],["Breitbart","propaganda"]] }
            ].map(col=>(
              <div key={col.tier} style={{ border:`1px solid ${C.border}`, overflow:"hidden" }}>
                <div style={{ padding:".8rem 1.1rem", background:`${col.color}0e`, borderBottom:`1px solid ${col.color}28`, display:"flex", gap:10, alignItems:"center" }}>
                  <span style={{ fontFamily:"IBM Plex Mono", fontSize:"1.1rem", color:col.color, fontWeight:500 }}>{col.tier}</span>
                  <div><div style={{ fontSize:".83rem", fontWeight:600 }}>{col.label}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:".57rem", color:C.muted }}>{col.sub}</div></div>
                </div>
                {col.sources.map(([name,note],i)=>(
                  <div key={i} className="row" style={{ padding:".48rem 1.1rem", borderBottom:`1px solid ${C.border}28`, display:"flex", justifyContent:"space-between", alignItems:"center", transition:"background .15s" }}>
                    <span style={{ fontSize:".77rem", fontWeight:500 }}>{name}</span>
                    <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:C.muted }}>{note}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══ YÖNETİM PANELİ ══ */}
      {page==="admin" && (
        <div style={{ maxWidth:960, margin:"0 auto", padding:"2rem 1.5rem" }}>
          <div style={{ marginBottom:"2rem" }}>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:"1.8rem", fontWeight:900, marginBottom:6 }}>⚙ Kaynak <em>Yönetimi</em></h1>
            <p style={{ color:C.muted, fontSize:".82rem" }}>Tanınmayan kaynakları değerlendirin, özel kaynak ekleyin veya mevcut atamaları düzenleyin.</p>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>

            {/* Tanınmayan kaynaklar */}
            <div style={{ border:`1px solid ${C.border}` }}>
              <div style={{ padding:".7rem 1rem", borderBottom:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:".6rem", letterSpacing:".12em", color:C.muted, textTransform:"uppercase" }}>Değerlendirme Bekleyen</span>
                <span style={{ fontFamily:"IBM Plex Mono", fontSize:".6rem", color:unknownCount>0?C.red:C.muted }}>{unknownCount} kaynak</span>
              </div>
              {unknownQ.length===0
                ? <div style={{ padding:"2rem 1rem", textAlign:"center", color:C.muted, fontSize:".78rem" }}>Yeni tanınmayan kaynak yok ✓</div>
                : unknownQ.map((u,i)=>(
                  <div key={i} className="row" style={{ padding:".7rem 1rem", borderBottom:`1px solid ${C.border}22`, transition:"background .15s" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:6 }}>
                      <span style={{ fontSize:".82rem", fontWeight:500 }}>{u.name}</span>
                      <span style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:C.muted }}>{u.count||1}x görüldü</span>
                    </div>
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                      {["A+","A","B","C","D"].map(tier=>(
                        <button key={tier} onClick={()=>{ setEditKey(u.name.toLowerCase()); setEditLabel(u.name); setEditTier(tier); }} style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", padding:".15rem .5rem", border:`1px solid ${TIER_COLORS[tier]}55`, color:TIER_COLORS[tier], background:"transparent", borderRadius:2, cursor:"pointer" }}>{tier}</button>
                      ))}
                      <button onClick={()=>setUnknownQ(prev=>prev.filter(x=>x.name!==u.name))} style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", padding:".15rem .5rem", border:`1px solid ${C.border}`, color:C.muted, background:"transparent", borderRadius:2, cursor:"pointer", marginLeft:"auto" }}>yoksay</button>
                    </div>
                  </div>
                ))
              }
            </div>

            {/* Ekle / güncelle formu */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              <div style={{ border:`1px solid ${C.border}` }}>
                <div style={{ padding:".7rem 1rem", borderBottom:`1px solid ${C.border}`, fontFamily:"IBM Plex Mono", fontSize:".6rem", letterSpacing:".12em", color:C.muted, textTransform:"uppercase" }}>Kaynak Ekle / Güncelle</div>
                <div style={{ padding:"1rem" }}>
                  <div style={{ marginBottom:10 }}>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:C.muted, marginBottom:5 }}>Eşleşme Anahtarı (küçük harf)</div>
                    <input value={editKey} onChange={e=>setEditKey(e.target.value)} placeholder="örn: daily mail" style={{ width:"100%", background:C.bg, border:`1px solid ${C.border}`, color:C.text, padding:".45rem .7rem", fontSize:".8rem", borderRadius:2 }}/>
                  </div>
                  <div style={{ marginBottom:10 }}>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:C.muted, marginBottom:5 }}>Görünen Ad</div>
                    <input value={editLabel} onChange={e=>setEditLabel(e.target.value)} placeholder="örn: Daily Mail" style={{ width:"100%", background:C.bg, border:`1px solid ${C.border}`, color:C.text, padding:".45rem .7rem", fontSize:".8rem", borderRadius:2 }}/>
                  </div>
                  <div style={{ marginBottom:14 }}>
                    <div style={{ fontFamily:"IBM Plex Mono", fontSize:".58rem", color:C.muted, marginBottom:5 }}>Kalite Seviyesi</div>
                    <div style={{ display:"flex", gap:6 }}>
                      {["A+","A","B","C","D"].map(tier=>(
                        <button key={tier} onClick={()=>setEditTier(tier)} style={{ flex:1, fontFamily:"IBM Plex Mono", fontSize:".65rem", padding:".4rem 0", border:`1px solid ${editTier===tier?TIER_COLORS[tier]:C.border}`, color:editTier===tier?TIER_COLORS[tier]:C.muted, background:editTier===tier?`${TIER_COLORS[tier]}18`:"transparent", borderRadius:2, cursor:"pointer" }}>{tier}</button>
                      ))}
                    </div>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <button onClick={handleSave} style={{ flex:1, background:C.accent, color:C.bg, border:"none", padding:".5rem", fontFamily:"IBM Plex Mono", fontSize:".65rem", letterSpacing:".08em", borderRadius:2, cursor:"pointer", fontWeight:500 }}>KAYDET</button>
                    {saveMsg && <span style={{ fontFamily:"IBM Plex Mono", fontSize:".65rem", color:C.green }}>{saveMsg}</span>}
                  </div>
                  <div style={{ fontFamily:"IBM Plex Mono", fontSize:".57rem", color:C.muted, marginTop:8, lineHeight:1.6, opacity:.7 }}>
                    Kısmi eşleşme: "guardian" yazarsanız "The Guardian" ve "Guardian US" için de geçerli olur.
                  </div>
                </div>
              </div>

              {Object.keys(customDB).length>0 && (
                <div style={{ border:`1px solid ${C.border}` }}>
                  <div style={{ padding:".7rem 1rem", borderBottom:`1px solid ${C.border}`, fontFamily:"IBM Plex Mono", fontSize:".6rem", letterSpacing:".12em", color:C.muted, textTransform:"uppercase" }}>Özel Kaynaklar ({Object.keys(customDB).length})</div>
                  {Object.entries(customDB).map(([key,val])=>(
                    <div key={key} className="row" style={{ padding:".55rem 1rem", borderBottom:`1px solid ${C.border}22`, display:"flex", alignItems:"center", justifyContent:"space-between", transition:"background .15s" }}>
                      <div><div style={{ fontSize:".8rem", fontWeight:500 }}>{val.label}</div><div style={{ fontFamily:"IBM Plex Mono", fontSize:".55rem", color:C.muted, marginTop:2 }}>"{key}"</div></div>
                      <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                        <span style={{ fontFamily:"IBM Plex Mono", fontSize:".6rem", color:TIER_COLORS[val.tier], background:`${TIER_COLORS[val.tier]}18`, padding:".06rem .32rem" }}>{val.tier}</span>
                        <button onClick={()=>{setEditKey(key);setEditLabel(val.label);setEditTier(val.tier);}} style={{ background:"transparent", border:`1px solid ${C.border}`, color:C.muted, padding:".15rem .4rem", fontFamily:"IBM Plex Mono", fontSize:".55rem", borderRadius:2, cursor:"pointer" }}>düzenle</button>
                        <button onClick={()=>{const d={...customDB};delete d[key];setCustomDB(d);setCache({});}} style={{ background:"transparent", border:`1px solid ${C.red}44`, color:C.red, padding:".15rem .4rem", fontFamily:"IBM Plex Mono", fontSize:".55rem", borderRadius:2, cursor:"pointer" }}>sil</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
