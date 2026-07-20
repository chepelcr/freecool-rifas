import React, { useState } from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useListOrders, useGetRaffle } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Search, Eye, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function AdminOrders() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: orders, isLoading } = useListOrders(
    statusFilter !== "all" ? { status: statusFilter as any } : undefined
  );

  const filteredOrders = orders?.filter(o => 
    o.userInfo.name.toLowerCase().includes(search.toLowerCase()) || 
    o.userInfo.cedula.includes(search) ||
    o.id.includes(search)
  ) || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved': return <Badge className="bg-green-500 hover:bg-green-600">Aprobada</Badge>;
      case 'rejected': return <Badge variant="destructive">Rechazada</Badge>;
      case 'pending': return <Badge className="bg-orange-500 hover:bg-orange-600 text-white">Pendiente</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
        <h1 className="text-3xl font-display font-bold">Bandeja de Órdenes</h1>
      </div>

      <Card className="mb-8">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por nombre, cédula o ID..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="approved">Aprobadas</SelectItem>
                <SelectItem value="rejected">Rechazadas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Rifa</TableHead>
                <TableHead>Monto</TableHead>
                <TableHead>Números</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">Cargando órdenes...</TableCell>
                </TableRow>
              ) : filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No se encontraron órdenes
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map(order => (
                  <TableRow key={order.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => window.location.href=`/admin/orders/${order.id}`}>
                    <TableCell className="whitespace-nowrap text-muted-foreground text-sm">
                      {format(new Date(order.createdAt), "dd MMM, HH:mm", { locale: es })}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{order.userInfo.name}</div>
                      <div className="text-xs text-muted-foreground">{order.userInfo.phone}</div>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {order.raffleTitle}
                    </TableCell>
                    <TableCell className="font-bold">
                      ₡{order.totalAmount.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{order.ticketNumbers.length} nums</Badge>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(order.status)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/admin/orders/${order.id}`} onClick={e => e.stopPropagation()}>
                          <Eye className="w-4 h-4" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </AdminLayout>
  );
}
