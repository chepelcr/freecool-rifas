import React, { useState, useMemo, useEffect, useRef } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useGetRaffle, useGetRaffleTickets, getGetRaffleQueryKey, getGetRaffleTicketsQueryKey } from "@workspace/api-client-react";
import { PublicHeader, PublicFooter } from "@/components/layout-public";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Award, Clock, Ticket, ChevronRight, Dices, AlertCircle, ChevronDown } from "lucide-react";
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

  const { data: raffle, isLoading: isRaffleLoading } = useGetRaffle(id, { query: { enabled: !!id, queryKey: getGetRaffleQueryKey(id) } });
  const { data: ticketsData, isLoading: isTicketsLoading } = useGetRaffleTickets(id, { query: { enabled: !!id, queryKey: getGetRaffleTicketsQueryKey(id) } });

  const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState("0");
  const [detailsOpen, setDetailsOpen] = useState(false);

  const tickets = ticketsData?.tickets || [];

  const ticketStatusMap = useMemo(() => {
    const map = new Map<string, string>();
    tickets.forEach(t => map.set(t.ticketNumber, t.status));
    return map;
  }, [tickets]);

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
        label: `${String(start).padStart(4, '0')}–${String(end).padStart(4, '0')}`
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
    const available: string[] = [];
    for (let i = 0; i < totalTickets; i++) {
      const numStr = String(i).padStart(4, '0');
      const st = ticketStatusMap.get(numStr);
      if ((!st || st === 'available') && !selectedNumbers.has(numStr)) {
        available.push(numStr);
      }
    }
    if (available.length < count) {
      toast.error(`Solo quedan ${available.length} números disponibles.`);
      count = available.length;
    }
    if (count === 0) return;
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    const picked = available.slice(0, count);
    setSelectedNumbers(prev => {
      const newSet = new Set(prev);
      picked.forEach(num => { if (newSet.size < 100) newSet.add(num); });
      return newSet;
    });
    toast.success(`Se seleccionaron ${picked.length} números al azar.`);
  };

  const handleCheckout = () => {
    if (selectedNumbers.size === 0) return;
    sessionStorage.setItem(`checkout_${id}`, JSON.stringify(Array.from(selectedNumbers)));
    setLocation(`/raffle/${id}/checkout`);
  };

  // ─── Loading skeleton ───────────────────────────────────────────────────────
  if (isRaffleLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <PublicHeader />
        <main className="flex-1 container mx-auto px-4 py-6 space-y-6">
          <Skeleton className="w-full h-8" />
          <Skeleton className="w-2/3 h-6" />
          <div className="grid lg:grid-cols-[1fr_400px] gap-8">
            <div className="space-y-4">
              <Skeleton className="aspect-video rounded-xl" />
              <Skeleton className="w-full h-32" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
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
            <Button asChild variant="outline"><Link href="/">Volver al inicio</Link></Button>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const percentSold = Math.round((raffle.ticketsSold / raffle.totalTickets) * 100);
  const totalPrice = selectedNumbers.size * raffle.ticketPrice;
  const hasSelection = selectedNumbers.size > 0;

  return (
    <>
      {/* Extra bottom padding on mobile so the CTA bar never hides content */}
      <div className={`min-h-screen flex flex-col bg-muted/20 transition-[padding] duration-300 ${hasSelection ? 'pb-32 lg:pb-0' : 'pb-0'}`}>
        <PublicHeader />

        {/* ── Mobile compact header strip ────────────────────────────────── */}
        <div className="lg:hidden sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border px-4 py-2 shadow-sm">
          <p className="text-xs text-muted-foreground truncate">{raffle.title}</p>
          <div className="flex items-center justify-between mt-0.5">
            <span className="font-display font-extrabold text-primary text-lg">
              ₡{raffle.ticketPrice.toLocaleString('es-CR')}
              <span className="text-xs font-normal text-muted-foreground ml-1">/ número</span>
            </span>
            {raffle.drawDate && (
              <span className="text-xs text-muted-foreground">
                Sorteo: {format(new Date(raffle.drawDate), "dd MMM yyyy", { locale: es })}
              </span>
            )}
          </div>
        </div>

        <main className="flex-1">
          <div className="container mx-auto px-4 py-4 lg:py-8">

            {/* Breadcrumb — desktop only */}
            <div className="hidden lg:flex items-center text-sm text-muted-foreground mb-6">
              <Link href="/" className="hover:text-primary transition-colors">Inicio</Link>
              <ChevronRight className="w-4 h-4 mx-1" />
              <span className="text-foreground font-medium truncate">{raffle.title}</span>
            </div>

            {/*
              Two-column on desktop (lg+).
              On mobile: grid section comes FIRST (order-1), info section second (order-2).
            */}
            <div className="flex flex-col lg:grid lg:grid-cols-[1fr_400px] xl:grid-cols-[1fr_420px] gap-6 lg:gap-10 xl:gap-14">

              {/* ── RIGHT / mobile-top: Number selection grid ──────────────── */}
              <div className="order-1 lg:order-2">
                <div className="lg:sticky lg:top-20">
                  <div className="bg-card border border-border rounded-2xl shadow-md overflow-hidden flex flex-col lg:max-h-[calc(100vh-120px)] lg:overflow-hidden">

                    {/* Grid header */}
                    <div className="p-4 border-b border-border bg-muted/30">
                      <h2 className="font-display text-xl font-bold mb-3">Elegí tus Números</h2>

                      {/* Random pickers */}
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { count: 1, label: "1 al Azar" },
                          { count: 3, label: "3 al Azar" },
                          { count: 5, label: "5 al Azar" },
                        ].map(({ count, label }) => (
                          <Button
                            key={count}
                            variant="outline"
                            size="sm"
                            className="border-primary/40 text-primary hover:bg-primary/10 font-semibold text-xs"
                            onClick={() => pickRandom(count)}
                          >
                            <Dices className="w-3.5 h-3.5 mr-1 shrink-0" />
                            {label}
                          </Button>
                        ))}
                      </div>

                      {/* Legend */}
                      <div className="flex justify-between items-center text-[11px] text-muted-foreground mt-3 px-1">
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm border border-border bg-background inline-block" /> Libre
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm bg-primary inline-block" /> Tuyo
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm bg-orange-400/60 inline-block" /> Pendiente
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm bg-muted-foreground/25 inline-block" /> Vendido
                        </span>
                      </div>
                    </div>

                    {/* Ticket grid */}
                    {isTicketsLoading ? (
                      <div className="p-10 flex justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                      </div>
                    ) : (
                      <Tabs value={activeTab} onValueChange={setActiveTab} className="lg:flex-1 flex flex-col lg:min-h-0">
                        {tabRanges.length > 1 && (
                          <div className="px-3 pt-2 pb-1 border-b border-border overflow-x-auto">
                            <TabsList className="w-max inline-flex h-auto p-1 bg-muted/50 gap-0.5">
                              {tabRanges.map((range) => (
                                <TabsTrigger
                                  key={range.id}
                                  value={range.id}
                                  className="px-2.5 py-1 text-[11px] font-medium data-[state=active]:bg-background data-[state=active]:shadow-sm rounded-md whitespace-nowrap"
                                >
                                  {range.label}
                                </TabsTrigger>
                              ))}
                            </TabsList>
                          </div>
                        )}

                        <div className="lg:flex-1 lg:overflow-y-auto p-3 lg:p-4">
                          {tabRanges.map((range) => (
                            <TabsContent key={range.id} value={range.id} className="mt-0">
                              <div className="grid grid-cols-5 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-5 xl:grid-cols-6 gap-1.5">
                                {Array.from({ length: range.end - range.start + 1 }).map((_, idx) => {
                                  const numInt = range.start + idx;
                                  const numStr = String(numInt).padStart(4, '0');
                                  const status = ticketStatusMap.get(numStr) || 'available';
                                  const isSelected = selectedNumbers.has(numStr);

                                  let cls = "h-9 sm:h-10 text-[11px] sm:text-xs font-semibold rounded-lg transition-all select-none touch-manipulation ";
                                  let disabled = false;

                                  if (isSelected) {
                                    cls += "bg-primary text-primary-foreground shadow-md shadow-primary/30 scale-105 z-10 ring-2 ring-primary/40";
                                  } else if (status === 'available') {
                                    cls += "bg-background border border-border hover:border-primary hover:bg-primary/5 active:scale-95";
                                  } else if (status === 'pending' || status === 'locked') {
                                    cls += "bg-orange-50 text-orange-400/60 border border-orange-200 cursor-not-allowed";
                                    disabled = true;
                                  } else {
                                    cls += "bg-muted/50 text-muted-foreground/30 cursor-not-allowed";
                                    disabled = true;
                                  }

                                  return (
                                    <button
                                      key={numStr}
                                      type="button"
                                      disabled={disabled}
                                      className={cls}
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

                    {/* Desktop checkout footer inside card */}
                    <div className="hidden lg:block border-t border-border p-4 bg-muted/30">
                      <div className="flex justify-between items-end mb-3">
                        <div>
                          <p className="text-xs text-muted-foreground font-medium mb-0.5">Seleccionados</p>
                          <p className="font-bold text-lg">{selectedNumbers.size} números</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground font-medium mb-0.5">Total</p>
                          <p className="font-display font-extrabold text-2xl text-primary">
                            ₡{totalPrice.toLocaleString('es-CR')}
                          </p>
                        </div>
                      </div>
                      <Button
                        className="w-full font-bold h-12 text-base"
                        disabled={!hasSelection}
                        onClick={handleCheckout}
                      >
                        Continuar al Pago
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── LEFT / mobile-bottom: Raffle info ──────────────────────── */}
              <div className="order-2 lg:order-1 space-y-5 lg:space-y-8">

                {/* Title — hidden on mobile (shown in sticky strip) */}
                <div className="hidden lg:block space-y-3">
                  <Badge variant="secondary" className="bg-secondary/20 text-secondary-foreground font-bold px-3 py-1 text-sm">
                    Activa
                  </Badge>
                  <h1 className="font-display text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight">
                    {raffle.title}
                  </h1>
                  {raffle.description && (
                    <p className="text-lg text-muted-foreground leading-relaxed">
                      {raffle.description}
                    </p>
                  )}
                </div>

                {/* Mobile: collapsible raffle details accordion */}
                <div className="lg:hidden bg-card border border-border rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between p-4 text-left"
                    onClick={() => setDetailsOpen(v => !v)}
                  >
                    <div>
                      <p className="font-display font-extrabold text-base">{raffle.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Ver descripción y premios</p>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-muted-foreground shrink-0 transition-transform duration-200 ${detailsOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {detailsOpen && (
                    <div className="px-4 pb-4 space-y-4 border-t border-border pt-4">
                      {raffle.description && (
                        <p className="text-sm text-muted-foreground leading-relaxed">{raffle.description}</p>
                      )}
                      {raffle.prizes && raffle.prizes.length > 0 && (
                        <div className="space-y-4">
                          <h3 className="font-bold flex items-center gap-2 text-sm">
                            <Award className="w-4 h-4 text-secondary" /> Premios
                          </h3>
                          {raffle.prizes.map((prize, idx) => (
                            <div key={idx} className="flex gap-3">
                              <div className="flex-none w-8 h-8 rounded-full bg-gradient-to-br from-secondary to-primary/80 flex items-center justify-center text-white font-bold text-sm">
                                {prize.place}
                              </div>
                              <div>
                                <p className="font-semibold text-sm">{prize.name}</p>
                                {prize.details?.map((d, di) => (
                                  <p key={di} className="text-xs text-muted-foreground mt-0.5">• {d}</p>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Images carousel */}
                {raffle.images && raffle.images.length > 0 && (
                  <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
                    <Carousel className="w-full">
                      <CarouselContent>
                        {raffle.images.map((img, idx) => (
                          <CarouselItem key={idx}>
                            <div className="aspect-video w-full bg-muted flex items-center justify-center">
                              <img src={img} alt={`Imagen ${idx + 1}`} className="w-full h-full object-contain" />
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

                {/* Progress & info cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <Ticket className="w-4 h-4 text-primary" /> Progreso de Venta
                      </div>
                      <span className="font-display font-bold text-primary">{percentSold}%</span>
                    </div>
                    <Progress value={percentSold} className="h-2.5" />
                    <p className="text-xs text-muted-foreground">
                      {raffle.ticketsSold} vendidos de {raffle.totalTickets} totales
                    </p>
                  </div>

                  <div className="bg-card border border-border rounded-xl p-4 shadow-sm space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-secondary/20 flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4 text-secondary-foreground" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-medium">Fecha del Sorteo</p>
                        <p className="font-bold text-sm">
                          {raffle.drawDate ? format(new Date(raffle.drawDate), "dd 'de' MMMM, yyyy", { locale: es }) : "Por definir"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Ticket className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-medium">Valor del Número</p>
                        <p className="font-bold text-sm">₡{raffle.ticketPrice.toLocaleString('es-CR')}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Prizes — desktop only (mobile shows in accordion above) */}
                {raffle.prizes && raffle.prizes.length > 0 && (
                  <div className="hidden lg:block bg-card border border-border rounded-xl p-6 shadow-sm">
                    <h3 className="text-2xl font-display font-bold mb-6 flex items-center gap-2">
                      <Award className="w-7 h-7 text-secondary" /> Premios
                    </h3>
                    <div className="space-y-6">
                      {raffle.prizes.map((prize, idx) => (
                        <div key={idx} className="flex gap-4">
                          <div className="flex-none w-12 h-12 rounded-full bg-gradient-to-br from-secondary to-primary/80 flex items-center justify-center text-white font-bold text-xl shadow-inner">
                            {prize.place}
                          </div>
                          <div className="flex-1 pt-1">
                            <h4 className="font-bold text-lg leading-tight">{prize.name}</h4>
                            {prize.details?.map((detail, dIdx) => (
                              <p key={dIdx} className="text-sm text-muted-foreground mt-1 flex items-start gap-2">
                                <span className="w-1 h-1 rounded-full bg-primary/50 mt-2 shrink-0" />
                                {detail}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        </main>

        <PublicFooter />
      </div>

      {/* ── Mobile floating CTA — slides up on first selection ────────────── */}
      <div
        className={`
          lg:hidden fixed bottom-0 left-0 right-0 z-50
          bg-background/97 backdrop-blur-lg border-t border-border
          shadow-[0_-8px_32px_rgba(0,0,0,0.12)]
          transition-transform duration-300 ease-out
          ${hasSelection ? 'translate-y-0' : 'translate-y-full'}
        `}
        aria-hidden={!hasSelection}
      >
        <div className="safe-area-inset-bottom px-4 pt-3 pb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Ticket className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground leading-none">Seleccionados</p>
                <p className="font-bold text-sm leading-tight">{selectedNumbers.size} número{selectedNumbers.size !== 1 ? 's' : ''}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground leading-none">Total</p>
              <p className="font-display font-extrabold text-2xl text-primary leading-tight">
                ₡{totalPrice.toLocaleString('es-CR')}
              </p>
            </div>
          </div>
          <Button
            className="w-full h-12 font-bold text-base shadow-lg shadow-primary/20"
            onClick={handleCheckout}
          >
            Pagar Ahora →
          </Button>
        </div>
      </div>
    </>
  );
}
