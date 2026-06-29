import React, { useState, useEffect } from 'react';
import { 
  doc, 
  onSnapshot, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';
import { Game, Team } from '../types';
import { cn } from '../lib/utils';
import { Lock, Send, CheckCircle2, LogOut } from 'lucide-react';
import { motion } from 'motion/react';

export default function ParticipantPanel({ 
  game: initialGame, 
  team: initialTeam, 
  onLogout 
}: { 
  game: Game, 
  team: Team, 
  onLogout: () => void 
}) {
  const [team, setTeam] = useState<Team>(initialTeam);
  const [game, setGame] = useState<Game>(initialGame);
  const [values, setValues] = useState({ 
    phase1: initialTeam.phase1Value?.toString() || '', 
    phase2: initialTeam.phase2Value?.toString() || '', 
    phase3: initialTeam.phase3Value?.toString() || '' 
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Listen for real-time updates to the game
    const unsubGame = onSnapshot(doc(db, 'games', initialGame.id), (snapshot) => {
      if (snapshot.exists()) {
        setGame({ id: snapshot.id, ...snapshot.data() } as Game);
      }
    });

    // Listen for real-time updates to the team
    const unsubTeam = onSnapshot(doc(db, 'teams', initialTeam.id), (snapshot) => {
      if (snapshot.exists()) {
        const updated = { id: snapshot.id, ...snapshot.data() } as Team;
        setTeam(updated);
        // We only update values if they are NOT being edited or if they changed from admin
        // Actually, to keep it simple and reactive as requested:
        setValues({
          phase1: updated.phase1Value?.toString() || '',
          phase2: updated.phase2Value?.toString() || '',
          phase3: updated.phase3Value?.toString() || '',
        });
      }
    });

    return () => {
      unsubGame();
      unsubTeam();
    };
  }, [initialGame.id, initialTeam.id]);

  const handleSave = async (phase: 1 | 2 | 3) => {
    const isLocked = game[`phase${phase}Locked` as keyof Game];
    if (isLocked) {
      setError('Esta fase está bloqueada.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const val = parseFloat(values[`phase${phase}` as keyof typeof values]);
      await updateDoc(doc(db, 'teams', team.id), {
        [`phase${phase}Value`]: isNaN(val) ? 0 : val,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      setError('Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900">
      <header className="bg-white border-b border-zinc-200 p-6 sticky top-0 z-10 shadow-sm">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <div>
            <h2 className="text-[0.6rem] font-black uppercase tracking-[0.3em] text-bento-primary mb-1">{game.name}</h2>
            <h1 className="text-2xl font-black tracking-tight">{team.name}</h1>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-2 text-zinc-400 hover:text-red-500 transition-colors font-black text-xs uppercase tracking-widest"
          >
            <LogOut size={18} />
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-6 space-y-6">
        {error && (
          <div className="bg-red-50 border-2 border-red-100 p-4 rounded-2xl text-red-500 text-sm font-bold text-center">
            {error}
          </div>
        )}

        {[1, 2, 3].map((phase) => {
          const isLocked = game[`phase${phase}Locked` as keyof Game];
          const isCurrent = game.currentPhase === phase;

          return (
            <motion.div 
              key={phase}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: phase * 0.1 }}
              className={cn(
                "bg-white p-8 rounded-[2.5rem] border-2 transition-all shadow-sm",
                isCurrent ? "border-bento-primary ring-8 ring-bento-primary/5" : "border-transparent"
              )}
            >
              <div className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shadow-inner",
                    isCurrent ? "bg-bento-primary text-white" : "bg-zinc-100 text-zinc-400"
                  )}>
                    {phase}
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight">Fase {phase}</h3>
                    <p className="text-[0.65rem] font-bold text-zinc-400 uppercase tracking-widest">Inserção de Resultados</p>
                  </div>
                </div>
                {isLocked ? (
                  <div className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-500 rounded-full text-[0.65rem] font-black uppercase tracking-widest">
                    <Lock size={14} /> Bloqueado
                  </div>
                ) : (
                  <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-full text-[0.65rem] font-black uppercase tracking-widest">
                    <CheckCircle2 size={14} /> Aberto
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <div className="relative flex-1">
                  <span className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-300 font-black text-2xl">$</span>
                  <input
                    type="number"
                    disabled={isLocked}
                    placeholder="0"
                    className="w-full pl-14 pr-6 py-6 bg-zinc-50 border-2 border-transparent rounded-3xl focus:bg-white focus:border-bento-primary focus:outline-none transition-all text-3xl font-black disabled:opacity-30"
                    value={values[`phase${phase}` as keyof typeof values]}
                    onChange={(e) => setValues(prev => ({ ...prev, [`phase${phase}`]: e.target.value }))}
                  />
                </div>
                <button
                  disabled={isLocked || saving}
                  onClick={() => handleSave(phase as 1 | 2 | 3)}
                  className="bg-bento-primary text-white px-10 rounded-3xl hover:bg-blue-700 transition-all disabled:opacity-20 disabled:cursor-not-allowed shadow-xl shadow-bento-primary/20 flex items-center justify-center"
                >
                  <Send size={28} />
                </button>
              </div>
              
              {isCurrent && !isLocked && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-bento-primary rounded-full animate-ping" />
                  <p className="text-[0.65rem] text-bento-primary font-black uppercase tracking-[0.2em]">
                    Fase ativa! Envie seu valor agora.
                  </p>
                </div>
              )}
            </motion.div>
          );
        })}
      </main>
    </div>
  );
}

