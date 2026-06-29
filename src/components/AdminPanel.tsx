import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  updateDoc, 
  setDoc, 
  query, 
  where, 
  getDocs, 
  serverTimestamp,
  addDoc,
  deleteDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { Game, Team } from '../types';
import { cn } from '../lib/utils';
import { 
  Lock, 
  Unlock, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut, 
  Plus, 
  Trash2, 
  X, 
  Upload, 
  Check, 
  Edit2,
  ChevronLeft,
  Gamepad2,
  History,
  LayoutDashboard
} from 'lucide-react';
import * as XLSX from 'xlsx';

export default function AdminPanel({ 
  game: initialGame,
  onGameChange,
  onViewChange,
  currentView,
  onLogout
}: { 
  game?: Game | null,
  onGameChange?: (game: Game | null) => void,
  onViewChange?: (view: string) => void,
  currentView?: string,
  onLogout?: () => void
}) {
  const [activeGame, setActiveGame] = useState<Game | null>(initialGame || null);
  const [games, setGames] = useState<Game[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddingTeam, setIsAddingTeam] = useState(false);
  const [isAddingGame, setIsAddingGame] = useState(false);
  const [newTeam, setNewTeam] = useState({ name: '', pin: '' });
  const [newGame, setNewGame] = useState({ name: '', pin: '' });
  const [editingCell, setEditingCell] = useState<{ teamId: string, phase: number } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showGameManager, setShowGameManager] = useState(!initialGame);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Listen to all games
    const unsubGames = onSnapshot(collection(db, 'games'), (snapshot) => {
      const gamesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Game));
      setGames(gamesData);
      
      // If no active game, pick the first one
      if (!activeGame && gamesData.length > 0) {
        const firstGame = gamesData[0];
        setActiveGame(firstGame);
        onGameChange?.(firstGame);
        setShowGameManager(false);
      }
      setLoading(false);
    });

    return () => unsubGames();
  }, [activeGame]);

  useEffect(() => {
    if (!activeGame) return;

    // Listen to the active game config
    const unsubActiveGame = onSnapshot(doc(db, 'games', activeGame.id), (snapshot) => {
      if (snapshot.exists()) {
        setActiveGame({ id: snapshot.id, ...snapshot.data() } as Game);
      }
    });

    // Listen to teams of the active game
    const unsubTeams = onSnapshot(
      query(collection(db, 'teams'), where('gameId', '==', activeGame.id)), 
      (snapshot) => {
        setTeams(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
      }
    );

    return () => {
      unsubActiveGame();
      unsubTeams();
    };
  }, [activeGame?.id]);

  const toggleLock = async (phase: 1 | 2 | 3) => {
    if (!activeGame) return;
    const field = `phase${phase}Locked` as keyof Game;
    await updateDoc(doc(db, 'games', activeGame.id), {
      [field]: !activeGame[field]
    });
  };

  const setPhase = async (phase: number) => {
    if (!activeGame) return;
    await updateDoc(doc(db, 'games', activeGame.id), {
      currentPhase: phase
    });
  };

  const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newGame.name && newGame.pin) {
      const q = query(collection(db, 'games'), where('pin', '==', newGame.pin));
      const snap = await getDocs(q);
      if (!snap.empty) return;

      const docRef = await addDoc(collection(db, 'games'), {
        ...newGame,
        currentPhase: 1,
        phase1Locked: true,
        phase2Locked: true,
        phase3Locked: true,
        createdAt: serverTimestamp()
      });
      
      setNewGame({ name: '', pin: '' });
      setIsAddingGame(false);
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTeam.name && newTeam.pin) {
      const q = query(collection(db, 'teams'), 
        where('gameId', '==', activeGame.id), 
        where('pin', '==', newTeam.pin)
      );
      const snap = await getDocs(q);
      if (!snap.empty) return;

      await addDoc(collection(db, 'teams'), {
        ...newTeam,
        gameId: activeGame.id,
        phase1Value: 0,
        phase2Value: 0,
        phase3Value: 0,
        updatedAt: serverTimestamp()
      });
      setNewTeam({ name: '', pin: '' });
      setIsAddingTeam(false);
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws) as any[];

      for (const row of data) {
        const name = row.Nome || row.name || row.EQUIPE || row.Equipe;
        const pin = String(row.PIN || row.pin || row.Pin || '');

        if (name && pin) {
          const q = query(collection(db, 'teams'), 
            where('gameId', '==', activeGame.id), 
            where('pin', '==', pin)
          );
          const snap = await getDocs(q);
          if (snap.empty) {
            await addDoc(collection(db, 'teams'), {
              name,
              pin,
              gameId: activeGame.id,
              phase1Value: 0,
              phase2Value: 0,
              phase3Value: 0,
              updatedAt: serverTimestamp()
            });
          }
        }
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleEditValue = (teamId: string, phase: number, currentValue: number) => {
    setEditingCell({ teamId, phase });
    setEditValue(String(currentValue || ''));
  };

  const saveEditValue = async () => {
    if (!editingCell) return;
    const { teamId, phase } = editingCell;
    const value = parseFloat(editValue) || 0;
    await updateDoc(doc(db, 'teams', teamId), {
      [`phase${phase}Value`]: value,
      updatedAt: serverTimestamp()
    });
    setEditingCell(null);
  };

  const handleDeleteTeam = async (id: string) => {
    try { await deleteDoc(doc(db, 'teams', id)); } catch (err) { console.error(err); }
  };

  const handleDeleteGame = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try { await deleteDoc(doc(db, 'games', id)); } catch (err) { console.error(err); }
  };

  const stats = useMemo(() => {
    if (!activeGame || teams.length === 0) return { leader: '-', max: 0, avg: 0, min: 0 };
    const currentPhaseKey = `phase${activeGame.currentPhase}Value` as keyof Team;
    const values = teams.map(t => (t[currentPhaseKey] as number) || 0);
    const max = Math.max(...values);
    const min = Math.min(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const leader = teams.find(t => (t[currentPhaseKey] as number) === max)?.name || '-';
    return { leader, max, avg, min };
  }, [teams, activeGame?.currentPhase]);

  if (loading) return <div className="flex items-center justify-center h-screen bg-zinc-950 text-white">Carregando...</div>;

  return (
    <div className="flex h-screen overflow-hidden bg-bento-bg font-sans text-bento-text-main">
      {/* Sidebar */}
      <aside className="w-[240px] bg-bento-sidebar text-white p-6 flex flex-col shrink-0">
        <div className="text-xl font-black mb-10 tracking-tighter text-bento-accent">GAME CONTROL</div>
        
        <nav className="flex-1 space-y-1">
          <button 
            onClick={() => { setShowGameManager(false); onViewChange?.('admin'); }}
            className={cn(
              "bento-sidebar-item w-full text-left",
              !showGameManager && currentView === 'admin' ? "active" : "text-zinc-400 hover:text-white"
            )}
          >
            <LayoutDashboard size={18} className="mr-3" />
            Dashboard
          </button>
          <button 
            onClick={() => setShowGameManager(true)}
            className={cn(
              "bento-sidebar-item w-full text-left",
              showGameManager ? "active" : "text-zinc-400 hover:text-white"
            )}
          >
            <History size={18} className="mr-3" />
            Meus Jogos
          </button>
          <button 
            onClick={() => onViewChange?.('presentation')}
            className={cn(
              "bento-sidebar-item w-full text-left",
              currentView === 'presentation' ? "active" : "text-zinc-400 hover:text-white"
            )}
          >
            <BarChart3 size={18} className="mr-3" />
            Slides
          </button>
          <button 
            onClick={() => onViewChange?.('participant')}
            className={cn(
              "bento-sidebar-item w-full text-left",
              currentView === 'participant' ? "active" : "text-zinc-400 hover:text-white"
            )}
          >
            <Users size={18} className="mr-3" />
            Equipe
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-white/10">
          <div className="text-[0.6rem] opacity-40 uppercase font-black tracking-widest mb-4">Jogo Ativo: {activeGame?.name || 'Nenhum'}</div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-2 text-sm font-bold text-red-400 hover:text-red-300 transition-colors"
          >
            <LogOut size={16} />
            Sair do Sistema
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto bg-zinc-50">
        {showGameManager ? (
          <div className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-black tracking-tight">Gerenciador de Jogos</h1>
                <p className="text-zinc-500">Crie e gerencie múltiplas sessões simultâneas.</p>
              </div>
              <button 
                onClick={() => setIsAddingGame(true)}
                className="px-6 py-3 bg-bento-primary text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-bento-primary/20"
              >
                <Plus size={16} /> Novo Jogo
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {games.map(g => (
                <div 
                  key={g.id}
                  onClick={() => { 
                    setActiveGame(g); 
                    onGameChange?.(g);
                    setShowGameManager(false); 
                  }}
                  className={cn(
                    "p-6 rounded-3xl border-2 transition-all cursor-pointer group relative",
                    activeGame?.id === g.id ? "bg-white border-bento-primary shadow-xl" : "bg-white border-transparent hover:border-zinc-200 shadow-sm"
                  )}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-zinc-50 rounded-2xl flex items-center justify-center">
                      <Gamepad2 className={activeGame?.id === g.id ? "text-bento-primary" : "text-zinc-400"} size={24} />
                    </div>
                    <button 
                      onClick={(e) => handleDeleteGame(g.id, e)}
                      className="p-2 text-zinc-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <h3 className="text-xl font-black tracking-tight mb-1">{g.name}</h3>
                  <div className="flex items-center gap-3 text-xs font-bold text-zinc-400">
                    <span className="bg-zinc-100 px-2 py-1 rounded">PIN: {g.pin}</span>
                    <span>Fase {g.currentPhase}</span>
                  </div>
                  {activeGame?.id === g.id && (
                    <div className="absolute top-4 right-4 bg-bento-primary text-white text-[0.6rem] font-black px-2 py-1 rounded-full uppercase tracking-widest">Ativo</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 grid-rows-[auto_1fr_auto] gap-5 h-full">
            <header className="col-span-3 flex justify-between items-center mb-2">
              <div>
                <h2 className="text-[0.65rem] font-black text-bento-primary uppercase tracking-[0.3em] mb-1">{activeGame?.name}</h2>
                <h1 className="text-2xl font-black tracking-tight">Dashboard de Controle</h1>
              </div>
              <div className="flex gap-3">
                <button 
                  onClick={() => setIsAddingTeam(true)}
                  className="px-4 py-2 bg-bento-primary text-white rounded-xl text-[0.75rem] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-bento-primary/20"
                >
                  <Plus size={14} /> Equipe
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-white border border-zinc-200 rounded-xl text-[0.75rem] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-zinc-50 transition-colors"
                >
                  <Upload size={14} /> Excel
                </button>
                <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleImportExcel} />
              </div>
            </header>

            {/* Phase Controls */}
            <div className="bento-card flex flex-col gap-4">
              <h3 className="text-[0.7rem] font-black text-zinc-400 uppercase tracking-widest">Controle de Fases</h3>
              <div className="space-y-3">
                {activeGame && [1, 2, 3].map((phase) => {
                  const isLocked = activeGame[`phase${phase}Locked` as keyof Game];
                  const isCurrent = activeGame.currentPhase === phase;
                  return (
                    <div key={phase} className="space-y-2">
                      <button
                        onClick={() => toggleLock(phase as 1 | 2 | 3)}
                        className={cn(
                          "w-full p-4 rounded-2xl font-black text-xs flex justify-between items-center transition-all border-2 uppercase tracking-widest",
                          isLocked ? "bg-red-50 border-red-100 text-red-500" : "bg-emerald-50 border-emerald-100 text-emerald-600"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          {isLocked ? <Lock size={16} /> : <Unlock size={16} />}
                          Fase {phase}
                        </span>
                        <span>{isLocked ? "Bloqueada" : "Aberta"}</span>
                      </button>
                      {isCurrent ? (
                        <div className="text-[0.6rem] font-black text-bento-primary text-center uppercase tracking-widest">Fase Atual</div>
                      ) : (
                        <button onClick={() => setPhase(phase)} className="w-full text-[0.6rem] font-black text-zinc-400 hover:text-zinc-600 uppercase tracking-widest">Ativar</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Table */}
            <div className="bento-card col-span-2 row-span-2 overflow-hidden flex flex-col">
              <h3 className="text-[0.7rem] font-black text-zinc-400 uppercase tracking-widest mb-4">Equipes ({teams.length})</h3>
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-white z-10 border-b-2 border-zinc-100">
                    <tr>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest">PIN</th>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest">Equipe</th>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest">Fase 1</th>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest">Fase 2</th>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest">Fase 3</th>
                      <th className="p-3 text-[0.65rem] font-black text-zinc-400 uppercase tracking-widest text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teams.sort((a, b) => a.name.localeCompare(b.name)).map((team) => (
                      <tr key={team.id} className="border-b border-zinc-50 hover:bg-zinc-50/50 transition-colors group">
                        <td className="p-3 font-mono text-xs text-zinc-400">{team.pin}</td>
                        <td className="p-3 font-black text-sm">{team.name}</td>
                        {[1, 2, 3].map(phase => {
                          const val = team[`phase${phase}Value` as keyof Team] as number;
                          const isEditing = editingCell?.teamId === team.id && editingCell?.phase === phase;
                          return (
                            <td key={phase} className={cn("p-3 font-mono text-sm cursor-pointer", val > 0 && "text-emerald-600 font-black")} onClick={() => !isEditing && handleEditValue(team.id, phase, val)}>
                              {isEditing ? (
                                <input autoFocus type="number" className="w-20 p-1 border-2 border-bento-primary rounded-lg text-xs outline-none" value={editValue} onChange={e => setEditValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveEditValue()} onBlur={saveEditValue} />
                              ) : (
                                <div className="flex items-center justify-between">
                                  <span>${val?.toLocaleString() || '0'}</span>
                                  <Edit2 size={10} className="opacity-0 group-hover:opacity-20" />
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="p-3 text-right">
                          <button onClick={() => handleDeleteTeam(team.id)} className="p-2 text-zinc-200 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stats */}
            <div className="bento-card col-span-3 flex justify-around items-center py-6">
              <div className="text-center">
                <div className="text-[0.6rem] font-black text-zinc-400 uppercase tracking-[0.2em] mb-1">Líder</div>
                <div className="text-2xl font-black text-bento-primary">{stats.leader}</div>
              </div>
              <div className="w-px h-10 bg-zinc-100"></div>
              <div className="text-center">
                <div className="text-[0.6rem] font-black text-zinc-400 uppercase tracking-[0.2em] mb-1">Máximo</div>
                <div className="text-2xl font-black text-bento-primary">${stats.max.toLocaleString()}</div>
              </div>
              <div className="w-px h-10 bg-zinc-100"></div>
              <div className="text-center">
                <div className="text-[0.6rem] font-black text-zinc-400 uppercase tracking-[0.2em] mb-1">Média</div>
                <div className="text-2xl font-black text-bento-primary">${Math.round(stats.avg).toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {isAddingGame && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="bg-white rounded-[2.5rem] p-10 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-black tracking-tight">Novo Jogo</h2>
              <button onClick={() => setIsAddingGame(false)} className="text-zinc-400 hover:text-zinc-600"><X size={24} /></button>
            </div>
            <form onSubmit={handleCreateGame} className="space-y-6">
              <div>
                <label className="block text-[0.6rem] font-black uppercase tracking-widest text-zinc-400 mb-2">Nome do Jogo</label>
                <input required type="text" className="w-full p-5 bg-zinc-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-bento-primary focus:outline-none transition-all font-bold" placeholder="Ex: Convenção 2026" value={newGame.name} onChange={e => setNewGame(prev => ({ ...prev, name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-[0.6rem] font-black uppercase tracking-widest text-zinc-400 mb-2">PIN de Acesso</label>
                <input required type="text" className="w-full p-5 bg-zinc-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-bento-primary focus:outline-none transition-all font-mono text-2xl tracking-widest font-bold" placeholder="0000" value={newGame.pin} onChange={e => setNewGame(prev => ({ ...prev, pin: e.target.value }))} />
              </div>
              <button type="submit" className="w-full py-5 bg-bento-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-bento-primary/20">Criar Jogo</button>
            </form>
          </div>
        </div>
      )}

      {isAddingTeam && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="bg-white rounded-[2.5rem] p-10 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-black tracking-tight">Nova Equipe</h2>
              <button onClick={() => setIsAddingTeam(false)} className="text-zinc-400 hover:text-zinc-600"><X size={24} /></button>
            </div>
            <form onSubmit={handleAddTeam} className="space-y-6">
              <div>
                <label className="block text-[0.6rem] font-black uppercase tracking-widest text-zinc-400 mb-2">Nome da Equipe</label>
                <input required type="text" className="w-full p-5 bg-zinc-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-bento-primary focus:outline-none transition-all font-bold" placeholder="Ex: Equipe Alpha" value={newTeam.name} onChange={e => setNewTeam(prev => ({ ...prev, name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-[0.6rem] font-black uppercase tracking-widest text-zinc-400 mb-2">PIN da Equipe</label>
                <input required type="text" className="w-full p-5 bg-zinc-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-bento-primary focus:outline-none transition-all font-mono text-2xl tracking-widest font-bold" placeholder="0000" value={newTeam.pin} onChange={e => setNewTeam(prev => ({ ...prev, pin: e.target.value }))} />
              </div>
              <button type="submit" className="w-full py-5 bg-bento-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-bento-primary/20">Cadastrar</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

