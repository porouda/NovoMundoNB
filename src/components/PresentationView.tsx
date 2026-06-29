import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, query, where, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { Game, Team, SortOrder } from '../types';
import { cn } from '../lib/utils';
import { 
  BarChart as RechartsBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  LabelList
} from 'recharts';
import { motion } from 'motion/react';
import { Maximize, Minimize, ChevronLeft, ChevronRight, LayoutGrid, ListOrdered, BarChart as BarChartIcon } from 'lucide-react';

export default function PresentationView({ 
  game: initialGame, 
  onBack 
}: { 
  game: Game, 
  onBack?: () => void 
}) {
  const [game, setGame] = useState<Game>(initialGame);
  const [teams, setTeams] = useState<Team[]>([]);
  const [currentViewPhase, setCurrentViewPhase] = useState(initialGame.currentPhase);
  const [sortOrder, setSortOrder] = useState<SortOrder>('teamNumber');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    // Listen to the specific game
    const unsubGame = onSnapshot(doc(db, 'games', initialGame.id), (snapshot) => {
      if (snapshot.exists()) {
        const data = { id: snapshot.id, ...snapshot.data() } as Game;
        setGame(data);
        // We don't automatically change currentViewPhase to allow manual navigation
      }
    });

    // Listen to teams of this game
    const unsubTeams = onSnapshot(
      query(collection(db, 'teams'), where('gameId', '==', initialGame.id)), 
      (snapshot) => {
        setTeams(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Team)));
      }
    );

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setCurrentViewPhase(prev => Math.min(prev + 1, 3));
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setCurrentViewPhase(prev => Math.max(prev - 1, 1));
      }
      if (e.key === 'f') {
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unsubGame();
      unsubTeams();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [initialGame.id]);

  const chartData = useMemo(() => {
    const phaseKey = `phase${currentViewPhase}Value` as keyof Team;
    let data = teams.map(t => ({
      name: t.name,
      value: (t[phaseKey] as number) || 0,
      pin: t.pin,
      updatedAt: t.updatedAt?.toMillis() || 0
    }));

    switch (sortOrder) {
      case 'asc':
        data.sort((a, b) => a.value - b.value);
        break;
      case 'desc':
        data.sort((a, b) => b.value - a.value);
        break;
      case 'teamNumber':
        data.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'entryTime':
        data.sort((a, b) => a.updatedAt - b.updatedAt);
        break;
    }
    return data;
  }, [teams, currentViewPhase, sortOrder]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-zinc-950 text-white flex flex-col font-sans overflow-hidden">
      {/* Controls Overlay */}
      <div className="absolute top-6 left-6 right-6 flex justify-between items-center z-20 opacity-0 hover:opacity-100 transition-opacity">
        <div className="flex gap-2">
          <button 
            onClick={onBack}
            className="bg-zinc-900/80 backdrop-blur p-3 rounded-xl border border-zinc-800 hover:bg-zinc-800 transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
          >
            <ChevronLeft size={16} />
            Voltar ao Painel
          </button>
          
          <div className="flex gap-2 bg-zinc-900/80 backdrop-blur p-2 rounded-xl border border-zinc-800">
            <button 
              onClick={() => setCurrentViewPhase(prev => Math.max(prev - 1, 1))}
              className="p-2 hover:bg-zinc-800 rounded-lg"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="px-4 py-2 font-bold">Fase {currentViewPhase}</span>
            <button 
              onClick={() => setCurrentViewPhase(prev => Math.min(prev + 1, 3))}
              className="p-2 hover:bg-zinc-800 rounded-lg"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        <div className="flex gap-2 bg-zinc-900/80 backdrop-blur p-2 rounded-xl border border-zinc-800">
          <button 
            onClick={() => setSortOrder('teamNumber')}
            className={cn("p-2 rounded-lg", sortOrder === 'teamNumber' ? "bg-zinc-700" : "hover:bg-zinc-800")}
            title="Por Equipe"
          >
            <LayoutGrid size={20} />
          </button>
          <button 
            onClick={() => setSortOrder('asc')}
            className={cn("p-2 rounded-lg", sortOrder === 'asc' ? "bg-zinc-700" : "hover:bg-zinc-800")}
            title="Crescente"
          >
            <BarChartIcon size={20} className="rotate-180 scale-x-[-1]" />
          </button>
          <button 
            onClick={() => setSortOrder('desc')}
            className={cn("p-2 rounded-lg", sortOrder === 'desc' ? "bg-zinc-700" : "hover:bg-zinc-800")}
            title="Decrescente"
          >
            <BarChartIcon size={20} />
          </button>
          <button 
            onClick={() => setSortOrder('entryTime')}
            className={cn("p-2 rounded-lg", sortOrder === 'entryTime' ? "bg-zinc-700" : "hover:bg-zinc-800")}
            title="Ordem de Digitação"
          >
            <ListOrdered size={20} />
          </button>
          <div className="w-px bg-zinc-800 mx-1" />
          <button 
            onClick={toggleFullscreen}
            className="p-2 hover:bg-zinc-800 rounded-lg"
          >
            {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col p-8 pt-16">
        <motion.div 
          key={currentViewPhase}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-6"
        >
          <h2 className="text-zinc-500 font-bold uppercase tracking-[0.3em] mb-1">{game.name}</h2>
          <h1 className="text-8xl font-black tracking-tighter">FASE {currentViewPhase}</h1>
        </motion.div>

        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsBarChart data={chartData} margin={{ top: 60, right: 40, left: 40, bottom: 180 }}>
              <defs>
                <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis 
                dataKey="name" 
                stroke="#fff" 
                fontSize={18} 
                fontWeight="bold"
                tick={{ fill: '#fff' }}
                axisLine={false}
                tickLine={false}
                interval={0}
                angle={-90}
                textAnchor="end"
                height={160}
                dy={10}
              />
              <YAxis 
                stroke="#666" 
                fontSize={14}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => `$ ${val.toLocaleString()}`}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                contentStyle={{ 
                  backgroundColor: '#18181b', 
                  border: '1px solid #3f3f46',
                  borderRadius: '12px',
                  padding: '12px'
                }}
                formatter={(val: number) => [`$ ${val.toLocaleString()}`, 'Valor']}
              />
              <Bar 
                dataKey="value" 
                radius={[8, 8, 0, 0]}
                animationDuration={1500}
                animationEasing="ease-out"
              >
                {chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.value > 0 ? "#fff" : "rgba(255,255,255,0.1)"}
                    stroke={entry.value > 0 ? "#fff" : "transparent"}
                    strokeWidth={2}
                  />
                ))}
                <LabelList 
                  dataKey="value" 
                  position="top" 
                  formatter={(val: number) => val > 0 ? `$${val.toLocaleString()}` : ''}
                  style={{ fill: '#fff', fontSize: 16, fontWeight: '900' }}
                  offset={30}
                  angle={-90}
                />
              </Bar>
            </RechartsBarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Footer Info */}
      <div className="p-8 text-center text-zinc-600 font-medium text-sm border-t border-zinc-900">
        Use as setas do teclado ou passador de slides para navegar entre as fases. Pressione 'F' para tela cheia.
      </div>
    </div>
  );
}

