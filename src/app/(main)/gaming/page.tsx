"use client";
import { useEffect, useState } from "react";
import { Gamepad2, RotateCcw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function GamingPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="card flex items-center gap-3 p-4">
        <span className="rounded-full bg-emerald-500/15 p-3 text-emerald-500"><Gamepad2 className="h-7 w-7" /></span>
        <div><h1 className="text-2xl font-bold">Gaming</h1><p className="text-sm text-muted-foreground">Quick games to play right in SocialHub.</p></div>
      </div>
      <Tabs defaultValue="ttt">
        <TabsList><TabsTrigger value="ttt">Tic-Tac-Toe</TabsTrigger><TabsTrigger value="memory">Memory Match</TabsTrigger></TabsList>
        <TabsContent value="ttt"><TicTacToe /></TabsContent>
        <TabsContent value="memory"><Memory /></TabsContent>
      </Tabs>
    </main>
  );
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = (b: (string | null)[]) => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]);

function bestMove(b: (string | null)[]): number {
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (const mark of ["O", "X"]) for (const i of free) { const t = [...b]; t[i] = mark; if (winner(t)) return i; }
  if (free.includes(4)) return 4;
  const corners = [0, 2, 6, 8].filter((c) => free.includes(c));
  return corners.length ? corners[Math.floor(Math.random() * corners.length)] : free[0];
}

function TicTacToe() {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [score, setScore] = useState({ you: 0, cpu: 0, draw: 0 });
  const win = winner(board);
  const full = board.every(Boolean);
  const done = !!win || full;

  useEffect(() => {
    if (!done) return;
    setScore((s) => (win ? (board[win[0]] === "X" ? { ...s, you: s.you + 1 } : { ...s, cpu: s.cpu + 1 }) : { ...s, draw: s.draw + 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  function play(i: number) {
    if (board[i] || done) return;
    const b = [...board];
    b[i] = "X";
    if (!winner(b) && b.some((v) => !v)) b[bestMove(b)] = "O";
    setBoard(b);
  }

  return (
    <div className="card space-y-4 p-4">
      <div className="flex justify-around text-center">
        <div><p className="text-2xl font-bold text-brand">{score.you}</p><p className="text-sm text-muted-foreground">You (X)</p></div>
        <div><p className="text-2xl font-bold">{score.draw}</p><p className="text-sm text-muted-foreground">Draws</p></div>
        <div><p className="text-2xl font-bold text-red-500">{score.cpu}</p><p className="text-sm text-muted-foreground">CPU (O)</p></div>
      </div>
      <div className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
        {board.map((v, i) => (
          <button key={i} onClick={() => play(i)} className={cn("flex aspect-square items-center justify-center rounded-xl bg-secondary text-5xl font-black transition hover:bg-accent", win?.includes(i) && "bg-emerald-500/20", v === "X" ? "text-brand" : "text-red-500")}>
            {v}
          </button>
        ))}
      </div>
      <p className="text-center font-semibold">{win ? (board[win[0]] === "X" ? "🎉 You win!" : "🤖 CPU wins") : full ? "🤝 It's a draw" : "Your move"}</p>
      <Button variant="secondary" className="w-full" onClick={() => setBoard(Array(9).fill(null))}><RotateCcw />New game</Button>
    </div>
  );
}

const ICONS = ["🍇", "🏔️", "⚽", "🎹", "📸", "🍷", "🧀", "🚀"];
const shuffle = () => [...ICONS, ...ICONS].map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.v);

function Memory() {
  const [cards, setCards] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  useEffect(() => setCards(shuffle()), []);

  function flip(i: number) {
    if (open.length === 2 || open.includes(i) || matched.includes(i)) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      if (cards[next[0]] === cards[next[1]]) { setMatched((m) => [...m, ...next]); setOpen([]); }
      else setTimeout(() => setOpen([]), 800);
    }
  }
  const won = cards.length > 0 && matched.length === cards.length;

  return (
    <div className="card space-y-4 p-4">
      <div className="flex items-center justify-between"><p className="font-semibold">Moves: {moves}</p>{won && <p className="flex items-center gap-1 font-bold text-emerald-500"><Trophy className="h-5 w-5" />Solved in {moves} moves!</p>}</div>
      <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">
        {cards.map((c, i) => {
          const shown = open.includes(i) || matched.includes(i);
          return (
            <button key={i} onClick={() => flip(i)} className={cn("flex aspect-square items-center justify-center rounded-xl text-3xl transition", shown ? "bg-secondary" : "bg-brand hover:bg-brand-dark", matched.includes(i) && "opacity-60")}>
              {shown ? c : ""}
            </button>
          );
        })}
      </div>
      <Button variant="secondary" className="w-full" onClick={() => { setCards(shuffle()); setOpen([]); setMatched([]); setMoves(0); }}><RotateCcw />Restart</Button>
    </div>
  );
}
