import React, { useState, useMemo, useEffect, useRef } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useGetRaffle, useGetRaffleTickets } from "@workspace/api-client-react";
import { PublicHeader, PublicFooter } from "@/components/layout-public";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Award, Clock, Ticket, ChevronRight, Dices, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { toast } from "sonner";

const TICKETS_PER_TAB = 1000;

export default function RaffleDetail() {
  const [, params] = useRoute("/raffle/:id");
  const [, setLocation] = useLocation();
  const id = params?.id || "";

  const { data: raffle, isLoading: isRaffleLoading } = useGetRaffle(id, { query: { enabled: !!id } });
  const { data: ticketsData, isLoading: isTicketsLoading } = useGetRaffleTickets(id, { query: { enabled: !!id } });

  const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState("0");

  const tickets = ticketsData?.tickets || [];
  
  // Create a map for fast lookup of ticket status
  const ticketStatusMap = useMemo(() => {
    const map = new Map<string, string>();
    tickets.forEach(t => map.set(t.ticketNumber, t.status));
    return map;
  }, [tickets]);

  // Group into tabs (0-999, 1000-1999, etc.) based on totalTickets
  const totalTickets = raffle?.totalTickets || 0;
  const tabRanges = useMemo(() => {
    const ranges = [];
    const numTabs = Math.ceil(totalTickets / TICKETS_PER_TAB);
    for (let i = 0; i < numTabs; i++) {
      const start = i * TICKETS_PER_TAB;
      const end = Math.min((i + 1) * TICKETS_PER_TAB - 1, totalTickets - 1);
      ranges.push({
        id: i.toString(),
        start,
        end,
        label: `${String(start).padStart(4, '0')} - ${String(end).padStart(4, '0')}`
      });
    }
    return ranges;
  }, [totalTickets]);

  const toggleNumber = (numStr: string) => {
    const status = ticketStatusMap.get(numStr) || 'available';
    if (status !== 'available') {
      toast.error("Este número ya no está disponible.");
      return;
    }
    
    setSelectedNumbers(prev => {
      const newSet = new Set(prev);
      if (newSet.has(numStr)) {
        newSet.delete(numStr);
      } else {
        if (newSet.size >= 100) {
          toast.error("Solo puedes seleccionar hasta 100 números a la vez.");
          return prev;
        }
        newSet.add(numStr);
      }
      return newSet;
    });
  };

  const pickRandom = (count: number) => {
    const available = [];
    for (let i = 0; i < totalTickets; i++) {
      const numStr = String(i).padStart(4, '0');
      if (!ticketStatusMap.has(numStr) || ticketStatusMap.get(numStr) === 'available') {
        if (!selectedNumbers.has(numStr)) {
          available.push(numStr);
        }
      }
    }

    if (available.length < count) {
      toast.error(`Solo quedan ${available.length} números disponibles.`);
      count = available.length;
    }

    if (count === 0) return;

    // Fisher-Yates shuffle to pick random elements
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }

    const picked = available.slice(0, count);
    setSelectedNumbers(prev => {
      const newSet = new Set(prev);
      picked.forEach(num => {
        if (newSet.size < 100) newSet.add(num);
      });
      return newSet;
    });
    
    toast.success(`Se seleccionaron ${picked.length} números al azar.`);
  };

  const handleCheckout = () => {
    if (selectedNumbers.size === 0) return;
    
    // Store selected numbers in sessionStorage to pass to checkout page
    sessionStorage.setItem(`checkout_${id}`, JSON.stringify(Array.from(selectedNumbers)));
    setLocation(`/raffle/${id}/checkout`);
  };

  if (isRaffleLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <PublicHeader />
        <main className="flex-1 container mx-auto px-4 py-8">
          <Skeleton className="w-full h-8 mb-4" />
          <Skeleton className="w-2/3 h-6 mb-8" />
          <div className="grid md:grid-cols-2 gap-8">
            <Skeleton className="aspect-square rounded-xl" />
            <div className="space-y-4">
              <Skeleton className="w-full h-12" />
              <Skeleton className="w-full h-12" />
              <Skeleton className="w-full h-12" />
            </div>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (!raffle) {
    return (
      <div className="min-h-screen flex flex-col">
        <PublicHeader />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">Rifa no encontrada</h1>
            <Button asChild variant="outline">
              <Link href="/">Volver al inicio</Link>
            </Button>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const percentSold = Math.round((raffle.ticketsSold / raffle.totalTickets) * 100);
  const totalPrice = selectedNumbers.size * raffle.ticketPrice;

  return (
    <div className="min-h-screen flex flex-col bg-muted/20 pb-24 md:pb-0">
      <PublicHeader />
      
      <main className="flex-1">
        <div className="container mx-auto px-4 py-8">
          {/* Breadcrumb */}
          <div className="flex items-center text-sm text-muted-foreground mb-6">
            <Link href="/" className="hover:text-primary transition-colors">Inicio</Link>
            <ChevronRight className="w-4 h-4 mx-1" />
            <span className="text-foreground font-medium truncate">{raffle.title}</span>
          </div>

          <div className="grid lg:grid-cols-[1fr_400px] gap-8 xl:gap-12">
            
            {/* Left Column: Info & Details */}
            <div className="space-y-8">
              <div className="space-y-4">
                <Badge variant="secondary" className="bg-secondary/20 text-secondary-foreground font-bold px-3 py-1 text-sm">
                  Activa
                </Badge>
                <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight leading-tight text-foreground">
                  {raffle.title}
                </h1>
                
                {raffle.description && (
                  <p className="text-lg text-muted-foreground leading-relaxed whitespace-pre-wrap">
                    {raffle.description}
                  </p>
                )}
              </div>

              {/* Images Carousel */}
              {raffle.images && raffle.images.length > 0 && (
                <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
                  <Carousel className="w-full">
                    <CarouselContent>
                      {raffle.images.map((img, idx) => (
                        <CarouselItem key={idx}>
                          <div className="aspect-video md:aspect-[16/9] w-full relative bg-muted flex items-center justify-center">
                            <img 
                              src={img} 
                              alt={`Imagen ${idx + 1}`} 
                              className="w-full h-full object-contain"
                            />
                          </div>
                        </CarouselItem>
                      ))}
                    </CarouselContent>
                    {raffle.images.length > 1 && (
                      <>
                        <CarouselPrevious className="left-4" />
                        <CarouselNext className="right-4" />
                      </>
                    )}
                  </Carousel>
                </div>
              )}

              {/* Progress & Info */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-foreground font-bold">
                      <Ticket className="w-5 h-5 text-primary" />
                      <span>Progreso de Venta</span>
                    </div>
                    <span className="font-display font-bold text-lg text-primary">{percentSold}%</span>
                  </div>
                  <Progress value={percentSold} className="h-3" />
                  <p className="text-sm text-muted-foreground">
                    {raffle.ticketsSold} vendidos de {raffle.totalTickets} totales
                  </p>
                </div>

                <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-secondary-foreground" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground font-medium">Fecha del Sorteo</p>
                      <p className="font-bold text-foreground">
                        {raffle.drawDate ? format(new Date(raffle.drawDate), "dd 'de' MMMM, yyyy", { locale: es }) : "Por definir"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Ticket className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground font-medium">Valor del Número</p>
                      <p className="font-bold text-foreground">
                        ₡{raffle.ticketPrice.toLocaleString('es-CR')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Prizes List */}
              {raffle.prizes && raffle.prizes.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
                  <h3 className="text-2xl font-display font-bold mb-6 flex items-center gap-2">
                    <Award className="w-7 h-7 text-secondary" />
                    Premios
                  </h3>
                  <div className="space-y-6">
                    {raffle.prizes.map((prize, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="flex-none w-12 h-12 rounded-full bg-gradient-to-br from-secondary to-primary/80 flex items-center justify-center text-white font-bold text-xl shadow-inner">
                          {prize.place}
                        </div>
                        <div className="flex-1 pt-1">
                          <h4 className="font-bold text-lg text-foreground leading-tight">{prize.name}</h4>
                          {prize.details && prize.details.length > 0 && (
                            <ul className="mt-2 space-y-1">
                              {prize.details.map((detail, dIdx) => (
                                <li key={dIdx} className="text-sm text-muted-foreground flex items-start gap-2">
                                  <span className="w-1 h-1 rounded-full bg-primary/50 mt-1.5 flex-none" />
                                  <span>{detail}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Number Selection Grid */}
            <div className="space-y-4">
              <div className="sticky top-20 bg-card border border-border rounded-xl shadow-md overflow-hidden flex flex-col max-h-[calc(100vh-100px)]">
                <div className="p-4 md:p-6 border-b border-border bg-muted/30">
                  <h2 className="font-display text-2xl font-bold mb-2">Elegí tus Números</h2>
                  <div className="flex gap-2 mb-4">
                    <Button 
                      variant="secondary" 
                      className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90 font-bold"
                      onClick={() => pickRandom(1)}
                    >
                      <Dices className="w-4 h-4 mr-2" />
                      1 al Azar
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1 border-primary text-primary hover:bg-primary/10 font-bold"
                      onClick={() => pickRandom(3)}
                    >
                      <Dices className="w-4 h-4 mr-2" />
                      3 al Azar
                    </Button>
                  </div>
                  
                  {/* Legend */}
                  <div className="flex justify-between items-center text-xs px-2 mt-4">
                    <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full border border-border bg-background"></span> Libre</div>
                    <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-primary shadow-sm"></span> Tuyo</div>
                    <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-orange-400 opacity-50"></span> Pend.</div>
                    <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-muted-foreground opacity-30"></span> Vend.</div>
                  </div>
                </div>

                {isTicketsLoading ? (
                  <div className="p-8 flex justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : (
                  <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                    <div className="px-2 pt-2 border-b border-border overflow-x-auto">
                      <TabsList className="w-max inline-flex h-auto p-1 bg-muted/50 rounded-lg mb-2">
                        {tabRanges.map((range) => (
                          <TabsTrigger 
                            key={range.id} 
                            value={range.id}
                            className="px-3 py-1.5 text-xs font-medium data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-md"
                          >
                            {range.label}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                      {tabRanges.map((range) => (
                        <TabsContent key={range.id} value={range.id} className="mt-0 h-full">
                          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                            {Array.from({ length: range.end - range.start + 1 }).map((_, idx) => {
                              const numInt = range.start + idx;
                              const numStr = String(numInt).padStart(4, '0');
                              const status = ticketStatusMap.get(numStr) || 'available';
                              const isSelected = selectedNumbers.has(numStr);

                              // Base styles for button
                              let btnClass = "h-10 text-sm font-medium rounded-md transition-all ";
                              let isDisabled = false;

                              if (isSelected) {
                                btnClass += "bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-105 z-10";
                              } else if (status === 'available') {
                                btnClass += "bg-background border border-border hover:border-primary hover:text-primary text-foreground";
                              } else if (status === 'pending' || status === 'locked') {
                                btnClass += "bg-orange-400/20 text-orange-600/50 border border-orange-400/20 cursor-not-allowed";
                                isDisabled = true;
                              } else {
                                // sold
                                btnClass += "bg-muted text-muted-foreground/30 cursor-not-allowed opacity-50";
                                isDisabled = true;
                              }

                              return (
                                <button
                                  key={numStr}
                                  type="button"
                                  disabled={isDisabled}
                                  className={btnClass}
                                  onClick={() => toggleNumber(numStr)}
                                >
                                  {numStr}
                                </button>
                              );
                            })}
                          </div>
                        </TabsContent>
                      ))}
                    </div>
                  </Tabs>
                )}
                
                {/* Desktop Checkout Footer inside card */}
                <div className="hidden md:block border-t border-border p-4 bg-muted/30">
                  <div className="flex justify-between items-end mb-4">
                    <div>
                      <p className="text-sm text-muted-foreground font-medium mb-1">Seleccionados</p>
                      <p className="font-bold text-lg">{selectedNumbers.size}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground font-medium mb-1">Total</p>
                      <p className="font-display font-extrabold text-2xl text-primary">
                        ₡{totalPrice.toLocaleString('es-CR')}
                      </p>
                    </div>
                  </div>
                  <Button 
                    className="w-full font-bold h-12 text-lg" 
                    size="lg"
                    disabled={selectedNumbers.size === 0}
                    onClick={handleCheckout}
                  >
                    Continuar al Pago
                  </Button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>

      <PublicFooter />

      {/* Mobile Sticky Footer */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 backdrop-blur-md p-4 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] z-50 transform transition-transform">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-bold text-base px-3 py-1">
              {selectedNumbers.size} <span className="hidden sm:inline ml-1">núms</span>
            </Badge>
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground mr-2 font-medium">Total:</span>
            <span className="font-display font-extrabold text-xl text-primary">
              ₡{totalPrice.toLocaleString('es-CR')}
            </span>
          </div>
        </div>
        <Button 
          className="w-full font-bold h-12 text-lg shadow-lg" 
          disabled={selectedNumbers.size === 0}
          onClick={handleCheckout}
        >
          Pagar Ahora
        </Button>
      </div>

    </div>
  );
}
