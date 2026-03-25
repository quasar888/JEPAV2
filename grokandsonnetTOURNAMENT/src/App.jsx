import { useState, useEffect, useCallback, useRef } from "react";

// ═══════════════════════════════════════════════════════════════
// UNIVERSAL STORAGE — works everywhere, persists across restarts
//   1. window.storage (Claude artifact)
//   2. localStorage   (Vite/npm/APK — survives server restart)
//   3. in-memory       (fallback if both fail)
// ═══════════════════════════════════════════════════════════════

const STORAGE_KEY = "jepabots-save-v3";
const _memoryStore = {};

const Storage = {
  async get(key) {
    // Try Claude's persistent storage first
    if (typeof window !== "undefined" && window.storage?.get) {
      try { const r = await window.storage.get(key); if (r) return r.value; } catch {}
    }
    // Fallback: localStorage (survives npm restart, page refresh, etc.)
    try { const v = localStorage.getItem(key); if (v !== null) return v; } catch {}
    // Fallback: memory
    return _memoryStore[key] || null;
  },
  async set(key, value) {
    _memoryStore[key] = value; // always cache in memory
    // Try Claude storage
    if (typeof window !== "undefined" && window.storage?.set) {
      try { await window.storage.set(key, value); return; } catch {}
    }
    // Fallback: localStorage
    try { localStorage.setItem(key, value); } catch {}
  },
};

// ═══════════════════════════════════════════════════════════════
// NEURAL NETWORK ENGINE
// ═══════════════════════════════════════════════════════════════

const LAYERS = [6, 12, 8, 6, 4, 1];
const LR = 0.08;

function sigmoid(x) { return 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, x)))); }
function relu(x) { return Math.max(0, x); }

function initWeights() {
  const w = [];
  for (let l = 0; l < LAYERS.length - 1; l++) {
    const lw = [];
    for (let i = 0; i < LAYERS[l]; i++) {
      const nw = [];
      for (let j = 0; j < LAYERS[l + 1]; j++) nw.push(((Math.random() - 0.5) * 2) * Math.sqrt(2 / LAYERS[l]));
      lw.push(nw);
    }
    w.push(lw);
  }
  return w;
}

function forward(inputs, weights) {
  const act = [inputs]; let cur = inputs;
  for (let l = 0; l < weights.length; l++) {
    const nxt = [];
    for (let j = 0; j < LAYERS[l + 1]; j++) {
      let s = 0; for (let i = 0; i < cur.length; i++) s += cur[i] * (weights[l]?.[i]?.[j] || 0);
      nxt.push(l === weights.length - 1 ? sigmoid(s) : relu(s));
    }
    act.push(nxt); cur = nxt;
  }
  return act;
}

// Utility to evaluate expressions safely (for demo purposes)
const evaluateExpression = (expr) => {
  try {
    // Basic check for allowed characters (digits, operators, parentheses, and '4')
    if (!/^[0-9+\-*/()4.\s]+$/.test(expr)) throw new Error('Invalid characters');
    // Use Function constructor to evaluate (safer than eval)
    const result = new Function('return (' + expr + ')')();
    return isNaN(result) ? null : result;
  } catch {
    return null;
  }
};

const FourFoursGame = ({ cultureProtocol }) => {
  const [target, setTarget] = useState(0);        // number to reach
  const [expression, setExpression] = useState(''); // user's expression using four 4s
  const [message, setMessage] = useState('');
  const [score, setScore] = useState(0);

  const checkSolution = () => {
    // Count the number of '4's in the expression
    const fourCount = (expression.match(/4/g) || []).length;
    if (fourCount !== 4) {
      setMessage(`You must use exactly four 4s. Currently using ${fourCount}.`);
      return;
    }

    const result = evaluateExpression(expression);
    if (result === null) {
      setMessage('Invalid expression. Use numbers, + - * / ( ) and only four 4s.');
      return;
    }

    if (Math.abs(result - target) < 1e-6) {
      // Correct solution
      const points = cultureProtocol.scoring(target);
      setScore(prev => prev + points);
      setMessage(`Correct! +${points} point(s). Next target!`);
      // Generate a new target (0-100 for variety)
      setTarget(Math.floor(Math.random() * 101));
      setExpression('');
    } else {
      setMessage(`Expression evaluates to ${result}, not ${target}. Try again.`);
    }
  };

  return (
    <div style={{ border: '1px solid #ccc', padding: '20px', margin: '10px' }}>
      <h3>🎮 Four Fours Game – Cultural Protocol: {cultureProtocol.name}</h3>
      <p>Use exactly four 4s and arithmetic operations to make the number:</p>
      <h2>{target}</h2>
      <input
        type="text"
        value={expression}
        onChange={(e) => setExpression(e.target.value)}
        placeholder="e.g., 4+4+4+4"
        style={{ width: '300px', padding: '8px' }}
      />
      <button onClick={checkSolution} style={{ marginLeft: '10px' }}>
        Submit
      </button>
      <p>{message}</p>
      <p>🏆 Score: {score}</p>
    </div>
  );
};

// Main component
const App = () => {
  // CULTURE PROTOCOL VARIABLE – defines the rules, scoring, and cultural theme
  const [cultureProtocol, setCultureProtocol] = useState({
    name: 'Mathematical Zen',
    scoring: (target) => {
      // Scoring depends on target difficulty: higher target = more points
      return target === 0 ? 5 : Math.floor(Math.abs(target) / 10) + 1;
    },
    description: 'Harmonise with numbers through pure arithmetic.'
  });

  // Optional: change protocol dynamically
  const changeProtocol = () => {
    setCultureProtocol({
      name: 'Chaos Cult',
      scoring: (target) => target === 42 ? 100 : 1, // quirky rule
      description: 'Embrace the chaos – special reward for 42!'
    });
  };

  return (
    <div>
      <h1>JEPA Tournament – Four Fours Game</h1>
      <p>Current Culture Protocol: <strong>{cultureProtocol.name}</strong></p>
      <p>{cultureProtocol.description}</p>
      <button onClick={changeProtocol}>Switch Cultural Protocol</button>
      <FourFoursGame cultureProtocol={cultureProtocol} />
    </div>
  );
};


function rlUpdate(weights, act, reward) {
  const nw = JSON.parse(JSON.stringify(weights));
  for (let l = nw.length - 1; l >= 0; l--)
    for (let i = 0; i < (nw[l]?.length || 0); i++)
      for (let j = 0; j < (nw[l][i]?.length || 0); j++) {
        nw[l][i][j] += LR * reward * (act[l]?.[i] || 0) * (act[l + 1]?.[j] || 0) * (1 - (act[l + 1]?.[j] || 0)) + (Math.random() - 0.5) * 0.01;
        nw[l][i][j] = Math.max(-3, Math.min(3, nw[l][i][j]));
      }
  return nw;
}

// ═══════════════════════════════════════════════════════════════
// GAME DATA
// ═══════════════════════════════════════════════════════════════

const BOTS = [
  { id: "philo", name: "PhiloBot", emoji: "🧠", color: "#ff6ec7", spec: "Philosophy & Logic", stats: [0.9, 0.4, 0.7, 0.8, 0.3, 0.6] },
  { id: "poet", name: "PoetBot", emoji: "✨", color: "#ffd700", spec: "Poetry & Creativity", stats: [0.5, 0.9, 0.6, 0.4, 0.8, 0.7] },
  { id: "gamer", name: "GamerBot", emoji: "🔥", color: "#ff4500", spec: "Strategy & Speed", stats: [0.6, 0.5, 0.9, 0.7, 0.6, 0.8] },
  { id: "coder", name: "CoderBot", emoji: "⚡", color: "#00ffcc", spec: "Code & Algorithms", stats: [0.8, 0.3, 0.8, 0.9, 0.5, 0.4] },
  { id: "chef", name: "ChefBot", emoji: "🍳", color: "#ff9f43", spec: "Cooking & Combos", stats: [0.4, 0.7, 0.5, 0.3, 0.9, 0.8] },
  { id: "music", name: "MusicBot", emoji: "🎵", color: "#a29bfe", spec: "Rhythm & Harmony", stats: [0.5, 0.8, 0.4, 0.6, 0.7, 0.9] },
];

const STATS = ["INT", "CRE", "SPD", "LOG", "STR", "CHR"];
const VERBS = ["outsmarts","demolishes","outwits","overpowers","schools","tricks","bamboozles","annihilates","confuses","dazzles","counters","traps","surprises","outmaneuvers","dominates"];
const ATKS = ["Quantum Paradox","Syntax Smash","Pixel Punch","Logic Bomb","Rhyme Storm","Data Drain","Flame Surge","Frost Byte","Beat Drop","Chef's Kiss","Mind Melt","Code Injection","Verse Blast","Power Surge","Glitch Strike","Neon Slash"];
const CRT = `repeating-linear-gradient(0deg,rgba(0,0,0,0.15) 0px,rgba(0,0,0,0.15) 1px,transparent 1px,transparent 3px)`;
const pick = a => a[Math.floor(Math.random() * a.length)];

function makeDefaults() {
  const profiles = {}, weights = {};
  BOTS.forEach(b => {
    profiles[b.id] = { w: 0, l: 0, total: 0, tourn: 0, wrH: [0.5], elo: 1000, streak: 0, best: 0 };
    weights[b.id] = initWeights();
  });
  return { profiles, weights, history: [], games: 0, created: new Date().toISOString() };
}

async function loadSave() {
  try {
    const raw = await Storage.get(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      const def = makeDefaults();
      BOTS.forEach(b => { if (!d.profiles[b.id]) d.profiles[b.id] = def.profiles[b.id]; if (!d.weights[b.id]) d.weights[b.id] = def.weights[b.id]; });
      return d;
    }
  } catch (e) { console.error("Load failed:", e); }
  return makeDefaults();
}

async function writeSave(d) {
  try { await Storage.set(STORAGE_KEY, JSON.stringify(d)); return true; } catch (e) { console.error("Save failed:", e); return false; }
}

// ═══════════════════════════════════════════════════════════════
// NN VISUALIZATION
// ═══════════════════════════════════════════════════════════════

function NNViz({ weights, activations, training, name, color }) {
  const cvs = useRef(null), anim = useRef(null), pulse = useRef(0);
  useEffect(() => {
    const c = cvs.current; if (!c) return;
    const ctx = c.getContext("2d"), W = c.width, H = c.height;
    function draw() {
      pulse.current += 0.03; ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(0,255,204,0.04)"; ctx.lineWidth = 0.5;
      for (let x = 0; x < W; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const lx = LAYERS.map((_, i) => 50 + (i / (LAYERS.length - 1)) * (W - 100));
      const nodes = [];
      LAYERS.forEach((sz, li) => { const p = [], tH = sz * 28, sY = (H - tH) / 2 + 14; for (let n = 0; n < sz; n++) p.push({ x: lx[li], y: sY + n * 28 }); nodes.push(p); });
      for (let l = 0; l < LAYERS.length - 1; l++) for (let i = 0; i < LAYERS[l]; i++) for (let j = 0; j < LAYERS[l + 1]; j++) {
        const w = weights?.[l]?.[i]?.[j] || 0, aw = Math.abs(w), f = nodes[l][i], t = nodes[l + 1][j];
        const sig = (activations?.[l]?.[i] || 0) * (activations?.[l + 1]?.[j] || 0);
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(t.x, t.y);
        if (training && sig > 0.1) { const p2 = Math.sin(pulse.current * 3 + l + i * 0.5) * 0.5 + 0.5; ctx.strokeStyle = w > 0 ? `rgba(0,255,204,${Math.min(0.8, aw * 0.4 * p2 + sig * 0.3)})` : `rgba(255,110,199,${Math.min(0.8, aw * 0.4 * p2 + sig * 0.3)})`; ctx.lineWidth = Math.max(0.5, aw * 2 * p2); }
        else { ctx.strokeStyle = w > 0 ? `rgba(0,255,204,${Math.min(0.5, aw * 0.3)})` : `rgba(255,110,199,${Math.min(0.5, aw * 0.3)})`; ctx.lineWidth = Math.max(0.3, aw * 1.2); }
        ctx.stroke();
      }
      if (training) for (let l = 0; l < LAYERS.length - 1; l++) for (let i = 0; i < Math.min(LAYERS[l], 4); i++) for (let j = 0; j < Math.min(LAYERS[l + 1], 3); j++) {
        const w2 = Math.abs(weights?.[l]?.[i]?.[j] || 0); if (w2 < 0.3) continue;
        const f = nodes[l][i], t = nodes[l + 1][j], tt = ((pulse.current * 2 + l * 1.5 + i * 0.7 + j * 0.3) % 1);
        ctx.beginPath(); ctx.arc(f.x + (t.x - f.x) * tt, f.y + (t.y - f.y) * tt, 2, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,215,0,${w2 * 0.7})`; ctx.fill();
      }
      const lbl = ["INPUT", "HIDDEN 1", "HIDDEN 2", "HIDDEN 3", "HIDDEN 4", "OUTPUT"];
      LAYERS.forEach((sz, li) => {
        ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.fillText(lbl[li], lx[li], 14);
        for (let n = 0; n < sz; n++) {
          const p = nodes[li][n], a = activations?.[li]?.[n] || 0, r = 7 + a * 5;
          const gc = li === 0 ? color || "#00ffcc" : li === LAYERS.length - 1 ? "#ffd700" : "#00ffcc";
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.5);
          g.addColorStop(0, `${gc}${Math.round(a * 80).toString(16).padStart(2, '0')}`); g.addColorStop(1, "transparent");
          ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.5, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = "rgba(13,13,26,0.9)"; ctx.fill();
          ctx.strokeStyle = li === 0 ? (color || "#00ffcc") : li === LAYERS.length - 1 ? "#ffd700" : `rgba(0,255,204,${0.3 + a * 0.7})`; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.beginPath(); ctx.arc(p.x, p.y, r * a, 0, Math.PI * 2); ctx.fillStyle = li === LAYERS.length - 1 ? `rgba(255,215,0,${a})` : `rgba(0,255,204,${a * 0.7})`; ctx.fill();
          if (li === 0 && STATS[n]) { ctx.fillStyle = color || "#ff6ec7"; ctx.font = "bold 7px monospace"; ctx.textAlign = "right"; ctx.fillText(STATS[n], p.x - 14, p.y + 3); }
          if (li === LAYERS.length - 1) { ctx.fillStyle = "#ffd700"; ctx.font = "bold 8px monospace"; ctx.textAlign = "left"; ctx.fillText(`${(a * 100).toFixed(0)}%`, p.x + 14, p.y + 3); }
        }
      });
      ctx.fillStyle = color || "#ffd700"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center"; ctx.fillText(`${name || "BOT"} NEURAL NETWORK`, W / 2, H - 8);
      anim.current = requestAnimationFrame(draw);
    }
    draw(); return () => cancelAnimationFrame(anim.current);
  }, [weights, activations, training, name, color]);
  return <canvas ref={cvs} width={460} height={360} style={{ width: "100%", height: "auto", display: "block" }} />;
}

function WRChart({ history, color }) {
  if (!history || history.length < 2) return null;
  const W = 460, H = 100, mx = Math.max(...history, 1);
  const pts = history.map((v, i) => ({ x: 10 + (i / (history.length - 1)) * (W - 20), y: H - 10 - ((v / mx) * (H - 25)) }));
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const cid = (color || "#fff").replace("#", "");
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: 80, display: "block", marginTop: 8 }}>
    <defs><linearGradient id={`g-${cid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0.02" /></linearGradient></defs>
    {[0.25, 0.5, 0.75].map(p => <line key={p} x1={10} y1={H - 10 - p * (H - 25)} x2={W - 10} y2={H - 10 - p * (H - 25)} stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />)}
    <path d={d + ` L ${pts[pts.length - 1].x} ${H - 10} L ${pts[0].x} ${H - 10} Z`} fill={`url(#g-${cid})`} />
    <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="3" fill={color}><animate attributeName="r" values="3;5;3" dur="1.5s" repeatCount="indefinite" /></circle>
    <text x={10} y={10} fill="rgba(255,255,255,0.4)" fontSize="7" fontFamily="monospace">WIN RATE OVER TIME</text>
  </svg>;
}

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════

export default function JepaBotsPlayground() {
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState("");
  const [screen, setScreen] = useState("title");
  const [selBots, setSelBots] = useState([]);
  const [wins, setWins] = useState({});
  const [bLog, setBLog] = useState([]);
  const [phase, setPhase] = useState("idle");
  const [curAtk, setCurAtk] = useState("");
  const [hp, setHp] = useState([100, 100]);
  const [flicker, setFlicker] = useState(true);
  const [matchups, setMatchups] = useState([]);
  const [curM, setCurM] = useState(0);
  const [tab, setTab] = useState("tournament");

  const [bW, setBW] = useState({});
  const [bAct, setBAct] = useState({});
  const [bP, setBP] = useState({});
  const [hist, setHist] = useState([]);
  const [totalG, setTotalG] = useState(0);
  const [tBot, setTBot] = useState(null);
  const [isTr, setIsTr] = useState(false);
  const [rlEp, setRlEp] = useState(0);
  const [nnBot, setNnBot] = useState(null);

  // Refs for async battle access
  const R = useRef({ wins: {}, log: [], profiles: {}, weights: {}, hist: [], total: 0 });
  useEffect(() => { R.current.wins = wins; }, [wins]);
  useEffect(() => { R.current.log = bLog; }, [bLog]);
  useEffect(() => { R.current.profiles = bP; }, [bP]);
  useEffect(() => { R.current.weights = bW; }, [bW]);
  useEffect(() => { R.current.hist = hist; }, [hist]);
  useEffect(() => { R.current.total = totalG; }, [totalG]);

  // ── SAVE: writes full snapshot ──
  const doSave = useCallback(async () => {
    const ok = await writeSave({ profiles: R.current.profiles, weights: R.current.weights, history: R.current.hist, games: R.current.total, saved: new Date().toISOString() });
    setSaveStatus(ok ? "💾" : "⚠️");
    setTimeout(() => setSaveStatus(""), 2000);
    return ok;
  }, []);

  // ── Debounced auto-save ──
  const stRef = useRef(null);
  const autoSave = useCallback(() => { if (stRef.current) clearTimeout(stRef.current); stRef.current = setTimeout(() => doSave(), 600); }, [doSave]);
  useEffect(() => { if (!loading) autoSave(); }, [bP, bW, hist, totalG, loading, autoSave]);

  // ── LOAD ──
  useEffect(() => {
    (async () => {
      const d = await loadSave();
      setBP(d.profiles); setBW(d.weights); setHist(d.history || []); setTotalG(d.games || 0);
      R.current = { wins: {}, log: [], profiles: d.profiles, weights: d.weights, hist: d.history || [], total: d.games || 0 };
      setLoading(false);
    })();
  }, []);

  // CRT flicker
  useEffect(() => { const iv = setInterval(() => { if (Math.random() > 0.97) { setFlicker(false); setTimeout(() => setFlicker(true), 60); } }, 200); return () => clearInterval(iv); }, []);

  // NN helpers
  const nnScore = useCallback((bId, oId) => {
    const b = BOTS.find(x => x.id === bId), o = BOTS.find(x => x.id === oId);
    if (!b || !o) return { score: 0.5, act: [] };
    const inp = b.stats.map((s, i) => s - (o.stats[i] || 0) + 0.5);
    const act = forward(inp, R.current.weights[bId] || initWeights());
    return { score: act[act.length - 1][0], act };
  }, []);

  const genMatchups = useCallback(bots => {
    const p = []; for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) p.push([bots[i], bots[j]]);
    return p.sort(() => Math.random() - 0.5);
  }, []);

  const toggle = b => setSelBots(p => p.find(x => x.id === b.id) ? p.filter(x => x.id !== b.id) : p.length < 4 ? [...p, b] : p);

  // ═══════════════════════════════════════════════════════════════
  // BATTLE ENGINE
  // ═══════════════════════════════════════════════════════════════

  const startTourn = () => {
    if (selBots.length < 2) return;
    const m = genMatchups(selBots); setMatchups(m); setCurM(0);
    const iw = {}; selBots.forEach(b => iw[b.id] = 0); setWins(iw); R.current.wins = iw;
    setBLog([]); R.current.log = [];
    go(m, 0);
  };

  const go = (m, idx) => { setHp([100, 100]); setPhase("idle"); setCurAtk(""); setScreen("battle"); setTab("tournament"); runFight(m[idx][0], m[idx][1], m, idx); };

  const runFight = async (b1, b2, m, mi) => {
    let h = [100, 100]; const w = ms => new Promise(r => setTimeout(r, ms));
    await w(1000);
    const n1 = nnScore(b1.id, b2.id), n2 = nnScore(b2.id, b1.id);
    setBAct(p => ({ ...p, [b1.id]: n1.act, [b2.id]: n2.act }));
    const bias1 = n1.score, bias2 = n2.score;

    while (h[0] > 0 && h[1] > 0) {
      const atk = Math.random() < (bias1 / (bias1 + bias2)) ? 0 : 1;
      const dmg = Math.floor((15 + Math.random() * 25) * (0.7 + (atk === 0 ? bias1 : bias2) * 0.6));
      setCurAtk(`${atk === 0 ? b1.name : b2.name} uses ${pick(ATKS)}!`);
      setPhase("attacking"); await w(500);
      h[1 - atk] = Math.max(0, h[1 - atk] - dmg); setHp([...h]); setPhase("hit"); await w(400); setPhase("idle"); await w(250);
    }

    const wi = h[0] > 0 ? 0 : 1, winner = wi === 0 ? b1 : b2, loser = wi === 0 ? b2 : b1, verb = pick(VERBS);
    setPhase("ko"); await w(1200);

    // RL update
    setBW(prev => {
      const wA = forward(winner.stats, prev[winner.id] || initWeights());
      const lA = forward(loser.stats, prev[loser.id] || initWeights());
      const n = { ...prev, [winner.id]: rlUpdate(prev[winner.id] || initWeights(), wA, 1.0), [loser.id]: rlUpdate(prev[loser.id] || initWeights(), lA, -0.5) };
      R.current.weights = n; return n;
    });

    // Profile + ELO
    setBP(prev => {
      const wp = { ...(prev[winner.id] || makeDefaults().profiles[winner.id]) };
      const lp = { ...(prev[loser.id] || makeDefaults().profiles[loser.id]) };
      wp.w++; wp.total++; wp.streak = Math.max(0, wp.streak || 0) + 1; wp.best = Math.max(wp.best || 0, wp.streak);
      lp.l++; lp.total++; lp.streak = Math.min(0, lp.streak || 0) - 1;
      const eW = 1 / (1 + Math.pow(10, ((lp.elo || 1000) - (wp.elo || 1000)) / 400));
      wp.elo = Math.round((wp.elo || 1000) + 32 * (1 - eW)); lp.elo = Math.round((lp.elo || 1000) + 32 * (0 - (1 - eW)));
      wp.wrH = [...(wp.wrH || []), wp.total > 0 ? wp.w / wp.total : 0.5].slice(-50);
      lp.wrH = [...(lp.wrH || []), lp.total > 0 ? lp.w / lp.total : 0.5].slice(-50);
      const n = { ...prev, [winner.id]: wp, [loser.id]: lp }; R.current.profiles = n; return n;
    });

    setWins(p => { const n = { ...p, [winner.id]: (p[winner.id] || 0) + 1 }; R.current.wins = n; return n; });
    setBLog(p => { const n = [...p, { winner, loser, verb, round: p.length + 1 }]; R.current.log = n; return n; });
    setTotalG(p => { const n = p + 1; R.current.total = n; return n; });

    await w(600);
    const nxt = mi + 1; setCurM(nxt);
    if (nxt < m.length) { setTimeout(() => go(m, nxt), 400); }
    else {
      const cw = R.current.wins;
      const sorted = [...selBots].sort((a, b) => (cw[b.id] || 0) - (cw[a.id] || 0));
      const rec = { date: new Date().toISOString(), bots: selBots.map(b => b.id), champ: sorted[0]?.id, res: R.current.log.map(l => ({ w: l.winner.id, l: l.loser.id })) };
      setHist(p => { const n = [rec, ...p].slice(0, 30); R.current.hist = n; return n; });
      setBP(p => { const n = { ...p }; selBots.forEach(b => { n[b.id] = { ...n[b.id], tourn: (n[b.id]?.tourn || 0) + 1 }; }); R.current.profiles = n; return n; });
      // Force save now
      setTimeout(() => doSave(), 100);
      setTimeout(() => setScreen("standings"), 400);
    }
  };

  // RL Training
  const trainRL = async (id) => {
    const bot = BOTS.find(b => b.id === id); if (!bot) return;
    setTBot(id); setIsTr(true); setNnBot(id); setTab("neural");
    const w = ms => new Promise(r => setTimeout(r, ms));
    for (let ep = 0; ep < 20; ep++) {
      setRlEp(ep + 1);
      const opp = BOTS[Math.floor(Math.random() * BOTS.length)];
      const inp = bot.stats.map((s, i) => s - (opp.stats[i] || 0) + 0.5);
      setBW(prev => {
        const ww = prev[id] || initWeights(); const act = forward(inp, ww);
        setBAct(p => ({ ...p, [id]: act }));
        const n = { ...prev, [id]: rlUpdate(ww, act, (Math.random() > 0.4 ? 1 : -1) * (0.5 + Math.random() * 0.5)) };
        R.current.weights = n; return n;
      });
      await w(180);
    }
    setIsTr(false); setTBot(null);
    setTimeout(() => doSave(), 200);
  };

  const resetScreen = () => { setScreen("title"); setSelBots([]); setWins({}); setBLog([]); setMatchups([]); setCurM(0); setTab("tournament"); };

  const resetAll = async () => {
    const d = makeDefaults();
    setBP(d.profiles); setBW(d.weights); setHist([]); setTotalG(0); setBAct({});
    R.current = { wins: {}, log: [], profiles: d.profiles, weights: d.weights, hist: [], total: 0 };
    await writeSave(d);
    setSaveStatus("🗑️"); setTimeout(() => setSaveStatus(""), 2000);
  };

  const getSorted = () => [...selBots].sort((a, b) => (wins[b.id] || 0) - (wins[a.id] || 0));

  // ═══════════════════════════════════════════════════════════════
  // STYLES
  // ═══════════════════════════════════════════════════════════════

  const S = {
    wr: { minHeight: "100vh", background: "#0a0a12", fontFamily: "'Press Start 2P','Courier New',monospace", color: "#e0e0e0", position: "relative", overflow: "hidden", opacity: flicker ? 1 : 0.85, transition: "opacity 0.05s" },
    sc: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: CRT, pointerEvents: "none", zIndex: 1000 },
    vi: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,0.7) 100%)", pointerEvents: "none", zIndex: 999 },
    ct: { maxWidth: 520, margin: "0 auto", padding: "12px 10px", position: "relative", zIndex: 1 },
    bx: { border: "3px solid", borderImage: "linear-gradient(135deg,#ff6ec7,#00ffcc,#ffd700,#ff4500) 1", boxShadow: "0 0 20px rgba(255,110,199,0.2),inset 0 0 30px rgba(0,0,0,0.5)", background: "linear-gradient(180deg,#0d0d1a,#111125)", padding: 16, marginBottom: 12 },
    tb: a => ({ fontFamily: "'Press Start 2P',monospace", fontSize: 7, padding: "8px 10px", background: a ? "rgba(0,255,204,0.15)" : "transparent", color: a ? "#00ffcc" : "#555", border: `1px solid ${a ? "#00ffcc" : "#333"}`, cursor: "pointer", flex: 1, textAlign: "center", textShadow: a ? "0 0 6px #00ffcc" : "none" }),
  };

  const F = () => <style>{`@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes pulse2{0%,100%{box-shadow:0 0 8px var(--c)}50%{box-shadow:0 0 20px var(--c),0 0 40px var(--c)}}
@keyframes slideIn{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@keyframes ko{0%{transform:scale(1)}50%{transform:scale(2);opacity:0.8}100%{transform:scale(1)}}
@keyframes flash{0%{opacity:1}50%{opacity:0.3}100%{opacity:1}}
@keyframes confetti{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(100vh) rotate(720deg);opacity:0}}
@keyframes champG{0%,100%{box-shadow:0 0 15px var(--cc)}50%{box-shadow:0 0 30px var(--cc),0 0 50px var(--cc)}}
@keyframes trophy{0%{transform:rotate(-5deg) scale(1)}50%{transform:rotate(5deg) scale(1.15)}100%{transform:rotate(-5deg) scale(1)}}
@keyframes loadP{0%,100%{opacity:0.4}50%{opacity:1}}*{scrollbar-width:thin;scrollbar-color:#333 #0a0a12}`}</style>;

  const Nav = () => <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
    {[["tournament", "⚔️ FIGHT"], ["neural", "🧠 NN"], ["profiles", "📊 BOTS"], ["history", "📜 LOG"]].map(([k, l]) => <button key={k} onClick={() => setTab(k)} style={S.tb(tab === k)}>{l}</button>)}
  </div>;

  // Save indicator
  const SaveBadge = () => saveStatus ? <div style={{ position: "fixed", top: 8, right: 8, fontFamily: "'Press Start 2P',monospace", fontSize: 10, zIndex: 1001, animation: "blink 0.5s" }}>{saveStatus}</div> : null;

  // ═══ LOADING ═══
  if (loading) return (
    <div style={{ ...S.wr, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <div style={S.sc} /><div style={S.vi} /><F />
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, animation: "float 2s ease-in-out infinite", marginBottom: 16 }}>🤖</div>
        <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, color: "#00ffcc", animation: "loadP 1.5s infinite", textShadow: "0 0 10px #00ffcc" }}>LOADING SAVE DATA...</div>
        <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#444", marginTop: 12 }}>RESTORING NEURAL NETWORKS + PROFILES</div>
      </div>
    </div>
  );

  // ═══ TITLE ═══
  if (screen === "title") {
    const has = Object.values(bP).some(p => p?.total > 0);
    return (
      <div style={S.wr}><div style={S.sc} /><div style={S.vi} /><F /><SaveBadge />
        <div style={{ ...S.ct, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", zIndex: 0 }}>
            {Array.from({ length: 50 }).map((_, i) => <div key={i} style={{ position: "absolute", width: i % 3 === 0 ? 3 : 2, height: i % 3 === 0 ? 3 : 2, background: ["#ff6ec7", "#00ffcc", "#ffd700", "#a29bfe", "#ff4500"][i % 5], left: `${(i * 17.3) % 100}%`, top: `${(i * 23.7) % 100}%`, opacity: 0.3 + (i % 4) * 0.2, animation: `blink ${2 + (i % 3)}s ${i * 0.2}s infinite` }} />)}
          </div>
          <div style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 8, animation: "float 3s ease-in-out infinite" }}>🤖</div>
            <h1 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: "clamp(18px,5vw,28px)", background: "linear-gradient(90deg,#ff6ec7,#ffd700,#00ffcc,#ff4500)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: 2, lineHeight: 1.6, marginBottom: 4 }}>JEPABOTS</h1>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: "clamp(8px,2vw,12px)", color: "#ffd700", textShadow: "0 0 8px rgba(255,215,0,0.5)", letterSpacing: 4, marginBottom: 6 }}>PLAYGROUND</div>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: "#00ffcc", textShadow: "0 0 6px rgba(0,255,204,0.4)", letterSpacing: 2, marginBottom: 8 }}>DEEP RL NEURAL NETWORK EDITION</div>
            {has && <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#666", marginBottom: 24, lineHeight: 2 }}>💾 {totalG} BATTLES • {hist.length} TOURNAMENTS • DATA PERSISTED</div>}
            <div style={{ marginBottom: 32 }}>{BOTS.slice(0, 3).map((b, i) => <span key={b.id} style={{ display: "inline-block", fontSize: 28, margin: "0 6px", animation: `float ${2 + i * 0.5}s ${i * 0.3}s ease-in-out infinite` }}>{b.emoji}</span>)}</div>
            <button onClick={() => { setScreen("select"); setTab("tournament"); }} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 13, background: "transparent", color: "#00ffcc", border: "2px solid #00ffcc", padding: "12px 28px", cursor: "pointer", animation: "blink 1.5s infinite", textShadow: "0 0 10px #00ffcc", boxShadow: "0 0 15px rgba(0,255,204,0.3)", letterSpacing: 2 }}>▶ {has ? "CONTINUE" : "START"}</button>
            {has && <div style={{ marginTop: 16, display: "flex", gap: 8, justifyContent: "center" }}>
              <button onClick={() => { setScreen("select"); setTab("neural"); }} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, background: "transparent", color: "#ff6ec7", border: "1px solid #ff6ec7", padding: "7px 12px", cursor: "pointer" }}>🧠 NEURAL NETS</button>
              <button onClick={() => { setScreen("select"); setTab("profiles"); }} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, background: "transparent", color: "#ffd700", border: "1px solid #ffd700", padding: "7px 12px", cursor: "pointer" }}>📊 PROFILES</button>
            </div>}
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: "#555", marginTop: 30 }}>© 2026 JEPA ARCADE</div>
          </div>
        </div>
      </div>
    );
  }

  // ═══ HUB ═══
  if (screen === "select") return (
    <div style={S.wr}><div style={S.sc} /><div style={S.vi} /><F /><SaveBadge />
      <div style={S.ct}><Nav />

        {tab === "tournament" && <>
          <div style={S.bx}>
            <h2 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 12, textAlign: "center", color: "#ffd700", textShadow: "0 0 10px rgba(255,215,0,0.5)", marginBottom: 4 }}>⚔️ SELECT FIGHTERS</h2>
            <p style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 7, color: "#888", marginBottom: 16 }}>CHOOSE 2-4 BOTS • NN-POWERED</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {BOTS.map((b, i) => { const sel = selBots.find(x => x.id === b.id); const p = bP[b.id] || {};
                return <button key={b.id} onClick={() => toggle(b)} style={{ "--c": b.color, fontFamily: "'Press Start 2P',monospace", background: sel ? `linear-gradient(135deg,${b.color}22,${b.color}11)` : "rgba(255,255,255,0.03)", border: `2px solid ${sel ? b.color : "#333"}`, borderRadius: 0, padding: "10px 6px", cursor: "pointer", textAlign: "center", animation: sel ? "pulse2 2s infinite" : `slideIn 0.3s ${i * 0.06}s both`, color: "#e0e0e0" }}>
                  <div style={{ fontSize: 24, marginBottom: 4 }}>{b.emoji}</div>
                  <div style={{ fontSize: 8, color: b.color, marginBottom: 2 }}>{b.name}</div>
                  <div style={{ fontSize: 6, color: "#666", marginBottom: 3 }}>{b.spec}</div>
                  <div style={{ fontSize: 6, color: "#444" }}>ELO {p.elo || 1000} • {p.w || 0}W/{p.l || 0}L</div>
                  {sel && <div style={{ fontSize: 6, color: "#00ffcc", marginTop: 4, textShadow: "0 0 5px #00ffcc" }}>✓ READY</div>}
                </button>; })}
            </div>
          </div>
          <button onClick={startTourn} disabled={selBots.length < 2} style={{ fontFamily: "'Press Start 2P',monospace", width: "100%", padding: 14, fontSize: 11, background: selBots.length >= 2 ? "linear-gradient(90deg,#ff6ec7,#ff4500)" : "#222", color: selBots.length >= 2 ? "#fff" : "#555", border: "none", cursor: selBots.length >= 2 ? "pointer" : "default", boxShadow: selBots.length >= 2 ? "0 0 20px rgba(255,110,199,0.4)" : "none", letterSpacing: 2 }}>🏟️ FIGHT! ({selBots.length}/4)</button>
        </>}

        {tab === "neural" && <div style={S.bx}>
          <h2 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, textAlign: "center", color: "#00ffcc", marginBottom: 4 }}>🧠 DEEP MLP NETWORK</h2>
          <p style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 6, color: "#666", marginBottom: 12 }}>{LAYERS.join(" → ")} • SELECT BOT</p>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center", marginBottom: 12 }}>
            {BOTS.map(b => <button key={b.id} onClick={() => setNnBot(b.id)} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, padding: "6px 8px", background: nnBot === b.id ? `${b.color}22` : "transparent", border: `1px solid ${nnBot === b.id ? b.color : "#333"}`, color: nnBot === b.id ? b.color : "#666", cursor: "pointer" }}>{b.emoji} {b.name.slice(0, 5)}</button>)}
          </div>
          {nnBot && (() => { const bot = BOTS.find(b => b.id === nnBot); const p = bP[nnBot] || {};
            const act = bAct[nnBot] || forward(bot.stats, bW[nnBot] || initWeights());
            return <div>
              <NNViz weights={bW[nnBot] || initWeights()} activations={act} training={isTr && tBot === nnBot} name={bot.name} color={bot.color} />
              <div style={{ display: "flex", gap: 6, marginTop: 10, justifyContent: "center", flexWrap: "wrap" }}>
                {bot.stats.map((v, i) => <div key={i} style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: bot.color, marginBottom: 2 }}>{STATS[i]}</div>
                  <div style={{ width: 36, height: 4, background: "#1a1a2e", border: "1px solid #333" }}><div style={{ height: "100%", width: `${v * 100}%`, background: bot.color }} /></div>
                </div>)}
              </div>
              <WRChart history={p.wrH || [0.5]} color={bot.color} />
              <div style={{ textAlign: "center", marginTop: 8 }}>
                <button onClick={() => trainRL(nnBot)} disabled={isTr} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, padding: "8px 16px", background: isTr ? "#222" : "linear-gradient(90deg,#00ffcc,#00ccff)", color: isTr ? "#555" : "#0a0a12", border: "none", cursor: isTr ? "default" : "pointer" }}>
                  {isTr && tBot === nnBot ? `TRAINING... ${rlEp}/20` : "⚡ TRAIN RL (20 EPOCHS)"}
                </button>
              </div>
            </div>; })()}
          {!nnBot && <div style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 7, color: "#444", padding: 30 }}>SELECT A BOT TO INSPECT</div>}
        </div>}

        {tab === "profiles" && <div style={S.bx}>
          <h2 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, textAlign: "center", color: "#ffd700", marginBottom: 6 }}>📊 BOT PROFILES</h2>
          <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, textAlign: "center", color: "#555", marginBottom: 12 }}>💾 {totalG} BATTLES • PERSISTED ACROSS RESTARTS</div>
          {[...BOTS].sort((a, b) => (bP[b.id]?.elo || 1000) - (bP[a.id]?.elo || 1000)).map((bot, i) => { const p = bP[bot.id] || {};
            const wr = p.total > 0 ? ((p.w / p.total) * 100).toFixed(1) : "—";
            return <div key={bot.id} style={{ display: "flex", alignItems: "center", padding: "10px 8px", marginBottom: 6, background: i === 0 ? `${bot.color}08` : "rgba(255,255,255,0.02)", border: `1px solid ${i === 0 ? bot.color + "44" : "#1a1a2e"}` }}>
              <div style={{ fontSize: 6, color: "#666", width: 18, fontFamily: "'Press Start 2P',monospace" }}>#{i + 1}</div>
              <div style={{ fontSize: 22, marginRight: 8 }}>{bot.emoji}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 8, color: bot.color, marginBottom: 3 }}>{bot.name}</div>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#666", lineHeight: 1.8 }}>
                  ELO {p.elo || 1000} • WR {wr}% • {p.w || 0}W/{p.l || 0}L • {p.tourn || 0}T
                  {(p.streak || 0) > 0 && <span style={{ color: "#00ffcc" }}> 🔥{p.streak}</span>}
                  {(p.streak || 0) < -2 && <span style={{ color: "#ff4500" }}> 💀{Math.abs(p.streak)}</span>}
                  {(p.best || 0) > 2 && <span style={{ color: "#ffd700" }}> ⭐{p.best}</span>}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 14, color: bot.color }}>{p.elo || 1000}</div>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#666" }}>ELO</div>
              </div>
            </div>; })}
          <button onClick={resetAll} style={{ fontFamily: "'Press Start 2P',monospace", width: "100%", padding: 8, fontSize: 6, marginTop: 10, background: "transparent", color: "#ff4500", border: "1px solid #ff450044", cursor: "pointer" }}>🗑️ RESET ALL DATA</button>
        </div>}

        {tab === "history" && <div style={S.bx}>
          <h2 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, textAlign: "center", color: "#ffd700", marginBottom: 12 }}>📜 TOURNAMENT HISTORY</h2>
          {hist.length === 0 && <div style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 7, color: "#444", padding: 20 }}>NO TOURNAMENTS YET</div>}
          {hist.slice(0, 15).map((t, ti) => { const ch = BOTS.find(b => b.id === t.champ);
            return <div key={ti} style={{ padding: 8, marginBottom: 6, border: "1px solid #1a1a2e", background: "rgba(255,255,255,0.02)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: ch?.color || "#fff" }}>{ch?.emoji} {ch?.name} 👑</div>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#555" }}>{new Date(t.date).toLocaleDateString()}</div>
              </div>
              <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#666" }}>{t.bots.map(id => BOTS.find(b => b.id === id)?.emoji).join(" vs ")} • {t.res?.length || 0} battles</div>
            </div>; })}
        </div>}

        <button onClick={resetScreen} style={{ fontFamily: "'Press Start 2P',monospace", width: "100%", padding: 8, fontSize: 7, marginTop: 4, background: "transparent", color: "#555", border: "1px solid #333", cursor: "pointer" }}>← TITLE</button>
      </div>
    </div>
  );

  // ═══ BATTLE ═══
  if (screen === "battle" && matchups[curM]) {
    const [b1, b2] = matchups[curM];
    return (
      <div style={S.wr}><div style={S.sc} /><div style={S.vi} /><F /><SaveBadge />
        <div style={S.ct}>
          <div style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 8, color: "#ffd700", marginBottom: 8 }}>ROUND {curM + 1} / {matchups.length}</div>
          <div style={S.bx}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, position: "relative" }}>
              {[b1, b2].map((b, idx) => <div key={b.id} style={{ textAlign: "center", flex: 1, animation: phase === "hit" && hp[idx] < hp[1 - idx] ? "shake 0.3s" : "none" }}>
                <div style={{ fontSize: 42, marginBottom: 4, filter: hp[idx] <= 0 ? "grayscale(1)" : "none", opacity: hp[idx] <= 0 ? 0.4 : 1, transition: "all 0.3s" }}>{b.emoji}</div>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 8, color: b.color, marginBottom: 6, textShadow: `0 0 8px ${b.color}` }}>{b.name}</div>
                <div style={{ width: "100%", height: 10, background: "#1a1a2e", border: "1px solid #333", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${hp[idx]}%`, background: hp[idx] > 50 ? "#00ffcc" : hp[idx] > 25 ? "#ffd700" : "#ff4500", transition: "width 0.4s", boxShadow: `0 0 6px ${hp[idx] > 50 ? "#00ffcc" : hp[idx] > 25 ? "#ffd700" : "#ff4500"}` }} />
                </div>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#888", marginTop: 2 }}>HP {hp[idx]}</div>
              </div>)}
              {phase === "ko" && <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 18, color: "#ff4500", textShadow: "0 0 20px #ff4500", position: "absolute", left: "50%", top: "30%", transform: "translateX(-50%)", animation: "ko 0.8s" }}>K.O.</div>}
            </div>
            <div style={{ fontFamily: "'Press Start 2P',monospace", textAlign: "center", fontSize: 7, minHeight: 20, color: phase === "ko" ? "#ff4500" : "#ffd700", animation: phase === "attacking" ? "flash 0.4s" : "none", lineHeight: 1.6 }}>
              {phase === "ko" ? `💀 ${hp[0] <= 0 ? b1.name : b2.name} IS DOWN!` : curAtk || "⚔️ FIGHT!"}
            </div>
          </div>
          <div style={{ ...S.bx, padding: 8 }}>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#666", marginBottom: 6, textAlign: "center" }}>NN CONFIDENCE</div>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: b1.color, width: 50, textAlign: "right" }}>{b1.name.slice(0, 5)}</div>
              <div style={{ flex: 1, height: 8, background: "#1a1a2e", border: "1px solid #333", overflow: "hidden", display: "flex" }}>
                <div style={{ height: "100%", width: `${nnScore(b1.id, b2.id).score * 100}%`, background: b1.color, transition: "width 0.3s" }} />
                <div style={{ height: "100%", flex: 1, background: b2.color, opacity: 0.5 }} />
              </div>
              <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: b2.color, width: 50 }}>{b2.name.slice(0, 5)}</div>
            </div>
          </div>
          {bLog.length > 0 && <div style={{ ...S.bx, maxHeight: 80, overflow: "auto", padding: 8 }}>
            {bLog.map((l, i) => <div key={i} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#aaa", marginBottom: 2, lineHeight: 1.6 }}>
              <span style={{ color: l.winner.color }}>{l.winner.emoji} {l.winner.name}</span> {l.verb} <span style={{ color: l.loser.color }}>{l.loser.emoji} {l.loser.name}</span>
            </div>)}
          </div>}
        </div>
      </div>
    );
  }

  // ═══ STANDINGS ═══
  if (screen === "standings") {
    const sorted = getSorted(), ch = sorted[0];
    return (
      <div style={S.wr}><div style={S.sc} /><div style={S.vi} /><F /><SaveBadge />
        <div style={S.ct}>
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 2 }}>
            {Array.from({ length: 25 }).map((_, i) => <div key={i} style={{ position: "absolute", width: 5, height: 5, background: ["#ff6ec7", "#00ffcc", "#ffd700", "#ff4500", "#a29bfe"][i % 5], left: `${(i * 13.7) % 100}%`, top: -10, animation: `confetti ${2 + (i % 3)}s ${i * 0.15}s linear forwards` }} />)}
          </div>
          <div style={S.bx}>
            <h2 style={{ fontFamily: "'Press Start 2P',monospace", fontSize: "clamp(11px,3vw,15px)", textAlign: "center", color: "#ffd700", textShadow: "0 0 15px rgba(255,215,0,0.6)", marginBottom: 16, animation: "trophy 3s ease-in-out infinite" }}>🏆 FINAL STANDINGS</h2>
            {sorted.map((bot, i) => { const p = bP[bot.id] || {};
              return <div key={bot.id} style={{ "--cc": `${ch.color}66`, display: "flex", alignItems: "center", padding: "10px 8px", marginBottom: 8, background: i === 0 ? `${bot.color}10` : "rgba(255,255,255,0.02)", border: `2px solid ${i === 0 ? bot.color : "#2a2a3e"}`, animation: i === 0 ? "champG 2s ease-in-out infinite" : `slideIn 0.5s ${i * 0.15}s both`, position: "relative" }}>
                <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 9, color: i === 0 ? "#ffd700" : i === 1 ? "#c0c0c0" : "#cd7f32", width: 28, textAlign: "center" }}>#{i + 1}</div>
                <div style={{ fontSize: 26, marginRight: 8 }}>{bot.emoji}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 9, color: bot.color, marginBottom: 2 }}>{bot.name}</div>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#666" }}>ELO {p.elo || 1000}</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 18, color: bot.color, textShadow: `0 0 10px ${bot.color}` }}>{wins[bot.id] || 0}</div>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#888" }}>WINS</div>
                </div>
                {i === 0 && <div style={{ position: "absolute", top: -7, right: 8, fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: "#ffd700" }}>👑 CHAMPION</div>}
              </div>; })}
          </div>
          <div style={{ ...S.bx, padding: 10 }}>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: "#00ffcc", marginBottom: 8, textAlign: "center" }}>🧠 RL UPDATED • 💾 SAVED TO DISK</div>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 5, color: "#666", textAlign: "center", lineHeight: 2 }}>
              {sorted.map(b => { const p = bP[b.id] || {}; return <span key={b.id} style={{ marginRight: 8 }}>{b.emoji} {p.elo || 1000} {(p.streak || 0) > 0 ? "↑" : (p.streak || 0) < 0 ? "↓" : "→"}</span>; })}
            </div>
          </div>
          <div style={{ ...S.bx, padding: 10 }}>
            <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: "#ffd700", marginBottom: 6 }}>📜 HISTORY</div>
            {bLog.map((l, i) => <div key={i} style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6, color: "#aaa", marginBottom: 4, lineHeight: 1.8, paddingLeft: 6, borderLeft: `2px solid ${l.winner.color}33` }}>
              <span style={{ color: "#666" }}>R{l.round}</span> <span style={{ color: l.winner.color }}>{l.winner.emoji} {l.winner.name}</span> {l.verb} <span style={{ color: l.loser.color }}>{l.loser.emoji} {l.loser.name}</span>
            </div>)}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { setScreen("select"); setTab("neural"); setNnBot(sorted[0]?.id); }} style={{ fontFamily: "'Press Start 2P',monospace", flex: 1, padding: 12, fontSize: 8, background: "linear-gradient(90deg,#ff6ec7,#a29bfe)", color: "#fff", border: "none", cursor: "pointer" }}>🧠 VIEW NN</button>
            <button onClick={resetScreen} style={{ fontFamily: "'Press Start 2P',monospace", flex: 1, padding: 12, fontSize: 8, background: "linear-gradient(90deg,#00ffcc,#00ccff)", color: "#0a0a12", border: "none", cursor: "pointer" }}>🔄 AGAIN</button>
          </div>
        </div>
      </div>
    );
  }
  return null;
}


