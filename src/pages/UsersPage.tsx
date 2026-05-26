import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuditLog } from '@/hooks/useAuditLog';
import {
  Users,
  Search,
  Plus,
  Shield,
  User,
  Edit,
  Lock,
  Unlock,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  is_active: boolean | null;
  created_at: string;
}

interface UserRole {
  user_id: string;
  role: string;
}

interface UserWithRole extends UserProfile {
  role: string;
}

export function UsersPage() {
  const { role: currentUserRole } = useAuth();
  const { logAction } = useAuditLog();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', password: '', full_name: '', role: 'user' });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      const usersWithRoles: UserWithRole[] = (profiles || []).map((profile: UserProfile) => {
        const userRole = (roles || []).find((r: UserRole) => r.user_id === profile.user_id);
        return {
          ...profile,
          role: userRole?.role || 'user',
        };
      });

      setUsers(usersWithRoles);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast.error('Ошибка загрузки пользователей');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async () => {
    try {
      // Note: In production, user creation should be done via Edge Function
      // to properly handle authentication
      toast.info('Для создания пользователей используйте регистрацию');
      setIsCreateOpen(false);
    } catch (error) {
      console.error('Failed to create user:', error);
      toast.error('Ошибка создания пользователя');
    }
  };

  const handleToggleActive = async (userId: string, currentActive: boolean) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !currentActive })
        .eq('user_id', userId);

      if (error) throw error;

      await logAction({
        action: 'USER_UPDATED',
        resourceType: 'user',
        resourceId: userId,
        details: { is_active: !currentActive },
      });

      toast.success(currentActive ? 'Пользователь заблокирован' : 'Пользователь разблокирован');
      loadUsers();
    } catch (error) {
      console.error('Failed to toggle user:', error);
      toast.error('Ошибка изменения статуса');
    }
  };

  const handleChangeRole = async (userId: string, newRole: string) => {
    try {
      const { error } = await supabase
        .from('user_roles')
        .update({ role: newRole as 'user' | 'admin' | 'auditor' | 'superadmin' })
        .eq('user_id', userId);

      if (error) throw error;

      await logAction({
        action: 'ROLE_CHANGED',
        resourceType: 'user',
        resourceId: userId,
        details: { new_role: newRole },
      });

      toast.success('Роль изменена');
      loadUsers();
    } catch (error) {
      console.error('Failed to change role:', error);
      toast.error('Ошибка изменения роли');
    }
  };

  const filteredUsers = users.filter((user) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      user.full_name?.toLowerCase().includes(searchLower) ||
      user.role.toLowerCase().includes(searchLower)
    );
  });

  const roleLabels: Record<string, string> = {
    user: 'Пользователь',
    admin: 'Администратор',
    auditor: 'Аудитор',
    superadmin: 'Супер-админ',
  };

  const roleColors: Record<string, string> = {
    user: 'bg-secondary text-secondary-foreground',
    admin: 'bg-primary/20 text-primary',
    auditor: 'bg-info/20 text-info',
    superadmin: 'bg-accent/20 text-accent',
  };

  const exportUsers = () => {
    const csv = [
      ['ID', 'ФИО', 'Роль', 'Активен', 'Создан'].join(','),
      ...users.map((u) => [u.user_id, `"${u.full_name || ''}"`, u.role, u.is_active ? '1' : '0', u.created_at].join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (currentUserRole !== 'admin' && currentUserRole !== 'superadmin') {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-12">
          <Shield className="w-12 h-12 text-destructive mb-4" />
          <h2 className="text-xl font-bold mb-2">Доступ запрещён</h2>
          <p className="text-muted-foreground">
            У вас нет прав для управления пользователями
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="animate-fade-in grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Пользователи</h1>
              <p className="text-muted-foreground">Управление пользователями системы</p>
            </div>

            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Добавить
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Новый пользователь</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>ФИО</Label>
                    <Input
                      value={newUser.full_name}
                      onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                      className="bg-secondary"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      className="bg-secondary"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Пароль</Label>
                    <Input
                      type="password"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="bg-secondary"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Роль</Label>
                    <Select
                      value={newUser.role}
                      onValueChange={(v) => setNewUser({ ...newUser, role: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">Пользователь</SelectItem>
                        <SelectItem value="admin">Администратор</SelectItem>
                        <SelectItem value="auditor">Аудитор</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={handleCreateUser} className="w-full">
                    Создать пользователя
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск пользователей..."
              className="pl-10 bg-secondary"
            />
          </div>

          {/* Users List */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                Список пользователей
                <span className="text-sm font-normal text-muted-foreground">({filteredUsers.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Нет пользователей</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between p-4 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                          <span className="text-sm font-bold text-primary-foreground">{user.full_name?.charAt(0) || 'U'}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{user.full_name || 'Без имени'}</p>
                            {user.is_active ? (
                              <CheckCircle className="w-4 h-4 text-success" />
                            ) : (
                              <XCircle className="w-4 h-4 text-destructive" />
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`text-xs px-2 py-0.5 rounded-full ${roleColors[user.role]}`}>{roleLabels[user.role]}</span>
                            <span className="text-xs text-muted-foreground">{new Date(user.created_at).toLocaleDateString('ru-RU')}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Select value={user.role} onValueChange={(v) => handleChangeRole(user.user_id, v)}>
                          <SelectTrigger className="w-40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">Пользователь</SelectItem>
                            <SelectItem value="admin">Администратор</SelectItem>
                            <SelectItem value="auditor">Аудитор</SelectItem>
                            {currentUserRole === 'superadmin' && <SelectItem value="superadmin">Супер-админ</SelectItem>}
                          </SelectContent>
                        </Select>

                        <Button variant="ghost" size="icon" onClick={() => handleToggleActive(user.user_id, !!user.is_active)} className={user.is_active ? 'text-destructive' : 'text-success'}>
                          {user.is_active ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Shield className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Пользователей</h3>
                  <p className="text-sm text-muted-foreground">Всего: {users.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent>
              <h3 className="font-semibold">Управление</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Button onClick={() => setIsCreateOpen(true)} className="w-full">Добавить</Button>
                <Button variant="outline" onClick={() => loadUsers()} className="w-full">Обновить</Button>
                <Button variant="ghost" onClick={exportUsers} className="w-full">Экспорт</Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </DashboardLayout>
  );
}
