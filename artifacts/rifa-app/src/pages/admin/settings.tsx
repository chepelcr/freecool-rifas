import React, { useState } from "react";
import { AdminLayout } from "@/components/layout-admin";
import { useGetSettings, useUpdateSettings, useUploadFile } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Save, UploadCloud } from "lucide-react";

export default function AdminSettings() {
  const { data: settings, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const uploadFile = useUploadFile();

  const [formData, setFormData] = useState({
    siteName: "",
    contactWhatsapp: "",
    contactInstagram: "",
    contactFacebook: "",
    heroBannerText: "",
    sinpeNumber: "",
    logoUrl: ""
  });
  const [isUploading, setIsUploading] = useState(false);

  React.useEffect(() => {
    if (settings) {
      setFormData({
        siteName: settings.siteName || "",
        contactWhatsapp: settings.contactWhatsapp || "",
        contactInstagram: settings.contactInstagram || "",
        contactFacebook: settings.contactFacebook || "",
        heroBannerText: settings.heroBannerText || "",
        sinpeNumber: settings.sinpeNumber || "",
        logoUrl: settings.logoUrl || ""
      });
    }
  }, [settings]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Content = (event.target?.result as string).split(',')[1];
        const res = await uploadFile.mutateAsync({
          data: {
            filename: file.name,
            contentBase64: base64Content,
            purpose: "logo"
          }
        });
        setFormData(prev => ({ ...prev, logoUrl: res.url }));
        toast.success("Logo subido. Recuerda guardar los cambios.");
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      toast.error("Error subiendo logo");
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettings.mutateAsync({ data: formData });
      toast.success("Configuración actualizada exitosamente");
    } catch (err) {
      toast.error("Error al actualizar la configuración");
    }
  };

  if (isLoading) return <AdminLayout>Cargando...</AdminLayout>;

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Configuración del Sitio</h1>
          <p className="text-muted-foreground mt-1">Ajusta la apariencia y datos de contacto de tu plataforma.</p>
        </div>
        <Button onClick={handleSubmit} disabled={updateSettings.isPending}>
          <Save className="w-4 h-4 mr-2" />
          Guardar Cambios
        </Button>
      </div>

      <div className="grid lg:grid-cols-2 gap-8 pb-12">
        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Identidad Visual</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Nombre del Sitio</Label>
                <Input name="siteName" value={formData.siteName} onChange={handleChange} />
              </div>
              <div className="space-y-2">
                <Label>Texto Principal (Banner de Inicio)</Label>
                <Input name="heroBannerText" value={formData.heroBannerText} onChange={handleChange} />
              </div>
              <div className="space-y-2">
                <Label>Logo del Sitio</Label>
                <div className="flex items-center gap-4 mt-2">
                  <div className="w-16 h-16 bg-muted rounded-lg border border-border flex items-center justify-center overflow-hidden">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Logo" className="w-full h-full object-contain p-2" />
                    ) : (
                      <span className="text-xs text-muted-foreground">Logo</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="logo-upload" className="cursor-pointer">
                      <div className="flex items-center gap-2 border border-border rounded-md px-4 py-2 hover:bg-muted transition-colors w-max">
                        <UploadCloud className="w-4 h-4" />
                        {isUploading ? "Subiendo..." : "Subir nuevo logo"}
                      </div>
                    </Label>
                    <input id="logo-upload" type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={isUploading} />
                    <p className="text-xs text-muted-foreground mt-2">Recomendado: PNG con fondo transparente.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Datos de Pago y Contacto</CardTitle>
              <CardDescription>Información mostrada a los clientes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Número SINPE Móvil</Label>
                <Input 
                  name="sinpeNumber" 
                  value={formData.sinpeNumber} 
                  onChange={handleChange} 
                  placeholder="Ej. 8888-8888" 
                  className="font-bold text-lg h-12"
                />
              </div>
              <div className="space-y-2 pt-4">
                <Label>WhatsApp (Con código de país, ej. 50688888888)</Label>
                <Input name="contactWhatsapp" value={formData.contactWhatsapp} onChange={handleChange} />
              </div>
              <div className="space-y-2">
                <Label>Usuario de Instagram (ej. @mirifa)</Label>
                <Input name="contactInstagram" value={formData.contactInstagram} onChange={handleChange} />
              </div>
              <div className="space-y-2">
                <Label>Enlace de Facebook</Label>
                <Input name="contactFacebook" value={formData.contactFacebook} onChange={handleChange} placeholder="https://facebook.com/..." />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
