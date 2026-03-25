import { useState, useEffect, useCallback, useRef } from "react";

// ═══════════════════════════════════════════════════════════════
// NEURAL NETWORK ENGINE — Real MLP with forward pass + RL
// ═══════════════════════════════════════════════════════════════

const LAYER_SIZES = [6, 12, 8, 6, 4, 1]; // Deep MLP architecture
const LEARNING_RATE = 0.08;

function randomWeight() {
  return (Math.random() - 0.5) * 2;
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, x))));
}

function relu(x) {
  return Math.max(0, x);
}

function initWeights() {
  const weights = [];
  for (let l = 0; l < LAYER_SIZES.length - 1; l++) {
    const layerW = [];
    for (let i = 0; i < LAYER_SIZES[l]; i++) {
      const neuronW = [];
      for (let j = 0; j < LAYER_SIZES[l + 1]; j++) {
        neuronW.push(randomWeight() * Math.sqrt(2 / LAYER_SIZES[l]));
      }
      layerW.push(neuronW);
    }
    weights.push(layerW);
  }
  return weights;
}

function forwardPass(inputs, weights) {
  const activations = [inputs];
  let current = inputs;
  for (let l = 0; l < weights.length; l++) {
    const next = [];
    for (let j = 0; j < LAYER_SIZES[l + 1]; j++) {
      let sum = 0;
      for (let i = 0; i < current.length; i++) {
        sum += current[i] * (weights[l]?.[i]?.[j] || 0);
      }
      next.push(l === weights.length - 1 ? sigmoid(sum) : relu(sum));
    }
    activations.push(next);
    current = next;
  }
  return activations;
}

function updateWeightsRL(weights, activations, reward) {
  const newWeights = JSON.parse(JSON.stringify(weights));
  for (let l = newWeights.length - 1; l >= 0; l--) {
    for (let i = 0; i < (newWeights[l]?.length || 0); i++) {
      for (let j = 0; j < (newWeights[l][i]?.length || 0); j++) {
        const actI = activations[l]?.[i] || 0;
        const actJ = activations[l + 1]?.[j] || 0;
        const gradient = reward * actI * actJ * (1 - actJ);
        newWeights[l][i][j] += LEARNING_RATE * gradient + (Math.random() - 0.5) * 0.01;
        newWeights[l][i][j] = Math.max(-3, Math.min(3, newWeights[l][i][j]));
      }
    }
  }
  return newWeights;
}

// ═══════════════════════════════════════════════════════════════
// BOT & GAME DATA
// ═══════════════════════════════════════════════════════════════

const BOTS = [
  { id: "philo", name: "PhiloBot", emoji: "🧠", color: "#ff6ec7", specialty: "Philosophy & Logic", catchphrase: "I think, therefore I win.", baseStats: [0.9, 0.4, 0.7, 0.8, 0.3, 0.6] },
  { id: "poet", name: "PoetBot", emoji: "✨", color: "#ffd700", specialty: "Poetry & Creativity", catchphrase: "Roses are red, your bot is dead.", baseStats: [0.5, 0.9, 0.6, 0.4, 0.8, 0.7] },
  { id: "gamer", name: "GamerBot", emoji: "🔥", color: "#ff4500", specialty: "Strategy & Speed", catchphrase: "GG no re.", baseStats: [0.6, 0.5, 0.9, 0.7, 0.6, 0.8] },
  { id: "coder", name: "CoderBot", emoji: "⚡", color: "#00ffcc", specialty: "Code & Algorithms", catchphrase: "while(alive) { fight(); }", baseStats: [0.8, 0.3, 0.8, 0.9, 0.5, 0.4] },
  { id: "chef", name: "ChefBot", emoji: "🍳", color: "#ff9f43", specialty: "Cooking & Combos", catchphrase: "Time to get roasted.", baseStats: [0.4, 0.7, 0.5, 0.3, 0.9, 0.8] },
  { id: "music", name: "MusicBot", emoji: "🎵", color: "#a29bfe", specialty: "Rhythm & Harmony", catchphrase: "Drop the beat... on you.", baseStats: [0.5, 0.8, 0.4, 0.6, 0.7, 0.9] },
];

const STAT_LABELS = ["INT", "CRE", "SPD", "LOG", "STR", "CHR"];

const BATTLE_VERBS = [
  "outsmarts", "demolishes", "outwits", "overpowers", "schools",
  "tricks", "bamboozles", "annihilates", "confuses", "dazzles",
  "counters", "traps", "surprises", "outmaneuvers", "dominates"
];

const ATTACKS = [
  "Quantum Paradox", "Syntax Smash", "Pixel Punch", "Logic Bomb",
  "Rhyme Storm", "Data Drain", "Flame Surge", "Frost Byte",
  "Beat Drop", "Chef's Kiss", "Mind Melt", "Code Injection",
  "Verse Blast", "Power Surge", "Glitch Strike", "Neon Slash"
];

const CRT_OVERLAY = `repeating-linear-gradient(0deg,rgba(0,0,0,0.15) 0px,rgba(0,0,0,0.15) 1px,transparent 1px,transparent 3px)`;

// ═══════════════════════════════════════════════════════════════
// STORAGE HELPERS
// ═══════════════════════════════════════════════════════════════

async function loadData(key, fallback) {
  try {
    const r = await window.storage.get(key);
    return r ? JSON.parse(r.value) : fallback;
  } catch {
    return fallback;
  }
}

async function saveData(key, data) {
  try {
    await window.storage.set(key, JSON.stringify(data));
  } catch (e) {
    console.error("Storage save error:", e);
  }
}

// ═══════════════════════════════════════════════════════════════
// NEURAL NETWORK VISUALIZATION COMPONENT
// ═══════════════════════════════════════════════════════════════

function NeuralNetViz({ weights, activations, isTraining, botName, botColor }) {
  const canvasRef = useRef(null);
  const animFrame = useRef(null);
  const pulseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    function draw() {
      pulseRef.current += 0.03;
      ctx.clearRect(0, 0, W, H);

      // Background grid
      ctx.strokeStyle = "rgba(0,255,204,0.04)";
      ctx.lineWidth = 0.5;
      for (let x = 0; x < W; x += 20) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += 20) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      const layers = LAYER_SIZES;
      const layerX = layers.map((_, i) => 50 + (i / (layers.length - 1)) * (W - 100));
      const nodePositions = [];

      layers.forEach((size, li) => {
        const positions = [];
        const totalH = size * 28;
        const startY = (H - totalH) / 2 + 14;
        for (let ni = 0; ni < size; ni++) {
          positions.push({ x: layerX[li], y: startY + ni * 28 });
        }
        nodePositions.push(positions);
      });

      // Draw connections
      for (let l = 0; l < layers.length - 1; l++) {
        for (let i = 0; i < layers[l]; i++) {
          for (let j = 0; j < layers[l + 1]; j++) {
            const w = weights?.[l]?.[i]?.[j] || 0;
            const absW = Math.abs(w);
            const from = nodePositions[l][i];
            const to = nodePositions[l + 1][j];
            const actFrom = activations?.[l]?.[i] || 0;
            const actTo = activations?.[l + 1]?.[j] || 0;
            const signal = actFrom * actTo;

            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);

            if (isTraining && signal > 0.1) {
              const pulse = Math.sin(pulseRef.current * 3 + l + i * 0.5) * 0.5 + 0.5;
              ctx.strokeStyle = w > 0
                ? `rgba(0,255,204,${Math.min(0.8, absW * 0.4 * pulse + signal * 0.3)})`
                : `rgba(255,110,199,${Math.min(0.8, absW * 0.4 * pulse + signal * 0.3)})`;
              ctx.lineWidth = Math.max(0.5, absW * 2 * pulse);
            } else {
              ctx.strokeStyle = w > 0
                ? `rgba(0,255,204,${Math.min(0.5, absW * 0.3)})`
                : `rgba(255,110,199,${Math.min(0.5, absW * 0.3)})`;
              ctx.lineWidth = Math.max(0.3, absW * 1.2);
            }
            ctx.stroke();
          }
        }
      }

      // Signal particles when training
      if (isTraining) {
        for (let l = 0; l < layers.length - 1; l++) {
          for (let i = 0; i < Math.min(layers[l], 4); i++) {
            for (let j = 0; j < Math.min(layers[l + 1], 3); j++) {
              const w = Math.abs(weights?.[l]?.[i]?.[j] || 0);
              if (w < 0.3) continue;
              const from = nodePositions[l][i];
              const to = nodePositions[l + 1][j];
              const t = ((pulseRef.current * 2 + l * 1.5 + i * 0.7 + j * 0.3) % 1);
              const px = from.x + (to.x - from.x) * t;
              const py = from.y + (to.y - from.y) * t;
              ctx.beginPath();
              ctx.arc(px, py, 2, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255,215,0,${w * 0.7})`;
              ctx.fill();
            }
          }
        }
      }

      // Draw nodes
      const layerLabels = ["INPUT", "HIDDEN 1", "HIDDEN 2", "HIDDEN 3", "HIDDEN 4", "OUTPUT"];
      layers.forEach((size, li) => {
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.font = "bold 7px monospace";
        ctx.textAlign = "center";
        ctx.fillText(layerLabels[li] || `L${li}`, layerX[li], 14);

        for (let ni = 0; ni < size; ni++) {
          const pos = nodePositions[li][ni];
          const act = activations?.[li]?.[ni] || 0;
          const r = 7 + act * 5;

          const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r * 2.5);
          const glowColor = li === 0 ? botColor || "#00ffcc" : li === layers.length - 1 ? "#ffd700" : "#00ffcc";
          glow.addColorStop(0, `${glowColor}${Math.round(act * 80).toString(16).padStart(2, '0')}`);
          glow.addColorStop(1, "transparent");
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(13,13,26,0.9)";
          ctx.fill();
          ctx.strokeStyle = li === 0 ? (botColor || "#00ffcc") : li === layers.length - 1 ? "#ffd700" : `rgba(0,255,204,${0.3 + act * 0.7})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * act, 0, Math.PI * 2);
          ctx.fillStyle = li === layers.length - 1 ? `rgba(255,215,0,${act})` : `rgba(0,255,204,${act * 0.7})`;
          ctx.fill();

          if (li === 0 && STAT_LABELS[ni]) {
            ctx.fillStyle = botColor || "#ff6ec7";
            ctx.font = "bold 7px monospace";
            ctx.textAlign = "right";
            ctx.fillText(STAT_LABELS[ni], pos.x - 14, pos.y + 3);
          }

          if (li === layers.length - 1) {
            ctx.fillStyle = "#ffd700";
            ctx.font = "bold 8px monospace";
            ctx.textAlign = "left";
            ctx.fillText(`${(act * 100).toFixed(0)}%`, pos.x + 14, pos.y + 3);
          }
        }
      });

      ctx.fillStyle = botColor || "#ffd700";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${botName || "BOT"} NEURAL NETWORK`, W / 2, H - 8);

      animFrame.current = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animFrame.current);
  }, [weights, activations, isTraining, botName, botColor]);

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={360}
      style={{ width: "100%", height: "auto", display: "block" }}
    />
  );
}

// ═══════════════════════════════════════════════════════════════
// RL TRAINING CHART
// ═══════════════════════════════════════════════════════════════

function TrainingChart({ history, color }) {
  if (!history || history.length < 2) return null;
  const W = 460;
  const H = 100;
  const maxVal = Math.max(...history, 1);
  const points = history.map((v, i) => ({
    x: 10 + (i / (history.length - 1)) * (W - 20),
    y: H - 10 - ((v / maxVal) * (H - 25)),
  }));

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaD = pathD + ` L ${points[points.length - 1].x} ${H - 10} L ${points[0].x} ${H - 10} Z`;
  const cid = (color || "#fff").replace("#", "");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: 80, display: "block", marginTop: 8 }}>
      <defs>
        <linearGradient id={`grad-${cid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map(p => (
        <line key={p} x1={10} y1={H - 10 - p * (H - 25)} x2={W - 10} y2={H - 10 - p * (H - 25)} stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
      ))}
      <path d={areaD} fill={`url(#grad-${cid})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {points.length > 0 && (
        <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="3" fill={color}>
          <animate attributeName="r" values="3;5;3" dur="1.5s" repeatCount="indefinite" />
        </circle>
      )}
      <text x={10} y={10} fill="rgba(255,255,255,0.4)" fontSize="7" fontFamily="monospace">WIN RATE OVER TIME</text>
    </svg>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════

export default function JepaBotsPlayground() {
  const [screen, setScreen] = useState("title");
  const [selectedBots, setSelectedBots] = useState([]);
  const [wins, setWins] = useState({});
  const [battleLog, setBattleLog] = useState([]);
  const [battlePhase, setBattlePhase] = useState("idle");
  const [currentAttack, setCurrentAttack] = useState("");
  const [hp, setHp] = useState([100, 100]);
  const [flickerOn, setFlickerOn] = useState(true);
  const [matchups, setMatchups] = useState([]);
  const [currentMatch, setCurrentMatch] = useState(0);

  // NN + RL State
  const [botWeights, setBotWeights] = useState({});
  const [botActivations, setBotActivations] = useState({});
  const [botProfiles, setBotProfiles] = useState({});
  const [tournamentHistory, setTournamentHistory] = useState([]);
  const [trainingBot, setTrainingBot] = useState(null);
  const [isTraining, setIsTraining] = useState(false);
  const [rlEpoch, setRlEpoch] = useState(0);
  const [nnViewBot, setNnViewBot] = useState(null);
  const [storageReady, setStorageReady] = useState(false);
  const [tab, setTab] = useState("tournament");

  // ─── LOAD PERSISTENT DATA ───
  useEffect(() => {
    (async () => {
      const profiles = await loadData("jepabots-profiles", null);
      const history = await loadData("jepabots-history", []);
      const savedWeights = await loadData("jepabots-weights", null);

      const defaultProfiles = {};
      const defaultWeights = {};
      BOTS.forEach(b => {
        defaultProfiles[b.id] = { totalWins: 0, totalLosses: 0, totalBattles: 0, tournaments: 0, winRateHistory: [0.5], elo: 1000, streak: 0 };
        defaultWeights[b.id] = initWeights();
      });

      setBotProfiles(profiles || defaultProfiles);
      setBotWeights(savedWeights || defaultWeights);
      setTournamentHistory(history || []);
      setStorageReady(true);
    })();
  }, []);

  // ─── SAVE ON CHANGES ───
  useEffect(() => {
    if (!storageReady) return;
    saveData("jepabots-profiles", botProfiles);
  }, [botProfiles, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    saveData("jepabots-weights", botWeights);
  }, [botWeights, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    saveData("jepabots-history", tournamentHistory);
  }, [tournamentHistory, storageReady]);

  // CRT flicker
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() > 0.97) {
        setFlickerOn(false);
        setTimeout(() => setFlickerOn(true), 50 + Math.random() * 80);
      }
    }, 200);
    return () => clearInterval(interval);
  }, []);

  // ─── NN BATTLE DECISION ───
  const nnBattleScore = useCallback((botId, opponentId) => {
    const bot = BOTS.find(b => b.id === botId);
    const opponent = BOTS.find(b => b.id === opponentId);
    if (!bot || !opponent) return { score: 0.5, activations: [] };
    const input = bot.baseStats.map((s, i) => s - (opponent.baseStats[i] || 0) + 0.5);
    const w = botWeights[botId] || initWeights();
    const act = forwardPass(input, w);
    return { score: act[act.length - 1][0], activations: act };
  }, [botWeights]);

  const generateMatchups = useCallback((bots) => {
    const pairs = [];
    for (let i = 0; i < bots.length; i++) {
      for (let j = i + 1; j < bots.length; j++) {
        pairs.push([bots[i], bots[j]]);
      }
    }
    return pairs.sort(() => Math.random() - 0.5);
  }, []);

  const toggleBot = (bot) => {
    setSelectedBots(prev =>
      prev.find(b => b.id === bot.id)
        ? prev.filter(b => b.id !== bot.id)
        : prev.length < 4 ? [...prev, bot] : prev
    );
  };

  const winsRef = useRef(wins);
  useEffect(() => { winsRef.current = wins; }, [wins]);
  const battleLogRef = useRef(battleLog);
  useEffect(() => { battleLogRef.current = battleLog; }, [battleLog]);

  const startTournament = () => {
    if (selectedBots.length < 2) return;
    const m = generateMatchups(selectedBots);
    setMatchups(m);
    setCurrentMatch(0);
    const initWins = {};
    selectedBots.forEach(b => initWins[b.id] = 0);
    setWins(initWins);
    winsRef.current = initWins;
    setBattleLog([]);
    battleLogRef.current = [];
    startBattle(m, 0);
  };

  const startBattle = (m, idx) => {
    setHp([100, 100]);
    setBattlePhase("idle");
    setCurrentAttack("");
    setScreen("battle");
    setTab("tournament");
    runBattle(m[idx][0], m[idx][1], m, idx);
  };

  const runBattle = async (bot1, bot2, m, matchIdx) => {
    let h = [100, 100];
    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    await delay(1000);

    const nn1 = nnBattleScore(bot1.id, bot2.id);
    const nn2 = nnBattleScore(bot2.id, bot1.id);
    setBotActivations(prev => ({ ...prev, [bot1.id]: nn1.activations, [bot2.id]: nn2.activations }));

    const bias1 = nn1.score;
    const bias2 = nn2.score;

    while (h[0] > 0 && h[1] > 0) {
      const roll = Math.random();
      const attacker = roll < (bias1 / (bias1 + bias2)) ? 0 : 1;
      const nnBonus = attacker === 0 ? bias1 : bias2;
      const damage = Math.floor((15 + Math.random() * 25) * (0.7 + nnBonus * 0.6));
      const attack = ATTACKS[Math.floor(Math.random() * ATTACKS.length)];

      setCurrentAttack(`${attacker === 0 ? bot1.name : bot2.name} uses ${attack}!`);
      setBattlePhase("attacking");
      await delay(500);

      h[1 - attacker] = Math.max(0, h[1 - attacker] - damage);
      setHp([...h]);
      setBattlePhase("hit");
      await delay(400);
      setBattlePhase("idle");
      await delay(250);
    }

    const winnerIdx = h[0] > 0 ? 0 : 1;
    const winner = winnerIdx === 0 ? bot1 : bot2;
    const loser = winnerIdx === 0 ? bot2 : bot1;
    const verb = BATTLE_VERBS[Math.floor(Math.random() * BATTLE_VERBS.length)];

    setBattlePhase("ko");
    await delay(1200);

    // RL UPDATE
    setBotWeights(prev => {
      const wAct = forwardPass(winner.baseStats, prev[winner.id] || initWeights());
      const lAct = forwardPass(loser.baseStats, prev[loser.id] || initWeights());
      return {
        ...prev,
        [winner.id]: updateWeightsRL(prev[winner.id] || initWeights(), wAct, 1.0),
        [loser.id]: updateWeightsRL(prev[loser.id] || initWeights(), lAct, -0.5),
      };
    });

    // Update profiles
    setBotProfiles(prev => {
      const wp = { ...(prev[winner.id] || { totalWins: 0, totalLosses: 0, totalBattles: 0, tournaments: 0, winRateHistory: [0.5], elo: 1000, streak: 0 }) };
      const lp = { ...(prev[loser.id] || { totalWins: 0, totalLosses: 0, totalBattles: 0, tournaments: 0, winRateHistory: [0.5], elo: 1000, streak: 0 }) };
      wp.totalWins++; wp.totalBattles++; wp.streak = Math.max(0, (wp.streak || 0)) + 1;
      lp.totalLosses++; lp.totalBattles++; lp.streak = Math.min(0, (lp.streak || 0)) - 1;
      const eloK = 32;
      const eW = 1 / (1 + Math.pow(10, ((lp.elo || 1000) - (wp.elo || 1000)) / 400));
      wp.elo = Math.round((wp.elo || 1000) + eloK * (1 - eW));
      lp.elo = Math.round((lp.elo || 1000) + eloK * (0 - (1 - eW)));
      wp.winRateHistory = [...(wp.winRateHistory || []), wp.totalBattles > 0 ? wp.totalWins / wp.totalBattles : 0.5];
      lp.winRateHistory = [...(lp.winRateHistory || []), lp.totalBattles > 0 ? lp.totalWins / lp.totalBattles : 0.5];
      if (wp.winRateHistory.length > 50) wp.winRateHistory = wp.winRateHistory.slice(-50);
      if (lp.winRateHistory.length > 50) lp.winRateHistory = lp.winRateHistory.slice(-50);
      return { ...prev, [winner.id]: wp, [loser.id]: lp };
    });

    setWins(prev => {
      const next = { ...prev, [winner.id]: (prev[winner.id] || 0) + 1 };
      winsRef.current = next;
      return next;
    });
    setBattleLog(prev => {
      const next = [...prev, { winner, loser, verb, round: prev.length + 1 }];
      battleLogRef.current = next;
      return next;
    });

    await delay(600);

    const nextIdx = matchIdx + 1;
    setCurrentMatch(nextIdx);
    if (nextIdx < m.length) {
      setTimeout(() => startBattle(m, nextIdx), 400);
    } else {
      // Save tournament
      const currentWins = winsRef.current;
      const sorted = [...selectedBots].sort((a, b) => (currentWins[b.id] || 0) - (currentWins[a.id] || 0));
      const currentLog = battleLogRef.current;
      const record = {
        date: new Date().toISOString(),
        bots: selectedBots.map(b => b.id),
        champion: sorted[0]?.id,
        results: currentLog.map(l => ({ w: l.winner.id, l: l.loser.id })),
      };
      setTournamentHistory(prev => [record, ...prev].slice(0, 30));

      setBotProfiles(prev => {
        const next = { ...prev };
        selectedBots.forEach(b => {
          next[b.id] = { ...next[b.id], tournaments: (next[b.id]?.tournaments || 0) + 1 };
        });
        return next;
      });

      setTimeout(() => setScreen("standings"), 400);
    }
  };

  // ─── MANUAL RL TRAINING ───
  const runRLTraining = async (botId) => {
    const bot = BOTS.find(b => b.id === botId);
    if (!bot) return;
    setTrainingBot(botId);
    setIsTraining(true);
    setNnViewBot(botId);
    setTab("neural");

    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    for (let epoch = 0; epoch < 20; epoch++) {
      setRlEpoch(epoch + 1);
      const opponent = BOTS[Math.floor(Math.random() * BOTS.length)];
      const input = bot.baseStats.map((s, i) => s - (opponent.baseStats[i] || 0) + 0.5);

      setBotWeights(prev => {
        const w = prev[botId] || initWeights();
        const act = forwardPass(input, w);
        setBotActivations(p => ({ ...p, [botId]: act }));
        const reward = (Math.random() > 0.4 ? 1 : -1) * (0.5 + Math.random() * 0.5);
        return { ...prev, [botId]: updateWeightsRL(w, act, reward) };
      });

      await delay(180);
    }
    setIsTraining(false);
    setTrainingBot(null);
  };

  const resetAll = () => {
    setScreen("title");
    setSelectedBots([]);
    setWins({});
    setBattleLog([]);
    setMatchups([]);
    setCurrentMatch(0);
    setTab("tournament");
  };

  const resetData = async () => {
    const defaultProfiles = {};
    const defaultWeights = {};
    BOTS.forEach(b => {
      defaultProfiles[b.id] = { totalWins: 0, totalLosses: 0, totalBattles: 0, tournaments: 0, winRateHistory: [0.5], elo: 1000, streak: 0 };
      defaultWeights[b.id] = initWeights();
    });
    setBotProfiles(defaultProfiles);
    setBotWeights(defaultWeights);
    setTournamentHistory([]);
    setBotActivations({});
    await saveData("jepabots-profiles", defaultProfiles);
    await saveData("jepabots-weights", defaultWeights);
    await saveData("jepabots-history", []);
  };

  const getSortedStandings = () => {
    return [...selectedBots].sort((a, b) => (wins[b.id] || 0) - (wins[a.id] || 0));
  };

  // ═══════════════════════════════════════════════════════════════
  // STYLES
  // ═══════════════════════════════════════════════════════════════

  const S = {
    wrap: {
      minHeight: "100vh", background: "#0a0a12",
      fontFamily: "'Press Start 2P', 'Courier New', monospace",
      color: "#e0e0e0", position: "relative", overflow: "hidden",
      opacity: flickerOn ? 1 : 0.85, transition: "opacity 0.05s",
    },
    scan: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: CRT_OVERLAY, pointerEvents: "none", zIndex: 1000 },
    vig: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,0.7) 100%)", pointerEvents: "none", zIndex: 999 },
    cont: { maxWidth: 520, margin: "0 auto", padding: "12px 10px", position: "relative", zIndex: 1 },
    box: {
      border: "3px solid", borderImage: "linear-gradient(135deg,#ff6ec7,#00ffcc,#ffd700,#ff4500) 1",
      boxShadow: "0 0 20px rgba(255,110,199,0.2), inset 0 0 30px rgba(0,0,0,0.5)",
      background: "linear-gradient(180deg,#0d0d1a 0%,#111125 100%)",
      padding: 16, marginBottom: 12,
    },
    btn: (active) => ({
      fontFamily: "'Press Start 2P', monospace", fontSize: 7, padding: "8px 10px",
      background: active ? "rgba(0,255,204,0.15)" : "transparent",
      color: active ? "#00ffcc" : "#555", border: `1px solid ${active ? "#00ffcc" : "#333"}`,
      cursor: "pointer", flex: 1, textAlign: "center",
      textShadow: active ? "0 0 6px #00ffcc" : "none",
    }),
  };

  const Font = () => (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
      @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
      @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
      @keyframes pulse2 { 0%,100%{box-shadow:0 0 8px var(--c)} 50%{box-shadow:0 0 20px var(--c),0 0 40px var(--c)} }
      @keyframes slideIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
      @keyframes ko { 0%{transform:scale(1);opacity:1} 50%{transform:scale(2);opacity:0.8} 100%{transform:scale(1);opacity:1} }
      @keyframes flash { 0%{opacity:1} 50%{opacity:0.3} 100%{opacity:1} }
      @keyframes confetti { 0%{transform:translateY(0) rotate(0deg);opacity:1} 100%{transform:translateY(100vh) rotate(720deg);opacity:0} }
      @keyframes champGlow2 { 0%,100%{box-shadow:0 0 15px var(--cc)} 50%{box-shadow:0 0 30px var(--cc),0 0 50px var(--cc)} }
      @keyframes trophySpin { 0%{transform:rotate(-5deg) scale(1)} 50%{transform:rotate(5deg) scale(1.15)} 100%{transform:rotate(-5deg) scale(1)} }
      * { scrollbar-width: thin; scrollbar-color: #333 #0a0a12; }
    `}</style>
  );

  // Nav tabs
  const NavTabs = () => (
    <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
      {[["tournament", "⚔️ FIGHT"], ["neural", "🧠 NN"], ["profiles", "📊 BOTS"], ["history", "📜 LOG"]].map(([key, label]) => (
        <button key={key} onClick={() => setTab(key)} style={S.btn(tab === key)}>{label}</button>
      ))}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════
  // TITLE SCREEN
  // ═══════════════════════════════════════════════════════════════

  if (screen === "title") {
    return (
      <div style={S.wrap}>
        <div style={S.scan} /><div style={S.vig} /><Font />
        <div style={{ ...S.cont, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", zIndex: 0 }}>
            {Array.from({ length: 50 }).map((_, i) => (
              <div key={i} style={{
                position: "absolute", width: i % 3 === 0 ? 3 : 2, height: i % 3 === 0 ? 3 : 2,
                background: ["#ff6ec7", "#00ffcc", "#ffd700", "#a29bfe", "#ff4500"][i % 5],
                left: `${(i * 17.3) % 100}%`, top: `${(i * 23.7) % 100}%`,
                opacity: 0.3 + (i % 4) * 0.2, animation: `blink ${2 + (i % 3)}s ${i * 0.2}s infinite`,
              }} />
            ))}
          </div>
          <div style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 8, animation: "float 3s ease-in-out infinite" }}>🤖</div>
            <h1 style={{
              fontFamily: "'Press Start 2P', monospace", fontSize: "clamp(18px, 5vw, 28px)",
              background: "linear-gradient(90deg,#ff6ec7,#ffd700,#00ffcc,#ff4500)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              letterSpacing: 2, lineHeight: 1.6, marginBottom: 4,
            }}>JEPABOTS</h1>
            <div style={{
              fontFamily: "'Press Start 2P', monospace", fontSize: "clamp(8px, 2vw, 12px)",
              color: "#ffd700", textShadow: "0 0 8px rgba(255,215,0,0.5)", letterSpacing: 4, marginBottom: 6,
            }}>PLAYGROUND</div>
            <div style={{
              fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: "#00ffcc",
              textShadow: "0 0 6px rgba(0,255,204,0.4)", letterSpacing: 2, marginBottom: 32,
            }}>DEEP RL NEURAL NETWORK EDITION</div>

            <div style={{ marginBottom: 32 }}>
              {BOTS.slice(0, 3).map((bot, i) => (
                <span key={bot.id} style={{ display: "inline-block", fontSize: 28, margin: "0 6px", animation: `float ${2 + i * 0.5}s ${i * 0.3}s ease-in-out infinite` }}>{bot.emoji}</span>
              ))}
            </div>

            <button onClick={() => { setScreen("select"); setTab("tournament"); }} style={{
              fontFamily: "'Press Start 2P', monospace", fontSize: 13, background: "transparent",
              color: "#00ffcc", border: "2px solid #00ffcc", padding: "12px 28px", cursor: "pointer",
              animation: "blink 1.5s infinite", textShadow: "0 0 10px #00ffcc",
              boxShadow: "0 0 15px rgba(0,255,204,0.3)", letterSpacing: 2,
            }}>▶ START</button>

            {Object.values(botProfiles).some(p => p?.totalBattles > 0) && (
              <div style={{ marginTop: 20 }}>
                <button onClick={() => { setScreen("select"); setTab("neural"); }} style={{
                  fontFamily: "'Press Start 2P', monospace", fontSize: 8, background: "transparent",
                  color: "#ff6ec7", border: "1px solid #ff6ec7", padding: "8px 16px", cursor: "pointer",
                  textShadow: "0 0 6px #ff6ec7",
                }}>🧠 VIEW NEURAL NETS</button>
              </div>
            )}

            <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: "#555", marginTop: 30 }}>© 2026 JEPA ARCADE</div>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SELECT / MAIN HUB SCREEN
  // ═══════════════════════════════════════════════════════════════

  if (screen === "select") {
    return (
      <div style={S.wrap}>
        <div style={S.scan} /><div style={S.vig} /><Font />
        <div style={S.cont}>
          <NavTabs />

          {tab === "tournament" && (
            <>
              <div style={S.box}>
                <h2 style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 12, textAlign: "center", color: "#ffd700", textShadow: "0 0 10px rgba(255,215,0,0.5)", marginBottom: 4 }}>⚔️ SELECT FIGHTERS</h2>
                <p style={{ fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 7, color: "#888", marginBottom: 16 }}>CHOOSE 2-4 BOTS • NN-POWERED BATTLES</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {BOTS.map((bot, i) => {
                    const sel = selectedBots.find(b => b.id === bot.id);
                    const prof = botProfiles[bot.id] || {};
                    return (
                      <button key={bot.id} onClick={() => toggleBot(bot)} style={{
                        "--c": bot.color, fontFamily: "'Press Start 2P', monospace",
                        background: sel ? `linear-gradient(135deg,${bot.color}22,${bot.color}11)` : "rgba(255,255,255,0.03)",
                        border: `2px solid ${sel ? bot.color : "#333"}`, borderRadius: 0,
                        padding: "10px 6px", cursor: "pointer", textAlign: "center",
                        animation: sel ? "pulse2 2s infinite" : `slideIn 0.3s ${i * 0.06}s both`,
                        transition: "all 0.2s", color: "#e0e0e0",
                      }}>
                        <div style={{ fontSize: 24, marginBottom: 4 }}>{bot.emoji}</div>
                        <div style={{ fontSize: 8, color: bot.color, marginBottom: 2 }}>{bot.name}</div>
                        <div style={{ fontSize: 6, color: "#666", marginBottom: 3 }}>{bot.specialty}</div>
                        <div style={{ fontSize: 6, color: "#444" }}>ELO {prof.elo || 1000} • {prof.totalWins || 0}W/{prof.totalLosses || 0}L</div>
                        {sel && <div style={{ fontSize: 6, color: "#00ffcc", marginTop: 4, textShadow: "0 0 5px #00ffcc" }}>✓ READY</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button onClick={startTournament} disabled={selectedBots.length < 2} style={{
                fontFamily: "'Press Start 2P', monospace", width: "100%", padding: 14, fontSize: 11,
                background: selectedBots.length >= 2 ? "linear-gradient(90deg,#ff6ec7,#ff4500)" : "#222",
                color: selectedBots.length >= 2 ? "#fff" : "#555", border: "none",
                cursor: selectedBots.length >= 2 ? "pointer" : "default",
                boxShadow: selectedBots.length >= 2 ? "0 0 20px rgba(255,110,199,0.4)" : "none", letterSpacing: 2,
              }}>🏟️ FIGHT! ({selectedBots.length}/4)</button>
            </>
          )}

          {tab === "neural" && (
            <div style={S.box}>
              <h2 style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 10, textAlign: "center", color: "#00ffcc", textShadow: "0 0 8px rgba(0,255,204,0.4)", marginBottom: 4 }}>🧠 DEEP MLP NETWORK</h2>
              <p style={{ fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 6, color: "#666", marginBottom: 12 }}>{LAYER_SIZES.join(" → ")} ARCHITECTURE • SELECT BOT TO INSPECT</p>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center", marginBottom: 12 }}>
                {BOTS.map(bot => (
                  <button key={bot.id} onClick={() => setNnViewBot(bot.id)} style={{
                    fontFamily: "'Press Start 2P', monospace", fontSize: 6, padding: "6px 8px",
                    background: nnViewBot === bot.id ? `${bot.color}22` : "transparent",
                    border: `1px solid ${nnViewBot === bot.id ? bot.color : "#333"}`,
                    color: nnViewBot === bot.id ? bot.color : "#666", cursor: "pointer",
                  }}>{bot.emoji} {bot.name.slice(0, 5)}</button>
                ))}
              </div>

              {nnViewBot && (() => {
                const bot = BOTS.find(b => b.id === nnViewBot);
                const prof = botProfiles[nnViewBot] || {};
                const act = botActivations[nnViewBot] || forwardPass(bot.baseStats, botWeights[nnViewBot] || initWeights());
                return (
                  <div>
                    <NeuralNetViz
                      weights={botWeights[nnViewBot] || initWeights()}
                      activations={act}
                      isTraining={isTraining && trainingBot === nnViewBot}
                      botName={bot.name}
                      botColor={bot.color}
                    />
                    <div style={{ display: "flex", gap: 6, marginTop: 10, justifyContent: "center", flexWrap: "wrap" }}>
                      {bot.baseStats.map((v, i) => (
                        <div key={i} style={{ textAlign: "center" }}>
                          <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: bot.color, marginBottom: 2 }}>{STAT_LABELS[i]}</div>
                          <div style={{ width: 36, height: 4, background: "#1a1a2e", border: "1px solid #333" }}>
                            <div style={{ height: "100%", width: `${v * 100}%`, background: bot.color, boxShadow: `0 0 4px ${bot.color}` }} />
                          </div>
                          <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666", marginTop: 1 }}>{(v * 100).toFixed(0)}</div>
                        </div>
                      ))}
                    </div>
                    <TrainingChart history={prof.winRateHistory || [0.5]} color={bot.color} />
                    <div style={{ textAlign: "center", marginTop: 8 }}>
                      <button onClick={() => runRLTraining(nnViewBot)} disabled={isTraining} style={{
                        fontFamily: "'Press Start 2P', monospace", fontSize: 7, padding: "8px 16px",
                        background: isTraining ? "#222" : "linear-gradient(90deg,#00ffcc,#00ccff)",
                        color: isTraining ? "#555" : "#0a0a12", border: "none", cursor: isTraining ? "default" : "pointer",
                      }}>
                        {isTraining && trainingBot === nnViewBot ? `TRAINING... EPOCH ${rlEpoch}/20` : "⚡ TRAIN RL (20 EPOCHS)"}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {!nnViewBot && (
                <div style={{ fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 7, color: "#444", padding: 30 }}>SELECT A BOT TO VIEW ITS NEURAL NETWORK</div>
              )}
            </div>
          )}

          {tab === "profiles" && (
            <div style={S.box}>
              <h2 style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 10, textAlign: "center", color: "#ffd700", marginBottom: 12 }}>📊 BOT PROFILES</h2>
              {[...BOTS].sort((a, b) => (botProfiles[b.id]?.elo || 1000) - (botProfiles[a.id]?.elo || 1000)).map((bot, i) => {
                const p = botProfiles[bot.id] || {};
                const wr = p.totalBattles > 0 ? ((p.totalWins / p.totalBattles) * 100).toFixed(1) : "—";
                return (
                  <div key={bot.id} style={{
                    display: "flex", alignItems: "center", padding: "10px 8px", marginBottom: 6,
                    background: i === 0 ? `${bot.color}08` : "rgba(255,255,255,0.02)",
                    border: `1px solid ${i === 0 ? bot.color + "44" : "#1a1a2e"}`,
                  }}>
                    <div style={{ fontSize: 6, color: "#666", width: 18, fontFamily: "'Press Start 2P', monospace" }}>#{i + 1}</div>
                    <div style={{ fontSize: 22, marginRight: 8 }}>{bot.emoji}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 8, color: bot.color, marginBottom: 3 }}>{bot.name}</div>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666", lineHeight: 1.8 }}>
                        ELO {p.elo || 1000} • WR {wr}% • {p.totalWins || 0}W/{p.totalLosses || 0}L • {p.tournaments || 0} TOURN
                        {(p.streak || 0) > 0 && <span style={{ color: "#00ffcc" }}> 🔥{p.streak}</span>}
                        {(p.streak || 0) < -2 && <span style={{ color: "#ff4500" }}> 💀{Math.abs(p.streak)}</span>}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 14, color: bot.color }}>{p.elo || 1000}</div>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666" }}>ELO</div>
                    </div>
                  </div>
                );
              })}
              <button onClick={resetData} style={{
                fontFamily: "'Press Start 2P', monospace", width: "100%", padding: 8, fontSize: 6, marginTop: 10,
                background: "transparent", color: "#ff4500", border: "1px solid #ff450044", cursor: "pointer",
              }}>🗑️ RESET ALL DATA</button>
            </div>
          )}

          {tab === "history" && (
            <div style={S.box}>
              <h2 style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 10, textAlign: "center", color: "#ffd700", marginBottom: 12 }}>📜 TOURNAMENT HISTORY</h2>
              {tournamentHistory.length === 0 && (
                <div style={{ fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 7, color: "#444", padding: 20 }}>NO TOURNAMENTS YET</div>
              )}
              {tournamentHistory.slice(0, 10).map((t, ti) => {
                const champ = BOTS.find(b => b.id === t.champion);
                return (
                  <div key={ti} style={{ padding: 8, marginBottom: 6, border: "1px solid #1a1a2e", background: "rgba(255,255,255,0.02)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: champ?.color || "#fff" }}>{champ?.emoji} {champ?.name} 👑</div>
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#555" }}>{new Date(t.date).toLocaleDateString()}</div>
                    </div>
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666" }}>
                      {t.bots.map(id => BOTS.find(b => b.id === id)?.emoji).join(" vs ")} • {t.results?.length || 0} battles
                    </div>
                    {t.results?.map((r, ri) => (
                      <div key={ri} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#555", marginLeft: 8, marginTop: 2 }}>
                        {BOTS.find(b => b.id === r.w)?.emoji} → {BOTS.find(b => b.id === r.l)?.emoji}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          <button onClick={resetAll} style={{
            fontFamily: "'Press Start 2P', monospace", width: "100%", padding: 8, fontSize: 7, marginTop: 4,
            background: "transparent", color: "#555", border: "1px solid #333", cursor: "pointer",
          }}>← TITLE</button>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // BATTLE SCREEN
  // ═══════════════════════════════════════════════════════════════

  if (screen === "battle" && matchups[currentMatch]) {
    const [bot1, bot2] = matchups[currentMatch];
    return (
      <div style={S.wrap}>
        <div style={S.scan} /><div style={S.vig} /><Font />
        <div style={S.cont}>
          <div style={{ fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 8, color: "#ffd700", marginBottom: 8, textShadow: "0 0 8px rgba(255,215,0,0.4)" }}>
            ROUND {currentMatch + 1} / {matchups.length}
          </div>
          <div style={S.box}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, position: "relative" }}>
              {[bot1, bot2].map((bot, idx) => (
                <div key={bot.id} style={{
                  textAlign: "center", flex: 1,
                  animation: battlePhase === "hit" && hp[idx] < hp[1 - idx] ? "shake 0.3s" : "none",
                }}>
                  <div style={{ fontSize: 42, marginBottom: 4, filter: hp[idx] <= 0 ? "grayscale(1)" : "none", opacity: hp[idx] <= 0 ? 0.4 : 1, transition: "all 0.3s" }}>{bot.emoji}</div>
                  <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 8, color: bot.color, marginBottom: 6, textShadow: `0 0 8px ${bot.color}` }}>{bot.name}</div>
                  <div style={{ width: "100%", height: 10, background: "#1a1a2e", border: "1px solid #333", overflow: "hidden" }}>
                    <div style={{
                      height: "100%", width: `${hp[idx]}%`,
                      background: hp[idx] > 50 ? "#00ffcc" : hp[idx] > 25 ? "#ffd700" : "#ff4500",
                      transition: "width 0.4s, background 0.4s",
                      boxShadow: `0 0 6px ${hp[idx] > 50 ? "#00ffcc" : hp[idx] > 25 ? "#ffd700" : "#ff4500"}`,
                    }} />
                  </div>
                  <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#888", marginTop: 2 }}>HP {hp[idx]}</div>
                </div>
              ))}
              {battlePhase === "ko" && (
                <div style={{
                  fontFamily: "'Press Start 2P', monospace", fontSize: 18, color: "#ff4500",
                  textShadow: "0 0 20px #ff4500", position: "absolute", left: "50%", top: "30%",
                  transform: "translateX(-50%)", animation: "ko 0.8s",
                }}>K.O.</div>
              )}
            </div>
            <div style={{
              fontFamily: "'Press Start 2P', monospace", textAlign: "center", fontSize: 7, minHeight: 20,
              color: battlePhase === "ko" ? "#ff4500" : "#ffd700",
              textShadow: battlePhase === "ko" ? "0 0 10px #ff4500" : "0 0 5px rgba(255,215,0,0.4)",
              animation: battlePhase === "attacking" ? "flash 0.4s" : "none", lineHeight: 1.6,
            }}>
              {battlePhase === "ko" ? `💀 ${hp[0] <= 0 ? bot1.name : bot2.name} IS DOWN!` : currentAttack || "⚔️ FIGHT!"}
            </div>
          </div>

          {/* Live NN comparison */}
          <div style={{ ...S.box, padding: 8 }}>
            <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#666", marginBottom: 6, textAlign: "center" }}>NN CONFIDENCE</div>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: bot1.color, width: 50, textAlign: "right" }}>{bot1.name.slice(0, 5)}</div>
              <div style={{ flex: 1, height: 8, background: "#1a1a2e", border: "1px solid #333", overflow: "hidden", display: "flex" }}>
                <div style={{ height: "100%", width: `${(nnBattleScore(bot1.id, bot2.id).score * 100)}%`, background: bot1.color, transition: "width 0.3s" }} />
                <div style={{ height: "100%", flex: 1, background: bot2.color, opacity: 0.5 }} />
              </div>
              <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: bot2.color, width: 50 }}>{bot2.name.slice(0, 5)}</div>
            </div>
          </div>

          {battleLog.length > 0 && (
            <div style={{ ...S.box, maxHeight: 80, overflow: "auto", padding: 8 }}>
              <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#666", marginBottom: 4 }}>BATTLE LOG</div>
              {battleLog.map((log, i) => (
                <div key={i} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#aaa", marginBottom: 2, lineHeight: 1.6 }}>
                  <span style={{ color: log.winner.color }}>{log.winner.emoji} {log.winner.name}</span>
                  {" "}{log.verb}{" "}
                  <span style={{ color: log.loser.color }}>{log.loser.emoji} {log.loser.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STANDINGS SCREEN
  // ═══════════════════════════════════════════════════════════════

  if (screen === "standings") {
    const sorted = getSortedStandings();
    const champ = sorted[0];
    return (
      <div style={S.wrap}>
        <div style={S.scan} /><div style={S.vig} /><Font />
        <div style={S.cont}>
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 2 }}>
            {Array.from({ length: 25 }).map((_, i) => (
              <div key={i} style={{
                position: "absolute", width: 5, height: 5,
                background: ["#ff6ec7", "#00ffcc", "#ffd700", "#ff4500", "#a29bfe"][i % 5],
                left: `${(i * 13.7) % 100}%`, top: -10,
                animation: `confetti ${2 + (i % 3)}s ${i * 0.15}s linear forwards`,
              }} />
            ))}
          </div>

          <div style={S.box}>
            <h2 style={{
              fontFamily: "'Press Start 2P', monospace", fontSize: "clamp(11px, 3vw, 15px)", textAlign: "center",
              color: "#ffd700", textShadow: "0 0 15px rgba(255,215,0,0.6)", marginBottom: 16,
              animation: "trophySpin 3s ease-in-out infinite",
            }}>🏆 FINAL STANDINGS</h2>

            {sorted.map((bot, i) => {
              const p = botProfiles[bot.id] || {};
              return (
                <div key={bot.id} style={{
                  "--cc": `${champ.color}66`,
                  display: "flex", alignItems: "center", padding: "10px 8px", marginBottom: 8,
                  background: i === 0 ? `${bot.color}10` : "rgba(255,255,255,0.02)",
                  border: `2px solid ${i === 0 ? bot.color : "#2a2a3e"}`,
                  animation: i === 0 ? "champGlow2 2s ease-in-out infinite" : `slideIn 0.5s ${i * 0.15}s both`,
                  position: "relative",
                }}>
                  <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, color: i === 0 ? "#ffd700" : i === 1 ? "#c0c0c0" : "#cd7f32", width: 28, textAlign: "center" }}>#{i + 1}</div>
                  <div style={{ fontSize: 26, marginRight: 8 }}>{bot.emoji}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, color: bot.color, marginBottom: 2 }}>{bot.name}</div>
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666" }}>ELO {p.elo || 1000} • {bot.specialty}</div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 18, color: bot.color, textShadow: `0 0 10px ${bot.color}` }}>{wins[bot.id] || 0}</div>
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#888" }}>WINS</div>
                  </div>
                  {i === 0 && <div style={{ position: "absolute", top: -7, right: 8, fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: "#ffd700", textShadow: "0 0 10px rgba(255,215,0,0.6)" }}>👑 CHAMPION</div>}
                </div>
              );
            })}
          </div>

          <div style={{ ...S.box, padding: 10 }}>
            <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: "#00ffcc", marginBottom: 8, textAlign: "center" }}>🧠 RL WEIGHT UPDATES APPLIED</div>
            <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 5, color: "#666", textAlign: "center", lineHeight: 2 }}>
              {sorted.map(bot => {
                const p = botProfiles[bot.id] || {};
                return <span key={bot.id} style={{ marginRight: 8 }}>{bot.emoji} ELO {p.elo || 1000} ({(p.streak || 0) > 0 ? "↑" : (p.streak || 0) < 0 ? "↓" : "→"})</span>;
              })}
            </div>
          </div>

          <div style={{ ...S.box, padding: 10 }}>
            <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 7, color: "#ffd700", marginBottom: 6 }}>📜 BATTLE HISTORY</div>
            {battleLog.map((log, i) => (
              <div key={i} style={{
                fontFamily: "'Press Start 2P', monospace", fontSize: 6, color: "#aaa", marginBottom: 4,
                lineHeight: 1.8, paddingLeft: 6, borderLeft: `2px solid ${log.winner.color}33`,
              }}>
                <span style={{ color: "#666" }}>R{log.round}</span>{" "}
                <span style={{ color: log.winner.color }}>{log.winner.emoji} {log.winner.name}</span>
                {" "}{log.verb}{" "}
                <span style={{ color: log.loser.color }}>{log.loser.emoji} {log.loser.name}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { setScreen("select"); setTab("neural"); setNnViewBot(sorted[0]?.id); }} style={{
              fontFamily: "'Press Start 2P', monospace", flex: 1, padding: 12, fontSize: 8,
              background: "linear-gradient(90deg,#ff6ec7,#a29bfe)", color: "#fff", border: "none", cursor: "pointer",
            }}>🧠 VIEW NN</button>
            <button onClick={resetAll} style={{
              fontFamily: "'Press Start 2P', monospace", flex: 1, padding: 12, fontSize: 8,
              background: "linear-gradient(90deg,#00ffcc,#00ccff)", color: "#0a0a12", border: "none", cursor: "pointer",
            }}>🔄 AGAIN</button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
