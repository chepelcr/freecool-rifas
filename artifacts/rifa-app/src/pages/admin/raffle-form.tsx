import React, { useState, useEffect, useRef } from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useRoute, useLocation, Link } from "wouter";
import { useGetRaffle, useCreateRaffle, useUpdateRaffle, useDeleteRaffle, useUploadFile, getGetRaffleQueryKey } from "@workspace/api-client-react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2, GripVertical, Image as ImageIcon, X } from "lucide-react";

const prizeSchema = z.object({
  place: z.coerce.number().min(1),
  name: z.string().min(1, "Requerido"),
  details: z.string().optional() // We'll split by newline for the API
});

const raffleSchema = z.object({
  title: z.string().min(3, "El título es muy corto"),
  description: z.string().optional(),
  ticketPrice: z.coerce.number().min(100, "El precio mínimo es 100"),
  totalTickets: z.coerce.number().min(10, "Mínimo 10 tickets").max(100000, "Máximo 100,000"),
  drawDate: z.string().optional(),
  minimumSoldPercentage: z.coerce.number().min(1).max(100),
  status: z.enum(["draft", "active", "paused", "completed"]).default("draft"),
  prizes: z.array(prizeSchema).min(1, "Debe tener al menos un premio")
});

type RaffleForm = z.infer<typeof raffleSchema>;

export default function AdminRaffleForm() {
  const [, params] = useRoute("/admin/raffles/:id/edit");
  const isNew = !params?.id || params?.id === "new";
  const id = isNew ? "" : params.id;
  const [, setLocation] = useLocation();

  const { data: raffle, isLoading } = useGetRaffle(id, { query: { enabled: !isNew, queryKey: getGetRaffleQueryKey(id) } });
  
  const createMutation = useCreateRaffle();
  const updateMutation = useUpdateRaffle();
  const deleteMutation = useDeleteRaffle();
  const uploadMutation = useUploadFile();

  const [images, setImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const form = useForm<RaffleForm>({
    resolver: zodResolver(raffleSchema),
    defaultValues: {
      title: "",
      description: "",
      ticketPrice: 1000,
      totalTickets: 1000,
      minimumSoldPercentage: 80,
      status: "draft",
      drawDate: "",
      prizes: [{ place: 1, name: "", details: "" }]
    }
  });

  const { fields: prizeFields, append: appendPrize, remove: removePrize } = useFieldArray({
    control: form.control,
    name: "prizes"
  });

  useEffect(() => {
    if (raffle && !isNew) {
      form.reset({
        title: raffle.title,
        description: raffle.description || "",
        ticketPrice: raffle.ticketPrice,
        totalTickets: raffle.totalTickets,
        minimumSoldPercentage: raffle.minimumSoldPercentage,
        status: raffle.status as any,
        drawDate: raffle.drawDate ? new Date(raffle.drawDate).toISOString().split('T')[0] : "",
        prizes: raffle.prizes?.map(p => ({
          place: p.place,
          name: p.name,
          details: p.details ? p.details.join("\n") : ""
        })) || []
      });
      setImages(raffle.images || []);
    }
  }, [raffle, isNew, form]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Content = (event.target?.result as string).split(',')[1];
        const res = await uploadMutation.mutateAsync({
          data: {
            filename: file.name,
            contentBase64: base64Content,
            purpose: "raffle_image"
          }
        });
        setImages(prev => [...prev, res.url]);
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      toast.error("Error subiendo imagen");
      setIsUploading(false);
    }
  };

  const removeImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  const onSubmit = async (data: RaffleForm) => {
    const payload = {
      ...data,
      drawDate: data.drawDate ? new Date(data.drawDate).toISOString() : null,
      images,
      prizes: data.prizes.map(p => ({
        place: p.place,
        name: p.name,
        details: p.details ? p.details.split("\n").filter(Boolean) : []
      }))
    };

    try {
      if (isNew) {
        await createMutation.mutateAsync({ data: payload });
        toast.success("Rifa creada exitosamente");
      } else {
        await updateMutation.mutateAsync({ id, data: payload });
        toast.success("Rifa actualizada exitosamente");
      }
      setLocation("/admin/raffles");
    } catch (err: any) {
      toast.error(err.message || "Error al guardar");
    }
  };

  if (!isNew && isLoading) return <AdminLayout>Cargando...</AdminLayout>;

  return (
    <AdminLayout>
      <div className="mb-6">
        <Button variant="ghost" asChild className="-ml-4 mb-4 text-muted-foreground">
          <Link href="/admin/raffles">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Link>
        </Button>
        <h1 className="text-3xl font-display font-bold">{isNew ? "Crear Nueva Rifa" : "Editar Rifa"}</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 pb-12">
          
          <div className="grid lg:grid-cols-[1fr_350px] gap-8">
            <div className="space-y-8">
              {/* Basic Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Información Básica</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Título de la Rifa</FormLabel>
                        <FormControl>
                          <Input placeholder="Ej. Toyota Hilux 2024" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descripción (Opcional)</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Detalles, condiciones..." rows={4} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Settings */}
              <Card>
                <CardHeader>
                  <CardTitle>Configuración de Tickets</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="totalTickets"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Cantidad de Números</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} disabled={!isNew} className={!isNew ? "bg-muted" : ""} />
                          </FormControl>
                          {!isNew && <p className="text-xs text-muted-foreground mt-1">No se puede cambiar una vez creada</p>}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="ticketPrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Precio por Número (₡)</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="minimumSoldPercentage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>% Mínimo para Sorteo</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="drawDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Fecha de Sorteo (Opcional)</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Prizes */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Premios</CardTitle>
                  <Button type="button" variant="outline" size="sm" onClick={() => appendPrize({ place: prizeFields.length + 1, name: "", details: "" })}>
                    <Plus className="w-4 h-4 mr-2" /> Agregar Premio
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {prizeFields.map((field, index) => (
                    <div key={field.id} className="flex gap-4 items-start bg-muted/30 p-4 rounded-lg border border-border">
                      <div className="pt-2 cursor-grab text-muted-foreground">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="flex-1 space-y-4">
                        <div className="grid grid-cols-[80px_1fr] gap-4">
                          <FormField
                            control={form.control}
                            name={`prizes.${index}.place`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Lugar</FormLabel>
                                <FormControl>
                                  <Input type="number" {...field} />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`prizes.${index}.name`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Premio (Ej. Primer Lugar - Vehículo)</FormLabel>
                                <FormControl>
                                  <Input {...field} />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={form.control}
                          name={`prizes.${index}.details`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Detalles (Un ítem por línea)</FormLabel>
                              <FormControl>
                                <Textarea rows={2} {...field} placeholder="Traspaso incluido&#10;Marchamo 2024" />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="text-destructive mt-8" onClick={() => removePrize(index)}>
                        <Trash2 className="w-5 h-5" />
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Right Sidebar */}
            <div className="space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle>Estado</CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecciona el estado" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="draft">Borrador</SelectItem>
                            <SelectItem value="active">Activa</SelectItem>
                            <SelectItem value="paused">Pausada</SelectItem>
                            <SelectItem value="completed">Completada</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full mt-6 font-bold" size="lg" disabled={createMutation.isPending || updateMutation.isPending}>
                    {isNew ? "Crear Rifa" : "Guardar Cambios"}
                  </Button>
                  {!isNew && (
                    <Button 
                      type="button" 
                      variant="destructive" 
                      className="w-full mt-4" 
                      onClick={async () => {
                        if (confirm("¿Estás seguro de eliminar esta rifa? Esta acción no se puede deshacer.")) {
                          try {
                            await deleteMutation.mutateAsync({ id });
                            toast.success("Rifa eliminada");
                            setLocation("/admin/raffles");
                          } catch (err: any) {
                            toast.error(err.message || "Error al eliminar");
                          }
                        }
                      }}
                    >
                      Eliminar Rifa
                    </Button>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Imágenes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative aspect-square rounded-md border border-border overflow-hidden group bg-muted">
                        <img src={img} className="w-full h-full object-cover" alt="" />
                        <button type="button" onClick={() => removeImage(idx)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    
                    <div className="aspect-square rounded-md border-2 border-dashed border-border flex flex-col items-center justify-center relative hover:bg-muted/50 transition-colors">
                      {isUploading ? (
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      ) : (
                        <>
                          <ImageIcon className="w-6 h-6 text-muted-foreground mb-2" />
                          <span className="text-xs text-muted-foreground">Agregar</span>
                        </>
                      )}
                      <input type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" accept="image/*" onChange={handleImageUpload} disabled={isUploading} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </AdminLayout>
  );
}
