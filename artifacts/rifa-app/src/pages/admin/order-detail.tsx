import React, { useState } from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useGetOrder, useApproveOrder, useRejectOrder, useGetSettings, getGetOrderQueryKey } from "@workspace/api-client-react";
import { useRoute, Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, XCircle, ArrowLeft, Image as ImageIcon, ExternalLink } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AdminOrderDetail() {
  const [, params] = useRoute("/admin/orders/:id");
  const [, setLocation] = useLocation();
  const id = params?.id || "";

  const { data: order, isLoading } = useGetOrder(id, { query: { enabled: !!id, queryKey: getGetOrderQueryKey(id) } });
  const { data: settings } = useGetSettings();
  
  const approveMutation = useApproveOrder();
  const rejectMutation = useRejectOrder();

  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  if (isLoading || !order) {
    return <AdminLayout><div className="p-8">Cargando...</div></AdminLayout>;
  }

  const handleApprove = async () => {
    try {
      await approveMutation.mutateAsync({ id });
      toast.success("Orden aprobada exitosamente");
      // Send WhatsApp message
      const siteName = settings?.siteName || "Rifa.cr";
      const nums = order.ticketNumbers.join(", ");
      const msg = `¡Hola ${order.userInfo.name}! 🎉 Tu pago de ₡${order.totalAmount.toLocaleString()} en ${siteName} fue aprobado. Tus números son: ${nums}. ¡Mucha suerte!`;
      window.open(`https://wa.me/506${order.userInfo.phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } catch (e: any) {
      toast.error(e.message || "Error al aprobar");
    }
  };

  const handleReject = async () => {
    if (!rejectReason) {
      toast.error("Debes incluir un motivo de rechazo");
      return;
    }
    try {
      await rejectMutation.mutateAsync({ 
        id, 
        data: { reason: rejectReason } 
      });
      toast.success("Orden rechazada");
      setIsRejectDialogOpen(false);
      
      const siteName = settings?.siteName || "Rifa.cr";
      const msg = `Hola ${order.userInfo.name}. Hubo un inconveniente con tu pago en ${siteName}. Motivo: ${rejectReason}. Por favor contáctanos para solucionarlo.`;
      window.open(`https://wa.me/506${order.userInfo.phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } catch (e: any) {
      toast.error(e.message || "Error al rechazar");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved': return <Badge className="bg-green-500 hover:bg-green-600 text-lg py-1 px-4">Aprobada</Badge>;
      case 'rejected': return <Badge variant="destructive" className="text-lg py-1 px-4">Rechazada</Badge>;
      case 'pending': return <Badge className="bg-orange-500 hover:bg-orange-600 text-white text-lg py-1 px-4">Pendiente de Revisión</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" asChild className="-ml-4 text-muted-foreground">
          <Link href="/admin/orders">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver a Órdenes
          </Link>
        </Button>
        {getStatusBadge(order.status)}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Detalles de la Orden</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-muted-foreground">Rifa</Label>
                <div className="font-bold text-lg">{order.raffleTitle}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Fecha</Label>
                  <div className="font-medium">{format(new Date(order.createdAt), "dd MMM yyyy, h:mm a", { locale: es })}</div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Monto Total</Label>
                  <div className="font-bold text-xl text-primary">₡{order.totalAmount.toLocaleString('es-CR')}</div>
                </div>
              </div>
              
              <div>
                <Label className="text-muted-foreground mb-2 block">Números Reservados ({order.ticketNumbers.length})</Label>
                <div className="flex flex-wrap gap-2 bg-muted/50 p-4 rounded-lg">
                  {order.ticketNumbers.map(n => (
                    <span key={n} className="bg-background border border-border px-2 py-1 rounded font-bold">
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Datos del Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Nombre Completo</Label>
                  <div className="font-medium">{order.userInfo.name}</div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Cédula</Label>
                  <div className="font-medium">{order.userInfo.cedula}</div>
                </div>
              </div>
              <div>
                <Label className="text-muted-foreground">Teléfono</Label>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{order.userInfo.phone}</span>
                  <a 
                    href={`https://wa.me/506${order.userInfo.phone}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-green-500 hover:text-green-600 flex items-center text-sm ml-2 bg-green-50 px-2 py-1 rounded"
                  >
                    <SiWhatsapp className="w-4 h-4 mr-1" />
                    Chat
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>

          {order.status === 'pending' && (
            <div className="flex gap-4">
              <Button 
                className="flex-1 h-14 text-lg font-bold bg-green-600 hover:bg-green-700 text-white"
                onClick={handleApprove}
                disabled={approveMutation.isPending}
              >
                <CheckCircle2 className="w-6 h-6 mr-2" />
                Aprobar Orden
              </Button>
              <Button 
                variant="destructive" 
                className="flex-1 h-14 text-lg font-bold"
                onClick={() => setIsRejectDialogOpen(true)}
              >
                <XCircle className="w-6 h-6 mr-2" />
                Rechazar
              </Button>
            </div>
          )}

          {order.status === 'rejected' && order.rejectionReason && (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="p-4">
                <Label className="text-destructive font-bold flex items-center mb-1">
                  <XCircle className="w-4 h-4 mr-2" /> Motivo de Rechazo
                </Label>
                <p className="text-sm">{order.rejectionReason}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center">
                <ImageIcon className="w-5 h-5 mr-2" />
                Comprobante de Pago
              </CardTitle>
            </CardHeader>
            <CardContent>
              {order.paymentScreenshotUrl ? (
                <div className="rounded-xl overflow-hidden border border-border bg-muted relative group">
                  <img 
                    src={order.paymentScreenshotUrl} 
                    alt="Comprobante" 
                    className="w-full object-contain max-h-[800px]"
                  />
                  <a 
                    href={order.paymentScreenshotUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold gap-2"
                  >
                    <ExternalLink className="w-5 h-5" />
                    Abrir original
                  </a>
                </div>
              ) : (
                <div className="h-64 border-2 border-dashed border-border rounded-xl flex items-center justify-center text-muted-foreground">
                  No se subió comprobante
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar Orden</DialogTitle>
            <DialogDescription>
              Por favor indica el motivo del rechazo. Este mensaje puede ser enviado al cliente por WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="reason">Motivo (Ej. Comprobante ilegible, Monto incorrecto)</Label>
            <Textarea 
              id="reason"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              className="mt-2"
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRejectDialogOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleReject} disabled={rejectMutation.isPending || !rejectReason}>
              Confirmar Rechazo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
