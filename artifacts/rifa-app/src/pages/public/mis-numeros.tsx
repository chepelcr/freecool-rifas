import React, { useState } from "react";
import { PublicHeader, PublicFooter } from "@/components/layout-public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, SearchX, Ticket } from "lucide-react";
import { useLookupOrders, getLookupOrdersQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function MisNumeros() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmitQuery] = useState("");
  
  const { data: orders, isLoading } = useLookupOrders(
    { query: submittedQuery },
    { query: { enabled: submittedQuery.length >= 8, queryKey: getLookupOrdersQueryKey({ query: submittedQuery }) } }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 8) {
      setSubmitQuery(query.trim());
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-500 hover:bg-green-600 text-white border-transparent">Aprobada</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rechazada</Badge>;
      default:
        return <Badge className="bg-orange-400 hover:bg-orange-500 text-white border-transparent">En Revisión</Badge>;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/20">
      <PublicHeader />
      
      <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center mb-10">
          <h1 className="font-display text-4xl font-bold mb-4">Consultar Mis Números</h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Ingresá tu número de teléfono (8 dígitos) o tu número de cédula (9 dígitos) para ver el estado de tus compras.
          </p>
        </div>

        <Card className="mb-12 shadow-md border-border/50 overflow-hidden">
          <div className="bg-primary/5 p-6 border-b border-border">
            <form onSubmit={handleSearch} className="flex gap-3 max-w-2xl mx-auto">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input 
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Teléfono o Cédula..." 
                  className="pl-10 h-12 text-lg bg-background"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 px-8 font-bold" disabled={query.length < 8 || isLoading}>
                {isLoading ? "Buscando..." : "Buscar"}
              </Button>
            </form>
          </div>

          <CardContent className="p-0">
            {submittedQuery && !isLoading && (!orders || orders.length === 0) ? (
              <div className="py-16 px-4 text-center">
                <SearchX className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-30" />
                <h3 className="text-xl font-bold mb-2">No encontramos órdenes</h3>
                <p className="text-muted-foreground">
                  No hay compras registradas con el dato "{submittedQuery}". Verifica que esté bien escrito o prueba con otro dato.
                </p>
              </div>
            ) : orders && orders.length > 0 ? (
              <div className="divide-y divide-border">
                {orders.map((order) => (
                  <div key={order.id} className="p-6 md:p-8 hover:bg-muted/30 transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-bold text-xl font-display">{order.raffleTitle}</h3>
                          {getStatusBadge(order.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Comprado el {format(new Date(order.createdAt), "dd MMM yyyy, h:mm a", { locale: es })}
                        </p>
                      </div>
                      <div className="text-left md:text-right bg-background p-3 rounded-lg border border-border md:bg-transparent md:p-0 md:border-none">
                        <p className="text-sm text-muted-foreground">Total pagado</p>
                        <p className="font-display font-bold text-xl text-primary">
                          ₡{order.totalAmount.toLocaleString('es-CR')}
                        </p>
                      </div>
                    </div>

                    {order.status === 'rejected' && order.rejectionReason && (
                      <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md mb-4 border border-destructive/20">
                        <span className="font-bold">Motivo de rechazo:</span> {order.rejectionReason}
                      </div>
                    )}

                    <div>
                      <p className="text-sm font-medium mb-2 flex items-center gap-2">
                        <Ticket className="w-4 h-4 text-muted-foreground" />
                        Tus {order.ticketNumbers.length} números:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {order.ticketNumbers.map(n => (
                          <span key={n} className="bg-card border border-border shadow-sm px-3 py-1.5 rounded-md font-bold text-foreground">
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>

      <PublicFooter />
    </div>
  );
}
