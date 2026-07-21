import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useRoute, Link } from "wouter";
import { useGetRaffle, useRunDraw, getGetRaffleQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Trophy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";

export default function AdminDraw() {
  const [, params] = useRoute("/admin/orders/:id/draw");
  const id = params?.id || "";

  const { data: raffle, isLoading } = useGetRaffle(id, { query: { enabled: !!id, queryKey: getGetRaffleQueryKey(id) } });
  const runDrawMutation = useRunDraw();

  const [isDrawing, setIsDrawing] = useState(false);
  const [winner, setWinner] = useState<{ number: string, name: string } | null>(null);
  const [displayNumber, setDisplayNumber] = useState("0000");

  useEffect(() => {
    if (raffle && raffle.winnerTicketNumber && raffle.winnerName) {
      setWinner({ number: raffle.winnerTicketNumber, name: raffle.winnerName });
      setDisplayNumber(raffle.winnerTicketNumber);
    }
  }, [raffle]);

  const handleDraw = async () => {
    setIsDrawing(true);
    // Visual effect: spin numbers
    const duration = 3000;
    const end = Date.now() + duration;

    const frame = () => {
      setDisplayNumber(Math.floor(Math.random() * 10000).toString().padStart(4, '0'));
      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();

    try {
      const result = await runDrawMutation.mutateAsync({ id });
      
      setTimeout(() => {
        setIsDrawing(false);
        setWinner({ number: result.winnerTicketNumber, name: result.winnerName });
        setDisplayNumber(result.winnerTicketNumber);
        
        // Fire confetti
        const myCanvas = document.createElement('canvas');
        myCanvas.style.position = 'fixed';
        myCanvas.style.inset = '0';
        myCanvas.style.width = '100vw';
        myCanvas.style.height = '100vh';
        myCanvas.style.pointerEvents = 'none';
        myCanvas.style.zIndex = '9999';
        document.body.appendChild(myCanvas);
        
        const myConfetti = confetti.create(myCanvas, {
          resize: true,
          useWorker: true
        });
        
        myConfetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#E11D48', '#FFD700', '#22C55E']
        });
        
        setTimeout(() => document.body.removeChild(myCanvas), 5000);
        
      }, duration);
      
    } catch (err: any) {
      setIsDrawing(false);
      toast.error(err.message || "Error al realizar el sorteo");
      setDisplayNumber("----");
    }
  };

  if (isLoading || !raffle) return <AdminLayout>Cargando...</AdminLayout>;

  return (
    <AdminLayout>
      <div className="mb-8">
        <Button variant="ghost" asChild className="-ml-4 mb-4 text-muted-foreground">
          <Link href="/admin/raffles">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Link>
        </Button>
        <h1 className="text-3xl font-display font-bold">Gran Sorteo</h1>
        <p className="text-muted-foreground text-lg">{raffle.title}</p>
      </div>

      <div className="max-w-3xl mx-auto flex flex-col items-center justify-center py-12">
        
        <div className="relative bg-card border border-border shadow-2xl rounded-3xl p-12 w-full text-center overflow-hidden mb-12">
          {/* Decorative background elements */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-secondary/20 rounded-full blur-3xl"></div>

          <h2 className="text-xl font-medium text-muted-foreground mb-8 uppercase tracking-widest">Número Ganador</h2>
          
          <div className="flex justify-center gap-4 mb-12 relative z-10">
            {displayNumber.split('').map((digit, i) => (
              <div 
                key={i} 
                className="w-20 h-28 md:w-24 md:h-32 bg-background border-4 border-primary rounded-xl flex items-center justify-center shadow-inner"
              >
                <span className="font-display font-black text-6xl md:text-8xl text-foreground">
                  {digit}
                </span>
              </div>
            ))}
          </div>

          {winner && !isDrawing && (
            <div className="animate-in fade-in zoom-in duration-500 relative z-10">
              <Trophy className="w-16 h-16 text-secondary mx-auto mb-4" />
              <p className="text-2xl text-muted-foreground mb-2">¡Felicidades!</p>
              <p className="font-display font-extrabold text-4xl text-primary">{winner.name}</p>
            </div>
          )}
        </div>

        {!winner && (
          <Button 
            size="lg" 
            className="h-20 px-12 text-2xl font-black rounded-full shadow-[0_0_40px_hsl(var(--secondary)/0.5)] bg-secondary text-secondary-foreground hover:bg-secondary/90 hover:scale-105 transition-all"
            onClick={handleDraw}
            disabled={isDrawing}
          >
            <Sparkles className="w-8 h-8 mr-3" />
            {isDrawing ? "Sorteando..." : "Realizar Sorteo"}
          </Button>
        )}
      </div>
    </AdminLayout>
  );
}
