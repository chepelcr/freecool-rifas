import React, { useState, useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { useGetRaffle, useLockTickets, useCreateOrder, useUploadFile, useGetSettings, getGetRaffleQueryKey } from "@workspace/api-client-react";
import { PublicHeader, PublicFooter } from "@/components/layout-public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { AlertCircle, Copy, CheckCircle2, ChevronRight, ArrowLeft, UploadCloud, Ticket } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";

const checkoutSchema = z.object({
  name: z.string().min(3, "El nombre completo es requerido"),
  phone: z.string().min(8, "Ingresa un teléfono válido"),
  cedula: z.string().min(9, "La cédula es requerida")
});

type CheckoutForm = z.infer<typeof checkoutSchema>;

export default function Checkout() {
  const [, params] = useRoute("/raffle/:id/checkout");
  const [, setLocation] = useLocation();
  const id = params?.id || "";

  const { data: raffle, isLoading: isRaffleLoading } = useGetRaffle(id, { query: { enabled: !!id, queryKey: getGetRaffleQueryKey(id) } });
  const { data: settings } = useGetSettings();
  
  const lockMutation = useLockTickets();
  const orderMutation = useCreateOrder();
  const uploadMutation = useUploadFile();

  const [selectedNumbers, setSelectedNumbers] = useState<string[]>([]);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderData, setOrderData] = useState<any>(null);

  useEffect(() => {
    // Load selected numbers from session storage
    const stored = sessionStorage.getItem(`checkout_${id}`);
    if (stored) {
      try {
        const nums = JSON.parse(stored);
        if (Array.isArray(nums) && nums.length > 0) {
          setSelectedNumbers(nums);
        } else {
          toast.error("No se encontraron números seleccionados.");
          setLocation(`/raffle/${id}`);
        }
      } catch (e) {
        setLocation(`/raffle/${id}`);
      }
    } else {
      setLocation(`/raffle/${id}`);
    }
  }, [id, setLocation]);

  const form = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: "",
      phone: "",
      cedula: ""
    }
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      toast.error("La imagen es muy pesada. Máximo 5MB.");
      e.target.value = '';
      return;
    }

    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      // Extract the base64 content part (remove data:image/jpeg;base64,)
      const base64Content = result.split(',')[1];
      if (base64Content) {
        setFileBase64(base64Content);
      }
    };
    reader.readAsDataURL(file);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("¡Copiado al portapapeles!");
  };

  const onSubmit = async (data: CheckoutForm) => {
    if (!fileBase64) {
      toast.error("Debes subir el comprobante de SINPE Móvil");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Lock tickets
      const lockResult = await lockMutation.mutateAsync({
        raffleId: id,
        data: { ticketNumbers: selectedNumbers }
      });

      // 2. Upload file
      const uploadResult = await uploadMutation.mutateAsync({
        data: {
          filename: fileName || "comprobante.jpg",
          contentBase64: fileBase64,
          purpose: "payment_screenshot"
        }
      });

      // 3. Create order
      const order = await orderMutation.mutateAsync({
        data: {
          raffleId: id,
          userInfo: {
            name: data.name,
            phone: data.phone,
            cedula: data.cedula
          },
          ticketNumbers: selectedNumbers,
          lockToken: lockResult.lockToken,
          paymentScreenshotUrl: uploadResult.url
        }
      });

      // Clear session storage
      sessionStorage.removeItem(`checkout_${id}`);
      
      setOrderData(order);
      setOrderSuccess(true);
      
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || "Ocurrió un error al procesar la compra. Intenta de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRaffleLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <PublicHeader />
        <main className="flex-1 container mx-auto px-4 py-8">
          <Skeleton className="w-full h-8 mb-4 max-w-sm" />
          <div className="grid md:grid-cols-2 gap-8 mt-8">
            <Skeleton className="w-full h-[500px]" />
            <Skeleton className="w-full h-[300px]" />
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (!raffle) return null;

  const totalAmount = selectedNumbers.length * raffle.ticketPrice;
  const sinpeNumber = settings?.sinpeNumber || "No configurado";

  if (orderSuccess) {
    return (
      <div className="min-h-screen flex flex-col bg-muted/20">
        <PublicHeader />
        <main className="flex-1 container mx-auto px-4 py-16 flex items-center justify-center">
          <div className="bg-card border border-border rounded-2xl p-8 max-w-md w-full text-center shadow-lg">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h1 className="font-display text-3xl font-bold mb-4">¡Orden Recibida!</h1>
            <p className="text-muted-foreground mb-6">
              Hemos recibido tu comprobante. En breve verificaremos el pago y aprobaremos tus números.
            </p>
            <div className="bg-muted rounded-xl p-4 mb-8 text-left">
              <p className="text-sm text-muted-foreground mb-1">Tus números:</p>
              <div className="flex flex-wrap gap-2">
                {selectedNumbers.map(n => (
                  <span key={n} className="bg-background border border-border px-2 py-1 rounded text-sm font-medium">
                    {n}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Button asChild className="w-full font-bold">
                <Link href="/mis-numeros">Ver estado de mi orden</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/">Volver al inicio</Link>
              </Button>
            </div>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-muted/20">
      <PublicHeader />
      
      <main className="flex-1">
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          
          <div className="flex items-center text-sm text-muted-foreground mb-8">
            <Link href="/" className="hover:text-primary">Inicio</Link>
            <ChevronRight className="w-4 h-4 mx-1" />
            <Link href={`/raffle/${id}`} className="hover:text-primary truncate max-w-[200px]">{raffle.title}</Link>
            <ChevronRight className="w-4 h-4 mx-1" />
            <span className="text-foreground font-medium">Finalizar Compra</span>
          </div>

          <div className="grid lg:grid-cols-[1fr_380px] gap-8">
            
            {/* Form Column */}
            <div className="space-y-8">
              <div>
                <Button variant="ghost" asChild className="mb-4 -ml-4 text-muted-foreground">
                  <Link href={`/raffle/${id}`}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Volver a elegir números
                  </Link>
                </Button>
                <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">Finalizar Compra</h1>
                <p className="text-muted-foreground">Completa tus datos y adjunta el comprobante de pago.</p>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    
                    <div className="space-y-4">
                      <h3 className="font-display text-xl font-bold border-b border-border pb-2">1. Tus Datos</h3>
                      
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nombre Completo</FormLabel>
                            <FormControl>
                              <Input placeholder="Ej. Juan Pérez" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="cedula"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Número de Cédula</FormLabel>
                              <FormControl>
                                <Input placeholder="1-0000-0000" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="phone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Número de Teléfono</FormLabel>
                              <FormControl>
                                <Input placeholder="88888888" type="tel" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>

                    <div className="space-y-4 pt-4">
                      <h3 className="font-display text-xl font-bold border-b border-border pb-2">2. Pago por SINPE Móvil</h3>
                      
                      <div className="bg-secondary/10 border border-secondary/20 rounded-xl p-5 text-center">
                        <p className="text-sm text-muted-foreground mb-2">Monto exacto a transferir:</p>
                        <p className="text-4xl font-display font-extrabold text-foreground mb-4">
                          ₡{totalAmount.toLocaleString('es-CR')}
                        </p>
                        
                        <p className="text-sm text-muted-foreground mb-2">Número SINPE Móvil:</p>
                        <div className="flex items-center justify-center gap-2 mb-2">
                          <span className="text-2xl font-bold tracking-wider">{sinpeNumber}</span>
                          <Button type="button" variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => copyToClipboard(sinpeNumber)}>
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">A nombre de: {settings?.siteName || "Rifa.cr"}</p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Subir comprobante (Obligatorio)</Label>
                        <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${fileBase64 ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/50'}`}>
                          <input 
                            type="file" 
                            id="screenshot" 
                            className="hidden" 
                            accept="image/*"
                            onChange={handleFileChange}
                          />
                          <label htmlFor="screenshot" className="cursor-pointer flex flex-col items-center">
                            {fileBase64 ? (
                              <>
                                <CheckCircle2 className="w-10 h-10 text-primary mb-2" />
                                <p className="font-medium text-foreground">{fileName}</p>
                                <p className="text-sm text-primary mt-2">Tocar para cambiar</p>
                              </>
                            ) : (
                              <>
                                <UploadCloud className="w-10 h-10 text-muted-foreground mb-2" />
                                <p className="font-medium text-foreground">Toca aquí para adjuntar imagen</p>
                                <p className="text-sm text-muted-foreground mt-1">Formatos: JPG, PNG (Max 5MB)</p>
                              </>
                            )}
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-border hidden md:block">
                      <Button type="submit" size="lg" className="w-full font-bold h-14 text-lg" disabled={isSubmitting}>
                        {isSubmitting ? "Procesando..." : "Enviar Orden y Finalizar"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </div>
            </div>

            {/* Summary Column */}
            <div className="space-y-6">
              <div className="bg-card border border-border rounded-xl p-6 shadow-sm sticky top-24">
                <h3 className="font-display text-xl font-bold border-b border-border pb-4 mb-4">Resumen</h3>
                
                <div className="flex gap-4 mb-6">
                  {raffle.images && raffle.images[0] ? (
                    <div className="w-20 h-20 rounded-lg bg-muted flex-none overflow-hidden border border-border">
                      <img src={raffle.images[0]} alt="Rifa" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-lg bg-muted flex-none border border-border flex items-center justify-center text-muted-foreground">
                      <Ticket />
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold line-clamp-2 leading-tight mb-1">{raffle.title}</h4>
                    <p className="text-sm text-muted-foreground">Valor: ₡{raffle.ticketPrice.toLocaleString('es-CR')}</p>
                  </div>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Cantidad de números</span>
                    <span className="font-bold">{selectedNumbers.length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-bold">₡{totalAmount.toLocaleString('es-CR')}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-border mb-6">
                  <div className="flex justify-between items-center">
                    <span className="font-bold">Total a pagar</span>
                    <span className="font-display font-extrabold text-2xl text-primary">
                      ₡{totalAmount.toLocaleString('es-CR')}
                    </span>
                  </div>
                </div>

                <div className="bg-muted p-4 rounded-lg">
                  <p className="text-sm font-medium mb-2">Tus números seleccionados:</p>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                    {selectedNumbers.map(n => (
                      <span key={n} className="bg-background border border-border px-2 py-0.5 rounded text-xs font-bold text-foreground">
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Mobile Submit Button */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 backdrop-blur-md p-4 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] z-50">
        <Button 
          type="button" 
          size="lg" 
          className="w-full font-bold h-14 text-lg" 
          disabled={isSubmitting}
          onClick={() => {
            const formElement = document.querySelector('form');
            if (formElement) {
              formElement.requestSubmit();
            }
          }}
        >
          {isSubmitting ? "Procesando..." : `Pagar ₡${totalAmount.toLocaleString('es-CR')}`}
        </Button>
      </div>

      <PublicFooter />
    </div>
  );
}
