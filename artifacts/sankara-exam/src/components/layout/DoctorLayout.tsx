import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { LogOut, Stethoscope } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function DoctorLayout({ children }: { children: React.ReactNode }) {
  const { user, logout: clearLocalAuth } = useAuth();
  const logoutMutation = useLogout();
  const { toast } = useToast();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        clearLocalAuth();
      },
      onError: () => {
        toast({ title: "Error logging out", variant: "destructive" });
      }
    });
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/20">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 sm:px-6 shadow-sm">
        <Link href="/doctor" className="flex items-center gap-2 font-semibold text-primary">
          <Stethoscope className="h-6 w-6" />
          <span className="text-lg">Sankara Fellowship - Interview Panel</span>
        </Link>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-sm font-medium">{user?.salutation ? `${user.salutation} ` : ''}{user?.name}</span>
            <span className="text-xs text-muted-foreground">Doctor</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-2">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Log out</span>
          </Button>
        </div>
      </header>
      <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
