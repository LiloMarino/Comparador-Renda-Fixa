import { NavLink, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { SettingsButton } from "@/components/settings-button";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const NAV = [
  { to: "/", label: "Renda fixa", end: true },
  { to: "/a-vista-ou-parcelado", label: "À vista ou parcelado", end: false },
];

export function MainLayout() {
  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-foreground">
        <Toaster richColors position="bottom-right" />
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
            <h1 className="text-lg font-semibold tracking-tight">Utilitários Financeiros</h1>
            <nav className="flex items-center gap-1">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto">
              <SettingsButton />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-8">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  );
}
