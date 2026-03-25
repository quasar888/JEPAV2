import { useState, useEffect, useCallback, useRef } from "react";

const BOTS = [
  { id: "philo", name: "PhiloBot", emoji: "🧠", color: "#ff6ec7", specialty: "Philosophy & Logic", catchphrase: "I think, therefore I win." },
  { id: "poet", name: "PoetBot", emoji: "✨", color: "#ffd700", specialty: "Poetry & Creativity", catchphrase: "Roses are red, your bot is dead." },
  { id: "gamer", name: "GamerBot", emoji: "🔥", color: "#ff4500", specialty: "Strategy & Speed", catchphrase: "GG no re." },
  { id: "coder", name: "CoderBot", emoji: "⚡", color: "#00ffcc", specialty: "Code & Algorithms", catchphrase: "while(alive) { fight(); }" },
  { id: "chef", name: "ChefBot", emoji: "🍳", color: "#ff9f43", specialty: "Cooking & Combos", catchphrase: "Time to get roasted." },
  { id: "music", name: "MusicBot", emoji: "🎵", color: "#a29bfe", specialty: "Rhythm & Harmony", catchphrase: "Drop the beat... on you." },
];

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

const CRT_OVERLAY = `
  repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.15) 0px,
    rgba(0, 0, 0, 0.15) 1px,
    transparent 1px,
    transparent 3px
  )
`;

export default function JepaBotsPlayground() {
  const [screen, setScreen] = useState("title"); // title | select | battle | results | standings
  const [selectedBots, setSelectedBots] = useState([]);
  const [wins, setWins] = useState({});
  const [battleLog, setBattleLog] = useState([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [totalRounds, setTotalRounds] = useState(3);
  const [battlePhase, setBattlePhase] = useState("idle"); // idle | attacking | hit | ko
  const [currentAttack, setCurrentAttack] = useState("");
  const [hp, setHp] = useState([100, 100]);
  const [champion, setChampion] = useState(null);
  const [flickerOn, setFlickerOn] = useState(true);
  const [matchups, setMatchups] = useState([]);
  const [currentMatch, setCurrentMatch] = useState(0);
  const battleRef = useRef(null);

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

  const startTournament = () => {
    if (selectedBots.length < 2) return;
    const m = generateMatchups(selectedBots);
    setMatchups(m);
    setCurrentMatch(0);
    const initWins = {};
    selectedBots.forEach(b => initWins[b.id] = 0);
    setWins(initWins);
    setBattleLog([]);
    setCurrentRound(1);
    startBattle(m[0][0], m[0][1]);
  };

  const startBattle = (bot1, bot2) => {
    setHp([100, 100]);
    setBattlePhase("idle");
    setCurrentAttack("");
    setScreen("battle");
    runBattle(bot1, bot2);
  };

  const runBattle = async (bot1, bot2) => {
    let h = [100, 100];
    const delay = (ms) => new Promise(r => setTimeout(r, ms));

    await delay(1200);

    while (h[0] > 0 && h[1] > 0) {
      const attacker = Math.random() > 0.5 ? 0 : 1;
      const damage = 15 + Math.floor(Math.random() * 30);
      const attack = ATTACKS[Math.floor(Math.random() * ATTACKS.length)];

      setCurrentAttack(`${attacker === 0 ? bot1.name : bot2.name} uses ${attack}!`);
      setBattlePhase("attacking");
      await delay(600);

      h[1 - attacker] = Math.max(0, h[1 - attacker] - damage);
      setHp([...h]);
      setBattlePhase("hit");
      await delay(500);
      setBattlePhase("idle");
      await delay(300);
    }

    const winnerIdx = h[0] > 0 ? 0 : 1;
    const winner = winnerIdx === 0 ? bot1 : bot2;
    const loser = winnerIdx === 0 ? bot2 : bot1;
    const verb = BATTLE_VERBS[Math.floor(Math.random() * BATTLE_VERBS.length)];

    setBattlePhase("ko");
    await delay(1500);

    setWins(prev => ({ ...prev, [winner.id]: (prev[winner.id] || 0) + 1 }));
    setBattleLog(prev => [...prev, { winner, loser, verb, round: prev.length + 1 }]);

    await delay(800);

    setCurrentMatch(prev => {
      const next = prev + 1;
      if (next < matchups.length) {
        setTimeout(() => {
          setCurrentRound(r => r + 1);
          startBattle(matchups[next][0], matchups[next][1]);
        }, 500);
      } else {
        setTimeout(() => setScreen("standings"), 500);
      }
      return next;
    });
  };

  const getSortedStandings = () => {
    return [...selectedBots].sort((a, b) => (wins[b.id] || 0) - (wins[a.id] || 0));
  };

  const resetAll = () => {
    setScreen("title");
    setSelectedBots([]);
    setWins({});
    setBattleLog([]);
    setCurrentRound(0);
    setMatchups([]);
    setCurrentMatch(0);
  };

  const styles = {
    wrapper: {
      minHeight: "100vh",
      background: "#0a0a12",
      fontFamily: "'Press Start 2P', 'Courier New', monospace",
      color: "#e0e0e0",
      position: "relative",
      overflow: "hidden",
      opacity: flickerOn ? 1 : 0.85,
      transition: "opacity 0.05s",
    },
    scanlines: {
      position: "fixed",
      top: 0, left: 0, right: 0, bottom: 0,
      background: CRT_OVERLAY,
      pointerEvents: "none",
      zIndex: 1000,
    },
    vignette: {
      position: "fixed",
      top: 0, left: 0, right: 0, bottom: 0,
      background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.7) 100%)",
      pointerEvents: "none",
      zIndex: 999,
    },
    container: {
      maxWidth: 520,
      margin: "0 auto",
      padding: "16px 12px",
      position: "relative",
      zIndex: 1,
    },
    pixelBorder: {
      border: "3px solid",
      borderImage: "linear-gradient(135deg, #ff6ec7, #00ffcc, #ffd700, #ff4500) 1",
      boxShadow: "0 0 20px rgba(255,110,199,0.2), inset 0 0 30px rgba(0,0,0,0.5)",
      background: "linear-gradient(180deg, #0d0d1a 0%, #111125 100%)",
      padding: 20,
      marginBottom: 16,
    },
  };

  // ─── TITLE SCREEN ───
  if (screen === "title") {
    return (
      <div style={styles.wrapper}>
        <div style={styles.scanlines} />
        <div style={styles.vignette} />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
          @keyframes titleGlow {
            0%, 100% { text-shadow: 0 0 10px #ff6ec7, 0 0 30px #ff6ec7, 0 0 60px #ff6ec7; }
            50% { text-shadow: 0 0 15px #00ffcc, 0 0 40px #00ffcc, 0 0 80px #00ffcc; }
          }
          @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-8px); }
          }
          @keyframes starScroll {
            0% { transform: translateY(0); }
            100% { transform: translateY(-50%); }
          }
        `}</style>
        <div style={{ ...styles.container, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
          {/* Pixel stars background */}
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", zIndex: 0 }}>
            {Array.from({ length: 60 }).map((_, i) => (
              <div key={i} style={{
                position: "absolute",
                width: i % 3 === 0 ? 3 : 2,
                height: i % 3 === 0 ? 3 : 2,
                background: ["#ff6ec7", "#00ffcc", "#ffd700", "#a29bfe", "#ff4500"][i % 5],
                left: `${(i * 17.3) % 100}%`,
                top: `${(i * 23.7) % 100}%`,
                opacity: 0.3 + (i % 4) * 0.2,
                animation: `blink ${2 + (i % 3)}s ${i * 0.2}s infinite`,
              }} />
            ))}
          </div>

          <div style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 8, animation: "float 3s ease-in-out infinite" }}>🤖</div>
            <h1 style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: "clamp(18px, 5vw, 28px)",
              background: "linear-gradient(90deg, #ff6ec7, #ffd700, #00ffcc, #ff4500)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "titleGlow 3s ease-in-out infinite",
              letterSpacing: 2,
              lineHeight: 1.6,
              marginBottom: 8,
            }}>
              JEPABOTS
            </h1>
            <div style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: "clamp(10px, 2.5vw, 14px)",
              color: "#ffd700",
              textShadow: "0 0 8px rgba(255,215,0,0.5)",
              letterSpacing: 4,
              marginBottom: 40,
            }}>
              PLAYGROUND
            </div>

            <div style={{ marginBottom: 40 }}>
              {BOTS.slice(0, 3).map((bot, i) => (
                <span key={bot.id} style={{
                  display: "inline-block",
                  fontSize: 32,
                  margin: "0 8px",
                  animation: `float ${2 + i * 0.5}s ${i * 0.3}s ease-in-out infinite`,
                }}>
                  {bot.emoji}
                </span>
              ))}
            </div>

            <button
              onClick={() => setScreen("select")}
              style={{
                fontFamily: "'Press Start 2P', monospace",
                fontSize: 14,
                background: "transparent",
                color: "#00ffcc",
                border: "2px solid #00ffcc",
                padding: "14px 32px",
                cursor: "pointer",
                animation: "blink 1.5s infinite",
                textShadow: "0 0 10px #00ffcc",
                boxShadow: "0 0 15px rgba(0,255,204,0.3)",
                letterSpacing: 2,
              }}
            >
              ▶ START
            </button>

            <div style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 8,
              color: "#555",
              marginTop: 40,
              letterSpacing: 1,
            }}>
              © 2026 JEPA ARCADE
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── SELECT SCREEN ───
  if (screen === "select") {
    return (
      <div style={styles.wrapper}>
        <div style={styles.scanlines} />
        <div style={styles.vignette} />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
          @keyframes pulse { 0%, 100% { box-shadow: 0 0 8px var(--c); } 50% { box-shadow: 0 0 20px var(--c), 0 0 40px var(--c); } }
          @keyframes slideIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>
        <div style={styles.container}>
          <div style={styles.pixelBorder}>
            <h2 style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 14,
              textAlign: "center",
              color: "#ffd700",
              textShadow: "0 0 10px rgba(255,215,0,0.5)",
              marginBottom: 6,
            }}>
              ⚔️ SELECT FIGHTERS
            </h2>
            <p style={{
              fontFamily: "'Press Start 2P', monospace",
              textAlign: "center",
              fontSize: 8,
              color: "#888",
              marginBottom: 20,
            }}>
              CHOOSE 2-4 BOTS
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {BOTS.map((bot, i) => {
                const selected = selectedBots.find(b => b.id === bot.id);
                return (
                  <button
                    key={bot.id}
                    onClick={() => toggleBot(bot)}
                    style={{
                      "--c": bot.color,
                      fontFamily: "'Press Start 2P', monospace",
                      background: selected
                        ? `linear-gradient(135deg, ${bot.color}22, ${bot.color}11)`
                        : "rgba(255,255,255,0.03)",
                      border: `2px solid ${selected ? bot.color : "#333"}`,
                      borderRadius: 0,
                      padding: "14px 8px",
                      cursor: "pointer",
                      textAlign: "center",
                      animation: selected ? "pulse 2s infinite" : `slideIn 0.3s ${i * 0.08}s both`,
                      transition: "all 0.2s",
                      color: "#e0e0e0",
                    }}
                  >
                    <div style={{ fontSize: 28, marginBottom: 6 }}>{bot.emoji}</div>
                    <div style={{ fontSize: 9, color: bot.color, marginBottom: 4 }}>{bot.name}</div>
                    <div style={{ fontSize: 7, color: "#666" }}>{bot.specialty}</div>
                    {selected && (
                      <div style={{
                        fontSize: 7,
                        color: "#00ffcc",
                        marginTop: 6,
                        textShadow: "0 0 5px #00ffcc",
                      }}>
                        ✓ READY
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={startTournament}
            disabled={selectedBots.length < 2}
            style={{
              fontFamily: "'Press Start 2P', monospace",
              width: "100%",
              padding: "16px",
              fontSize: 12,
              background: selectedBots.length >= 2
                ? "linear-gradient(90deg, #ff6ec7, #ff4500)"
                : "#222",
              color: selectedBots.length >= 2 ? "#fff" : "#555",
              border: "none",
              cursor: selectedBots.length >= 2 ? "pointer" : "default",
              textShadow: selectedBots.length >= 2 ? "0 0 10px rgba(255,255,255,0.5)" : "none",
              boxShadow: selectedBots.length >= 2 ? "0 0 20px rgba(255,110,199,0.4)" : "none",
              letterSpacing: 2,
            }}
          >
            🏟️ FIGHT! ({selectedBots.length}/4)
          </button>

          <button
            onClick={resetAll}
            style={{
              fontFamily: "'Press Start 2P', monospace",
              width: "100%",
              padding: 10,
              fontSize: 8,
              background: "transparent",
              color: "#555",
              border: "1px solid #333",
              cursor: "pointer",
              marginTop: 8,
            }}
          >
            ← BACK
          </button>
        </div>
      </div>
    );
  }

  // ─── BATTLE SCREEN ───
  if (screen === "battle" && matchups[currentMatch]) {
    const [bot1, bot2] = matchups[currentMatch];
    return (
      <div style={styles.wrapper}>
        <div style={styles.scanlines} />
        <div style={styles.vignette} />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
          @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
          @keyframes flash { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }
          @keyframes ko { 0% { transform: scale(1); opacity: 1; } 50% { transform: scale(2); opacity: 0.8; } 100% { transform: scale(1); opacity: 1; } }
          @keyframes attackSlash {
            0% { transform: scaleX(0); opacity: 0; }
            50% { transform: scaleX(1); opacity: 1; }
            100% { transform: scaleX(0); opacity: 0; }
          }
        `}</style>
        <div style={styles.container}>
          <div style={{
            fontFamily: "'Press Start 2P', monospace",
            textAlign: "center",
            fontSize: 9,
            color: "#ffd700",
            marginBottom: 12,
            textShadow: "0 0 8px rgba(255,215,0,0.4)",
          }}>
            ROUND {currentMatch + 1} / {matchups.length}
          </div>

          <div style={styles.pixelBorder}>
            {/* VS Display */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              {/* Bot 1 */}
              <div style={{
                textAlign: "center",
                flex: 1,
                animation: battlePhase === "hit" && hp[0] < hp[1] ? "shake 0.3s" : "none",
              }}>
                <div style={{
                  fontSize: 48,
                  marginBottom: 6,
                  filter: hp[0] <= 0 ? "grayscale(1)" : "none",
                  opacity: hp[0] <= 0 ? 0.4 : 1,
                  transition: "all 0.3s",
                }}>
                  {bot1.emoji}
                </div>
                <div style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: 9,
                  color: bot1.color,
                  marginBottom: 8,
                  textShadow: `0 0 8px ${bot1.color}`,
                }}>
                  {bot1.name}
                </div>
                {/* HP Bar */}
                <div style={{
                  width: "100%",
                  height: 12,
                  background: "#1a1a2e",
                  border: "2px solid #333",
                  position: "relative",
                  overflow: "hidden",
                }}>
                  <div style={{
                    height: "100%",
                    width: `${hp[0]}%`,
                    background: hp[0] > 50 ? "#00ffcc" : hp[0] > 25 ? "#ffd700" : "#ff4500",
                    transition: "width 0.4s, background 0.4s",
                    boxShadow: `0 0 8px ${hp[0] > 50 ? "#00ffcc" : hp[0] > 25 ? "#ffd700" : "#ff4500"}`,
                  }} />
                </div>
                <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 8, color: "#888", marginTop: 4 }}>
                  HP {hp[0]}
                </div>
              </div>

              {/* VS */}
              <div style={{
                fontFamily: "'Press Start 2P', monospace",
                fontSize: 20,
                color: "#ff4500",
                textShadow: "0 0 20px #ff4500",
                margin: "0 12px",
                animation: battlePhase === "ko" ? "ko 0.8s" : "none",
              }}>
                {battlePhase === "ko" ? "K.O." : "VS"}
              </div>

              {/* Bot 2 */}
              <div style={{
                textAlign: "center",
                flex: 1,
                animation: battlePhase === "hit" && hp[1] < hp[0] ? "shake 0.3s" : "none",
              }}>
                <div style={{
                  fontSize: 48,
                  marginBottom: 6,
                  filter: hp[1] <= 0 ? "grayscale(1)" : "none",
                  opacity: hp[1] <= 0 ? 0.4 : 1,
                  transition: "all 0.3s",
                }}>
                  {bot2.emoji}
                </div>
                <div style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: 9,
                  color: bot2.color,
                  marginBottom: 8,
                  textShadow: `0 0 8px ${bot2.color}`,
                }}>
                  {bot2.name}
                </div>
                <div style={{
                  width: "100%",
                  height: 12,
                  background: "#1a1a2e",
                  border: "2px solid #333",
                  position: "relative",
                  overflow: "hidden",
                }}>
                  <div style={{
                    height: "100%",
                    width: `${hp[1]}%`,
                    background: hp[1] > 50 ? "#00ffcc" : hp[1] > 25 ? "#ffd700" : "#ff4500",
                    transition: "width 0.4s, background 0.4s",
                    boxShadow: `0 0 8px ${hp[1] > 50 ? "#00ffcc" : hp[1] > 25 ? "#ffd700" : "#ff4500"}`,
                  }} />
                </div>
                <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 8, color: "#888", marginTop: 4 }}>
                  HP {hp[1]}
                </div>
              </div>
            </div>

            {/* Attack slash effect */}
            {battlePhase === "attacking" && (
              <div style={{
                height: 3,
                background: "linear-gradient(90deg, transparent, #ffd700, transparent)",
                animation: "attackSlash 0.5s ease-out",
                marginBottom: 8,
              }} />
            )}

            {/* Attack text */}
            <div style={{
              fontFamily: "'Press Start 2P', monospace",
              textAlign: "center",
              fontSize: 8,
              minHeight: 24,
              color: battlePhase === "ko" ? "#ff4500" : "#ffd700",
              textShadow: battlePhase === "ko" ? "0 0 10px #ff4500" : "0 0 5px rgba(255,215,0,0.4)",
              animation: battlePhase === "attacking" ? "flash 0.4s" : "none",
              lineHeight: 1.6,
            }}>
              {battlePhase === "ko"
                ? `💀 ${hp[0] <= 0 ? bot1.name : bot2.name} IS DOWN!`
                : currentAttack || "⚔️ FIGHT!"
              }
            </div>
          </div>

          {/* Battle log */}
          {battleLog.length > 0 && (
            <div style={{
              ...styles.pixelBorder,
              maxHeight: 120,
              overflow: "auto",
              padding: 12,
            }}>
              <div style={{
                fontFamily: "'Press Start 2P', monospace",
                fontSize: 7,
                color: "#666",
                marginBottom: 8,
              }}>
                BATTLE LOG
              </div>
              {battleLog.map((log, i) => (
                <div key={i} style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: 7,
                  color: "#aaa",
                  marginBottom: 4,
                  lineHeight: 1.6,
                }}>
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

  // ─── STANDINGS SCREEN ───
  if (screen === "standings") {
    const sorted = getSortedStandings();
    const champ = sorted[0];
    return (
      <div style={styles.wrapper}>
        <div style={styles.scanlines} />
        <div style={styles.vignette} />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
          @keyframes champGlow {
            0%, 100% { box-shadow: 0 0 15px ${champ.color}66, inset 0 0 15px ${champ.color}22; }
            50% { box-shadow: 0 0 30px ${champ.color}aa, inset 0 0 25px ${champ.color}33; }
          }
          @keyframes slideUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes trophySpin {
            0% { transform: rotate(-5deg) scale(1); }
            50% { transform: rotate(5deg) scale(1.15); }
            100% { transform: rotate(-5deg) scale(1); }
          }
          @keyframes confetti {
            0% { transform: translateY(0) rotate(0deg); opacity: 1; }
            100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
          }
        `}</style>
        <div style={styles.container}>
          {/* Confetti */}
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 2 }}>
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} style={{
                position: "absolute",
                width: 6,
                height: 6,
                background: ["#ff6ec7", "#00ffcc", "#ffd700", "#ff4500", "#a29bfe"][i % 5],
                left: `${(i * 13.7) % 100}%`,
                top: -10,
                animation: `confetti ${2 + (i % 3)}s ${i * 0.15}s linear forwards`,
              }} />
            ))}
          </div>

          <div style={styles.pixelBorder}>
            <h2 style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: "clamp(12px, 3.5vw, 16px)",
              textAlign: "center",
              color: "#ffd700",
              textShadow: "0 0 15px rgba(255,215,0,0.6)",
              marginBottom: 20,
              animation: "trophySpin 3s ease-in-out infinite",
            }}>
              🏆 FINAL STANDINGS
            </h2>

            {sorted.map((bot, i) => (
              <div
                key={bot.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "14px 12px",
                  marginBottom: 10,
                  background: i === 0
                    ? `linear-gradient(135deg, ${bot.color}15, ${bot.color}08)`
                    : "rgba(255,255,255,0.02)",
                  border: `2px solid ${i === 0 ? bot.color : "#2a2a3e"}`,
                  animation: i === 0
                    ? "champGlow 2s ease-in-out infinite"
                    : `slideUp 0.5s ${i * 0.15}s both`,
                  position: "relative",
                }}
              >
                {/* Rank */}
                <div style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: 10,
                  color: i === 0 ? "#ffd700" : i === 1 ? "#c0c0c0" : "#cd7f32",
                  width: 32,
                  textAlign: "center",
                  textShadow: i === 0 ? "0 0 8px rgba(255,215,0,0.5)" : "none",
                }}>
                  #{i + 1}
                </div>

                {/* Emoji */}
                <div style={{
                  fontSize: 30,
                  marginRight: 12,
                  filter: i > 2 ? "grayscale(0.5)" : "none",
                }}>
                  {bot.emoji}
                </div>

                {/* Info */}
                <div style={{ flex: 1 }}>
                  <div style={{
                    fontFamily: "'Press Start 2P', monospace",
                    fontSize: 10,
                    color: bot.color,
                    textShadow: `0 0 6px ${bot.color}44`,
                    marginBottom: 4,
                  }}>
                    {bot.name}
                  </div>
                  <div style={{
                    fontFamily: "'Press Start 2P', monospace",
                    fontSize: 7,
                    color: "#666",
                  }}>
                    {bot.specialty}
                  </div>
                </div>

                {/* Wins */}
                <div style={{ textAlign: "center" }}>
                  <div style={{
                    fontFamily: "'Press Start 2P', monospace",
                    fontSize: 20,
                    color: bot.color,
                    textShadow: `0 0 10px ${bot.color}`,
                  }}>
                    {wins[bot.id] || 0}
                  </div>
                  <div style={{
                    fontFamily: "'Press Start 2P', monospace",
                    fontSize: 7,
                    color: "#888",
                  }}>
                    WINS
                  </div>
                </div>

                {/* Champion badge */}
                {i === 0 && (
                  <div style={{
                    position: "absolute",
                    top: -8,
                    right: 8,
                    fontFamily: "'Press Start 2P', monospace",
                    fontSize: 8,
                    color: "#ffd700",
                    textShadow: "0 0 10px rgba(255,215,0,0.6)",
                  }}>
                    👑 CHAMPION
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Battle Log Summary */}
          <div style={{ ...styles.pixelBorder, padding: 14 }}>
            <div style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 8,
              color: "#ffd700",
              marginBottom: 10,
            }}>
              📜 BATTLE HISTORY
            </div>
            {battleLog.map((log, i) => (
              <div key={i} style={{
                fontFamily: "'Press Start 2P', monospace",
                fontSize: 7,
                color: "#aaa",
                marginBottom: 6,
                lineHeight: 1.8,
                paddingLeft: 8,
                borderLeft: `2px solid ${log.winner.color}33`,
              }}>
                <span style={{ color: "#666" }}>R{log.round}</span>{" "}
                <span style={{ color: log.winner.color }}>{log.winner.emoji} {log.winner.name}</span>
                {" "}{log.verb}{" "}
                <span style={{ color: log.loser.color }}>{log.loser.emoji} {log.loser.name}</span>
              </div>
            ))}
          </div>

          <button
            onClick={resetAll}
            style={{
              fontFamily: "'Press Start 2P', monospace",
              width: "100%",
              padding: 16,
              fontSize: 11,
              background: "linear-gradient(90deg, #00ffcc, #00ccff)",
              color: "#0a0a12",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 0 20px rgba(0,255,204,0.3)",
              letterSpacing: 2,
            }}
          >
            🔄 PLAY AGAIN
          </button>
        </div>
      </div>
    );
  }

  return null;
}
