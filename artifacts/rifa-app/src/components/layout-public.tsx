import React from "react";
import { Link, useLocation } from "wouter";
import { useGetSettings } from "@workspace/api-client-react";
import { SiWhatsapp, SiInstagram, SiFacebook } from "react-icons/si";
import { useUser } from "@clerk/react";

export function PublicHeader() {
  const { data: settings } = useGetSettings();
  const [location] = useLocation();
  const { user, isSignedIn } = useUser();
  const isAdmin = user?.primaryEmailAddress?.emailAddress?.includes("admin");

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <img src={settings?.logoUrl || "/logo.svg"} alt="Logo" className="h-8 transition-transform group-hover:scale-105" />
        </Link>
        <nav className="flex items-center gap-4 md:gap-6">
          <Link href="/mis-numeros" className={`text-sm font-medium transition-colors hover:text-primary ${location === '/mis-numeros' ? 'text-primary' : 'text-muted-foreground'}`}>
            Mis Números
          </Link>
          {isSignedIn && isAdmin ? (
            <Link href="/admin" className="text-sm font-medium transition-colors hover:text-primary text-muted-foreground">
              Admin
            </Link>
          ) : !isSignedIn ? (
            <Link href="/sign-in" className="text-sm font-medium transition-colors hover:text-primary text-muted-foreground">
              Ingresar
            </Link>
          ) : null}
          <div className="flex items-center gap-3 border-l border-border pl-4 md:pl-6 ml-2">
            {settings?.contactWhatsapp && (
              <a href={`https://wa.me/${settings.contactWhatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-[#25D366] transition-colors" data-testid="link-whatsapp">
                <SiWhatsapp className="w-5 h-5" />
              </a>
            )}
            {settings?.contactInstagram && (
              <a href={`https://instagram.com/${settings.contactInstagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-[#E1306C] transition-colors" data-testid="link-instagram">
                <SiInstagram className="w-5 h-5" />
              </a>
            )}
            {settings?.contactFacebook && (
              <a href={settings.contactFacebook} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-[#1877F2] transition-colors" data-testid="link-facebook">
                <SiFacebook className="w-5 h-5" />
              </a>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { data: settings } = useGetSettings();
  
  return (
    <footer className="w-full border-t border-border bg-card py-8 md:py-12 mt-12">
      <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-2">
          <img src={settings?.logoUrl || "/logo.svg"} alt="Logo" className="h-8 grayscale opacity-50" />
          <p className="text-sm text-muted-foreground">
            {settings?.siteName || "Rifa.cr"} &copy; {new Date().getFullYear()}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {settings?.contactWhatsapp && (
            <a href={`https://wa.me/${settings.contactWhatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">
              <SiWhatsapp className="w-6 h-6" />
            </a>
          )}
          {settings?.contactInstagram && (
            <a href={`https://instagram.com/${settings.contactInstagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">
              <SiInstagram className="w-6 h-6" />
            </a>
          )}
          {settings?.contactFacebook && (
            <a href={settings.contactFacebook} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">
              <SiFacebook className="w-6 h-6" />
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
