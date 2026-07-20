import React from "react";
import { Link, useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import {
  LayoutDashboard,
  Ticket,
  ListOrdered,
  Settings,
  LogOut,
  Menu
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";

const NAV_LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/raffles", label: "Rifas", icon: Ticket },
  { href: "/admin/orders", label: "Órdenes", icon: ListOrdered },
  { href: "/admin/settings", label: "Configuración", icon: Settings },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const NavContent = () => (
    <nav className="flex flex-col gap-2 p-4 h-full">
      <div className="mb-6 flex items-center px-2">
        <Link href="/">
          <img src="/logo.svg" alt="Logo" className="h-8" />
        </Link>
      </div>
      {NAV_LINKS.map((link) => {
        const isActive = location === link.href || (location.startsWith(link.href) && link.href !== "/admin");
        return (
          <Link key={link.href} href={link.href} className="w-full">
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className={`w-full justify-start ${isActive ? "font-bold text-secondary-foreground" : "text-muted-foreground font-medium"}`}
            >
              <link.icon className="mr-2 h-5 w-5" />
              {link.label}
            </Button>
          </Link>
        );
      })}
      
      <div className="mt-auto">
        <div className="px-2 py-4 mb-2">
          <p className="text-sm font-medium truncate">{user?.fullName || "Admin"}</p>
          <p className="text-xs text-muted-foreground truncate">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>
        <Button variant="outline" className="w-full justify-start text-destructive hover:text-destructive" onClick={() => signOut({ redirectUrl: basePath || "/" })}>
          <LogOut className="mr-2 h-5 w-5" />
          Cerrar Sesión
        </Button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen flex w-full bg-muted/30">
      {/* Mobile Sidebar */}
      <div className="lg:hidden absolute top-4 left-4 z-50">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="bg-background">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[240px] p-0">
            <NavContent />
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 border-r border-border bg-card">
        <NavContent />
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl w-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
