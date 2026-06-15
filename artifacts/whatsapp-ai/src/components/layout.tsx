import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  QrCode, 
  Users, 
  MessageSquare, 
  Paintbrush, 
  Settings as SettingsIcon,
  Bot
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetWhatsappStatus } from "@workspace/api-client-react";
import { Badge } from "./ui/badge";
import { useEffect } from "react";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/connect", label: "Connect", icon: QrCode },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/style", label: "Style Profile", icon: Paintbrush },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: status } = useGetWhatsappStatus();

  // Force dark mode on the document
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary selection:text-primary-foreground">
      <aside className="w-64 border-r border-border bg-card flex flex-col hidden md:flex shrink-0 z-10 shadow-sm">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Bot className="h-6 w-6" />
            <span className="font-semibold text-lg tracking-tight text-foreground">Operator</span>
          </div>
        </div>
        
        <div className="px-4 py-6 flex-1 overflow-y-auto">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link key={item.href} href={item.href} className="block">
                  <div
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200",
                      isActive 
                        ? "bg-primary text-primary-foreground shadow-xs" 
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-border">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-medium text-muted-foreground">Status</span>
            <Badge 
              variant="outline" 
              className={cn(
                "text-[10px] uppercase tracking-wider px-2 py-0.5 border",
                status?.connected 
                  ? "bg-primary/10 text-primary border-primary/20" 
                  : "bg-destructive/10 text-destructive border-destructive/20"
              )}
            >
              {status?.state?.replace('_', ' ') || 'UNKNOWN'}
            </Badge>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
