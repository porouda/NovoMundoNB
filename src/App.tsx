import React, { useState, useEffect } from 'react';
import { cn } from './lib/utils';
import AdminPanel from './components/AdminPanel';
import ParticipantPanel from './components/ParticipantPanel';
import PresentationView from './components/PresentationView';
import { LayoutDashboard, Presentation, User as UserIcon, LogIn, Gamepad2, KeyRound } from 'lucide-react';
import { collection, query, where, getDocs, onSnapshot, doc } from 'firebase/firestore';
import { db } from './firebase';
import { Game, Team } from './types';
import { motion, AnimatePresence } from 'motion/react';

type View = 'login_game' | 'login_team' | 'participant' | 'admin' | 'presentation';

export default function App() {
  const [view, setView] = useState<View>('login_game');
  const [currentGame, setCurrentGame] = useState<Game | null>(null);
  const [currentTeam, setCurrentTeam] = useState<Team | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Persistence
  useEffect(() => {
    const savedGameId = localStorage.getItem('gameId');
    const savedTeamId = localStorage.getItem('teamId');
    const isAdmin = localStorage.getItem('isAdmin') === 'true';

    if (savedGameId) {
      setLoading(true);
      const unsub = onSnapshot(doc(db, 'games', savedGameId), (snapshot) => {
        if (snapshot.exists()) {
          const gameData = { id: snapshot.id, ...snapshot.data() } as Game;
          setCurrentGame(gameData);
          
          if (isAdmin) {
            setView('admin');
          } else if (savedTeamId) {
            const unsubTeam = onSnapshot(doc(db, 'teams', savedTeamId), (teamSnap) => {
              if (teamSnap.exists()) {
                setCurrentTeam({ id: teamSnap.id, ...teamSnap.data() } as Team);
                setView('participant');
              }
              setLoading(false);
            });
            return () => unsubTeam();
          } else {
            setView('login_team');
            setLoading(false);
          }
        } else {
          localStorage.clear();
          setView('login_game');
          setLoading(false);
        }
      });
      return () => unsub();
    }
  }, []);

  const handleGameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (pin === 'ro06') {
      localStorage.setItem('isAdmin', 'true');
      setCurrentGame(null);
      setView('admin');
      setPin('');
      return;
    }

    setLoading(true);
    try {
      const q = query(collection(db, 'games'), where('pin', '==', pin));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const gameData = { id: snap.docs[0].id, ...snap.docs[0].data() } as Game;
        setCurrentGame(gameData);
        localStorage.setItem('gameId', gameData.id);
        setView('login_team');
        setPin('');
      } else {
        setError('PIN do jogo inválido.');
      }
    } catch (err) {
      setError('Erro ao conectar.');
    } finally {
      setLoading(false);
    }
  };

  const handleTeamLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentGame) return;

    setLoading(true);
    try {
      const q = query(collection(db, 'teams'), 
        where('gameId', '==', currentGame.id), 
        where('pin', '==', pin)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const teamData = { id: snap.docs[0].id, ...snap.docs[0].data() } as Team;
        setCurrentTeam(teamData);
        localStorage.setItem('teamId', teamData.id);
        setView('participant');
        setPin('');
      } else {
        setError('PIN da equipe inválido.');
      }
    } catch (err) {
      setError('Erro ao conectar.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setCurrentGame(null);
    setCurrentTeam(null);
    setView('login_game');
    setPin('');
  };

  if (loading && view === 'login_game') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-12 h-12 border-4 border-zinc-700 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans">
      <AnimatePresence mode="wait">
        {view === 'login_game' && (
          <motion.div 
            key="login_game"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="min-h-screen flex items-center justify-center p-6"
          >
            <div className="w-full max-w-md bg-zinc-900 p-8 rounded-3xl border border-zinc-800 shadow-2xl">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Gamepad2 className="text-bento-accent" size={32} />
                </div>
                <h1 className="text-2xl font-black tracking-tight">Iniciar Jogo</h1>
                <p className="text-zinc-500 mt-2">Digite o PIN do Jogo para começar.</p>
              </div>
              <form onSubmit={handleGameLogin} className="space-y-6">
                <input
                  type="text"
                  placeholder="0000"
                  className="w-full text-center text-4xl tracking-[0.5em] font-mono py-6 bg-zinc-800 border-2 border-transparent rounded-2xl focus:border-bento-accent focus:outline-none transition-all uppercase"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                />
                {error && <p className="text-red-400 text-sm text-center font-bold">{error}</p>}
                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-bento-accent text-white rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-600 transition-all disabled:opacity-50"
                >
                  {loading ? 'Verificando...' : 'Acessar Jogo'}
                </button>
              </form>
            </div>
          </motion.div>
        )}

        {view === 'login_team' && (
          <motion.div 
            key="login_team"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="min-h-screen flex items-center justify-center p-6"
          >
            <div className="w-full max-w-md bg-zinc-900 p-8 rounded-3xl border border-zinc-800 shadow-2xl">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <KeyRound className="text-bento-primary" size={32} />
                </div>
                <h2 className="text-zinc-500 font-bold uppercase tracking-widest text-xs mb-1">{currentGame?.name}</h2>
                <h1 className="text-2xl font-black tracking-tight">Acesso da Equipe</h1>
                <p className="text-zinc-500 mt-2">Digite o PIN da sua equipe ou Admin.</p>
              </div>
              <form onSubmit={handleTeamLogin} className="space-y-6">
                <input
                  type="text"
                  placeholder="0000"
                  className="w-full text-center text-4xl tracking-[0.5em] font-mono py-6 bg-zinc-800 border-2 border-transparent rounded-2xl focus:border-bento-primary focus:outline-none transition-all uppercase"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                />
                {error && <p className="text-red-400 text-sm text-center font-bold">{error}</p>}
                <button 
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-bento-primary text-white rounded-2xl font-black uppercase tracking-widest hover:bg-blue-700 transition-all disabled:opacity-50"
                >
                  {loading ? 'Entrando...' : 'Confirmar'}
                </button>
                <button 
                  type="button"
                  onClick={() => { setView('login_game'); setPin(''); setError(''); }}
                  className="w-full py-2 text-zinc-500 hover:text-white transition-colors text-xs font-bold uppercase tracking-widest"
                >
                  Trocar de Jogo
                </button>
              </form>
            </div>
          </motion.div>
        )}

        {view === 'participant' && currentGame && currentTeam && (
          <ParticipantPanel 
            game={currentGame} 
            team={currentTeam} 
            onLogout={handleLogout} 
          />
        )}

        {view === 'admin' && (
          <AdminPanel 
            game={currentGame}
            onGameChange={(game) => {
              setCurrentGame(game);
              if (game) localStorage.setItem('gameId', game.id);
            }}
            onViewChange={(v) => setView(v as View)}
            currentView={view}
            onLogout={handleLogout}
          />
        )}

        {view === 'presentation' && currentGame && (
          <PresentationView 
            game={currentGame}
            onBack={() => setView('admin')} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

