import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { useAuth } from '@/contexts/AuthContext';
import { Shield, Bell, Menu, Lock, LogOut } from 'lucide-react';
import UserMenu from '@/components/ui/user-menu';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { profile, role, signOut, resetPinVerification, user } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const load = async () => {
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      if (active) setUnread(count || 0);
    };
    load();
    const ch = supabase
      .channel(`notif-badge-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { active = false; supabase.removeChannel(ch); };
  }, [user?.id]);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <header className="h-16 border-b border-border flex items-center justify-between px-6 bg-gradient-to-r from-card/70 to-popover/60 backdrop-blur-lg shadow-sm">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground">
                <Menu className="w-5 h-5" />
              </SidebarTrigger>
              <div className="flex items-center gap-2">
                <div className="status-dot-online" />
                <span className="text-sm text-muted-foreground">Защищённый режим</span>
              </div>
            </div>

              <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" className="relative" onClick={() => navigate('/notifications')} title="Уведомления">
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </Button>

              <Button variant="ghost" size="icon" onClick={() => resetPinVerification()} title="Блокировать">
                <Lock className="w-5 h-5" />
              </Button>

              <Button variant="ghost" size="icon" onClick={() => signOut()} title="Выход" className="text-destructive">
                <LogOut className="w-5 h-5" />
              </Button>

              <div className="flex items-center gap-3">
                <div className="hidden sm:block">
                  <p className="text-sm font-medium">{profile?.full_name || 'Пользователь'}</p>
                  <p className="text-xs text-muted-foreground capitalize">{role || 'user'}</p>
                </div>
                <div>
                  <UserMenu />
                </div>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-6 overflow-auto">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
