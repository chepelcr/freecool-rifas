import React from "react";
import { useGetAdminDashboard } from "@workspace/api-client-react";
import { AdminLayout } from "@/components/layout-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Ticket, DollarSign, ListOrdered, Users } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function AdminDashboard() {
  const { data, isLoading } = useGetAdminDashboard();

  if (isLoading || !data) {
    return (
      <AdminLayout>
        <div className="h-8 bg-muted rounded w-48 mb-8 animate-pulse"></div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {[1,2,3,4].map(i => <Card key={i} className="h-32 animate-pulse" />)}
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <Button asChild>
          <Link href="/admin/raffles/new">Crear Rifa</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-primary">₡{data.totalRevenue.toLocaleString('es-CR')}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Órdenes Pendientes</CardTitle>
            <ListOrdered className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.pendingVerifications}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Requieren revisión
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tickets Vendidos</CardTitle>
            <Ticket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.totalTicketsSold}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {data.totalTicketsAvailable} disponibles
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rifas Activas</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.activeRaffles}</div>
            <p className="text-xs text-muted-foreground mt-1">
              De {data.totalRaffles} totales
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Rendimiento por Rifa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {data.raffleMetrics.map(r => (
                <div key={r.raffleId} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate mr-4">{r.title}</span>
                    <span className="font-bold text-primary whitespace-nowrap">₡{r.totalRevenue.toLocaleString('es-CR')}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{r.ticketsSold} de {r.totalTickets} tickets</span>
                    {r.pendingOrders > 0 && <span className="text-orange-500 font-medium">{r.pendingOrders} pend.</span>}
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div 
                      className="bg-primary h-1.5 rounded-full" 
                      style={{ width: `${Math.min(100, (r.ticketsSold / r.totalTickets) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              {data.raffleMetrics.length === 0 && (
                <p className="text-muted-foreground text-sm text-center py-4">No hay datos suficientes.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Órdenes Recientes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/orders">Ver todas</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.recentOrders.map(order => (
                <Link key={order.id} href={`/admin/orders/${order.id}`}>
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors cursor-pointer">
                    <div className="overflow-hidden">
                      <p className="font-medium text-sm truncate">{order.userInfo.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{order.raffleTitle}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-none ml-4">
                      <span className="font-bold text-sm">₡{order.totalAmount.toLocaleString()}</span>
                      {order.status === 'pending' && <Badge className="bg-orange-500 text-[10px] px-1.5 py-0 h-4">Pendiente</Badge>}
                      {order.status === 'approved' && <Badge className="bg-green-500 text-[10px] px-1.5 py-0 h-4">Aprobada</Badge>}
                      {order.status === 'rejected' && <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">Rechazada</Badge>}
                    </div>
                  </div>
                </Link>
              ))}
              {data.recentOrders.length === 0 && (
                <p className="text-muted-foreground text-sm text-center py-4">No hay órdenes recientes.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
