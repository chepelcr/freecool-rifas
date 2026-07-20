import React from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useListRaffles } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { Ticket, Edit, Award, Settings2 } from "lucide-react";
import { format } from "date-fns";

export default function AdminRaffles() {
  const { data: raffles, isLoading } = useListRaffles();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return <Badge className="bg-green-500 hover:bg-green-600">Activa</Badge>;
      case 'paused': return <Badge className="bg-orange-500 hover:bg-orange-600">Pausada</Badge>;
      case 'completed': return <Badge variant="secondary">Completada</Badge>;
      case 'draft': return <Badge variant="outline">Borrador</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
        <h1 className="text-3xl font-display font-bold">Gestión de Rifas</h1>
        <Button asChild size="lg" className="font-bold">
          <Link href="/admin/raffles/new">Crear Nueva Rifa</Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4">
          {[1,2,3].map(i => <Card key={i} className="h-32 animate-pulse" />)}
        </div>
      ) : !raffles || raffles.length === 0 ? (
        <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border">
          <Ticket className="w-12 h-12 mx-auto text-muted-foreground opacity-50 mb-4" />
          <h3 className="text-lg font-bold mb-2">No hay rifas creadas</h3>
          <p className="text-muted-foreground mb-4">Crea tu primera rifa para empezar a vender.</p>
          <Button asChild>
            <Link href="/admin/raffles/new">Crear Rifa</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {raffles.map(raffle => {
            const percentSold = Math.round((raffle.ticketsSold / raffle.totalTickets) * 100);
            
            return (
              <Card key={raffle.id} className="overflow-hidden">
                <div className="flex flex-col md:flex-row">
                  <div className="md:w-48 h-48 md:h-auto bg-muted flex-none relative">
                    {raffle.images?.[0] ? (
                      <img src={raffle.images[0]} alt={raffle.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Award className="w-8 h-8 text-muted-foreground opacity-30" />
                      </div>
                    )}
                  </div>
                  
                  <CardContent className="flex-1 p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-2 gap-4">
                        <h3 className="text-xl font-bold font-display line-clamp-1">{raffle.title}</h3>
                        <div className="flex-none">{getStatusBadge(raffle.status)}</div>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Valor</p>
                          <p className="font-bold">₡{raffle.ticketPrice.toLocaleString('es-CR')}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Sorteo</p>
                          <p className="font-bold">{raffle.drawDate ? format(new Date(raffle.drawDate), "dd/MM/yyyy") : "N/A"}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-muted-foreground flex justify-between mb-1">
                            <span>Progreso ({percentSold}%)</span>
                            <span>{raffle.ticketsSold} / {raffle.totalTickets}</span>
                          </p>
                          <Progress value={percentSold} className="h-2" />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex justify-end gap-2 pt-4 border-t border-border mt-auto">
                      {raffle.status === 'active' && percentSold >= (raffle.minimumSoldPercentage || 0) && (
                        <Button asChild variant="secondary" className="font-bold text-secondary-foreground">
                          <Link href={`/admin/orders/${raffle.id}/draw`}>
                            <Award className="w-4 h-4 mr-2" /> 
                            Realizar Sorteo
                          </Link>
                        </Button>
                      )}
                      <Button asChild variant="outline">
                        <Link href={`/admin/raffles/${raffle.id}/edit`}>
                          <Settings2 className="w-4 h-4 mr-2" />
                          Configurar
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
