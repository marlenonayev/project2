import { useLocation } from 'react-router-dom';
import { NavLink } from '@/components/NavLink';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import ThemeToggle from '@/components/ui/theme-toggle';
import {
  Shield,
  Home,
  FileText,
  Users,
  ScrollText,
  Settings,
  LogOut,
  Lock,
  Bell,
  Trash2,
  ShieldCheck,
} from 'lucide-react';

const navigationItems = {
  user: [
    { title: 'Главная', url: '/dashboard', icon: Home },
    { title: 'Мои записи', url: '/records', icon: FileText },
    { title: 'Безопасность', url: '/security', icon: ShieldCheck },
    { title: 'Уведомления', url: '/notifications', icon: Bell },
    { title: 'Корзина', url: '/trash', icon: Trash2 },
    { title: 'Настройки', url: '/settings', icon: Settings },
    { title: 'Диаграммы', url: '/diagrams', icon: ScrollText },
  ],
  admin: [
    { title: 'Главная', url: '/dashboard', icon: Home },
    { title: 'Мои записи', url: '/records', icon: FileText },
    { title: 'Администрирование', url: '/admin', icon: Shield },
    { title: 'Пользователи', url: '/users', icon: Users },
    { title: 'Журнал аудита', url: '/audit', icon: ScrollText },
    { title: 'Безопасность', url: '/security', icon: ShieldCheck },
    { title: 'Уведомления', url: '/notifications', icon: Bell },
    { title: 'Корзина', url: '/trash', icon: Trash2 },
    { title: 'Настройки', url: '/settings', icon: Settings },
    { title: 'Диаграммы', url: '/diagrams', icon: ScrollText },
  ],
  auditor: [
    { title: 'Главная', url: '/dashboard', icon: Home },
    { title: 'Журнал аудита', url: '/audit', icon: ScrollText },
    { title: 'Безопасность', url: '/security', icon: ShieldCheck },
    { title: 'Уведомления', url: '/notifications', icon: Bell },
    { title: 'Диаграммы', url: '/diagrams', icon: ScrollText },
  ],
  superadmin: [
    { title: 'Главная', url: '/dashboard', icon: Home },
    { title: 'Мои записи', url: '/records', icon: FileText },
    { title: 'Администрирование', url: '/admin', icon: Shield },
    { title: 'Пользователи', url: '/users', icon: Users },
    { title: 'Журнал аудита', url: '/audit', icon: ScrollText },
    { title: 'Безопасность', url: '/security', icon: ShieldCheck },
    { title: 'Уведомления', url: '/notifications', icon: Bell },
    { title: 'Корзина', url: '/trash', icon: Trash2 },
    { title: 'Настройки', url: '/settings', icon: Settings },
    { title: 'Диаграммы', url: '/diagrams', icon: ScrollText },
  ],
};

export function AppSidebar() {
  const location = useLocation();
  const { role, profile, signOut, resetPinVerification } = useAuth();

  const items = navigationItems[role || 'user'];

  const handleLogout = async () => {
    await signOut();
  };

  const handleLock = () => {
    resetPinVerification();
  };

  return (
    <Sidebar className="border-r border-sidebar-border bg-sidebar">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h2 className="font-bold text-sidebar-foreground">ИС защиты пользовательских данных (RBAC)</h2>
            <p className="text-xs text-muted-foreground capitalize">{role || 'user'}</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground text-xs uppercase tracking-wider">
            Навигация
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === '/dashboard'}
                      className="flex items-center gap-3 px-3 py-2 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="mb-3">
          <ThemeToggle />
        </div>
        <div className="mb-4">
          <p className="text-sm font-medium text-sidebar-foreground truncate">
            {profile?.full_name || 'Пользователь'}
          </p>
          <p className="text-xs text-muted-foreground">Активен</p>
        </div>
          <div className="text-xs text-muted-foreground">Версия: 1.0 • RBAC UI</div>
      </SidebarFooter>
    </Sidebar>
  );
}
