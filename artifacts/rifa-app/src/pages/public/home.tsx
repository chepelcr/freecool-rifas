import React from "react";
import { Link } from "wouter";
import { useListRaffles, useGetSettings } from "@workspace/api-client-react";
import { PublicHeader, PublicFooter } from "@/components/layout-public";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Clock, Ticket, Award } from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";

export default function Home() {
  const { data: raffles, isLoading } = useListRaffles({ status: "active" });
  const { data: settings } = useGetSettings();

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-primary px-4 py-20 md:py-32 text-primary-foreground border-b-4 border-secondary">
          <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-[#700f24] opacity-90"></div>
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+CjxjaXJjbGUgY3g9IjIiIGN5PSIyIiByPSIyIiBmaWxsPSIjZmZmZmZmIiBmaWxsLW9wYWNpdHk9IjAuMSIvPgo8L3N2Zz4=')] bg-repeat opacity-20"></div>
          <div className="container mx-auto relative z-10 flex flex-col items-center text-center max-w-4xl">
            <Badge className="bg-secondary text-secondary-foreground hover:bg-secondary/90 mb-6 text-sm px-4 py-1">
              🎉 ¡Participá y Gana!
            </Badge>
            <h1 className="font-display text-5xl md:text-7xl font-extrabold tracking-tight mb-6 drop-shadow-md">
              {settings?.heroBannerText || "Tu suerte está a un click de distancia."}
            </h1>
            <p className="text-xl md:text-2xl text-primary-foreground/80 mb-10 max-w-2xl font-medium">
              Comprá tus números de la suerte rápido, seguro y por SINPE Móvil. 
            </p>
            <Button asChild size="lg" className="bg-secondary text-secondary-foreground hover:bg-secondary/90 text-lg h-14 px-8 rounded-full shadow-lg shadow-secondary/20 font-bold">
              <a href="#rifas-activas">Ver Rifas Activas</a>
            </Button>
          </div>
        </section>

        {/* Active Raffles */}
        <section id="rifas-activas" className="py-16 md:py-24 container mx-auto px-4">
          <div className="flex flex-col items-center mb-12 text-center">
            <h2 className="font-display text-4xl font-bold mb-4">Rifas Disponibles</h2>
            <div className="h-1.5 w-24 bg-secondary rounded-full"></div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse">
                  <div className="aspect-[4/3] bg-muted"></div>
                  <CardHeader><div className="h-6 bg-muted rounded w-3/4"></div></CardHeader>
                  <CardContent><div className="h-4 bg-muted rounded w-1/2 mb-4"></div></CardContent>
                </Card>
              ))}
            </div>
          ) : !raffles?.length ? (
            <div className="text-center py-20 bg-muted/50 rounded-2xl border border-dashed border-border">
              <Ticket className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="text-2xl font-bold text-muted-foreground mb-2">No hay rifas activas en este momento</h3>
              <p className="text-muted-foreground max-w-md mx-auto">Vuelve pronto para ver nuestras próximas oportunidades de ganar.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {raffles.map((raffle) => {
                const percentSold = Math.round((raffle.ticketsSold / raffle.totalTickets) * 100);
                const isDrawDateSet = !!raffle.drawDate;
                const daysLeft = isDrawDateSet ? differenceInDays(new Date(raffle.drawDate!), new Date()) : null;

                return (
                  <Card key={raffle.id} className="overflow-hidden group hover:shadow-xl transition-all duration-300 border-border hover:border-primary/20 flex flex-col">
                    <Link href={`/raffle/${raffle.id}`} className="block relative aspect-[4/3] overflow-hidden bg-muted">
                      {raffle.images && raffle.images.length > 0 ? (
                        <img 
                          src={raffle.images[0]} 
                          alt={raffle.title}
                          className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-primary/5 text-primary">
                          <Award className="w-16 h-16 opacity-20" />
                        </div>
                      )}
                      <div className="absolute top-4 right-4 bg-background/90 backdrop-blur-sm text-foreground font-bold px-3 py-1 rounded-full text-sm shadow-sm flex items-center gap-1.5 border border-border">
                        <Ticket className="w-4 h-4 text-primary" />
                        ₡{raffle.ticketPrice.toLocaleString('es-CR')}
                      </div>
                    </Link>
                    
                    <CardHeader className="pb-4 flex-none">
                      <CardTitle className="text-2xl font-display leading-tight line-clamp-2">
                        <Link href={`/raffle/${raffle.id}`} className="hover:text-primary transition-colors">
                          {raffle.title}
                        </Link>
                      </CardTitle>
                    </CardHeader>
                    
                    <CardContent className="pb-4 flex-1 flex flex-col justify-end">
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm font-medium">
                            <span className="text-muted-foreground">{percentSold}% vendido</span>
                            <span className="text-foreground">{raffle.ticketsSold} / {raffle.totalTickets}</span>
                          </div>
                          <Progress value={percentSold} className="h-2" />
                        </div>

                        {isDrawDateSet && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 p-2.5 rounded-lg">
                            <Clock className="w-4 h-4 text-primary" />
                            <span className="font-medium">
                              Sorteo: {format(new Date(raffle.drawDate!), "d MMM yyyy", { locale: es })}
                            </span>
                            {daysLeft !== null && daysLeft > 0 && (
                              <Badge variant="outline" className="ml-auto bg-background text-xs">
                                Faltan {daysLeft} días
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                    
                    <CardFooter className="pt-0">
                      <Button asChild className="w-full font-bold text-md h-12" size="lg">
                        <Link href={`/raffle/${raffle.id}`}>
                          Comprar Números
                        </Link>
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
