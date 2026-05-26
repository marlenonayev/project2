import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { 
  Shield, 
  FileText, 
  Users, 
  Activity,
  Lock,
  CheckCircle,
  AlertTriangle,
  TrendingUp
} from 'lucide-react';

export function DashboardPage() {
  const { profile, role } = useAuth();
  const navigate = useNavigate();

  const stats = [
    {
      title: 'Мои записи',
      value: '12',
      change: '+3 за неделю',
      icon: FileText,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'Статус защиты',
      value: 'Активна',
      change: 'AES-256-GCM',
      icon: Shield,
      color: 'text-success',
      bgColor: 'bg-success/10',
    },
    {
      title: 'Последний вход',
      value: 'Сегодня',
      change: '14:32 МСК',
      icon: Activity,
      color: 'text-info',
      bgColor: 'bg-info/10',
    },
    {
      title: 'Целостность',
      value: '100%',
      change: 'Все хэши валидны',
      icon: CheckCircle,
      color: 'text-success',
      bgColor: 'bg-success/10',
    },
  ];

  const adminStats = [
    {
      title: 'Пользователей',
      value: '24',
      change: '+2 за месяц',
      icon: Users,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'Всего записей',
      value: '156',
      change: 'Зашифровано',
      icon: Lock,
      color: 'text-accent',
      bgColor: 'bg-accent/10',
    },
  ];

  const recentActivity = [
    { action: 'Создана запись', time: '2 мин. назад', status: 'success' },
    { action: 'Вход в систему', time: '15 мин. назад', status: 'success' },
    { action: 'Обновлён профиль', time: '1 час назад', status: 'success' },
    { action: 'Попытка входа заблокирована', time: '2 часа назад', status: 'warning' },
  ];

  return (
    <DashboardLayout>
      <div className="animate-fade-in grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Welcome Section */}
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold">Добро пожаловать, {profile?.full_name?.split(' ')[0] || 'Пользователь'}</h1>
            <p className="text-muted-foreground">Панель управления персональными данными</p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <Card key={stat.title} className="card-interactive bg-card border-border">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.title}</p>
                      <p className="text-2xl font-bold mt-1">{stat.value}</p>
                      <p className={`text-xs mt-1 ${stat.color}`}>{stat.change}</p>
                    </div>
                    <div className={`w-10 h-10 rounded-lg ${stat.bgColor} flex items-center justify-center`}>
                      <stat.icon className={`w-5 h-5 ${stat.color}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Admin Stats */}
          {(role === 'admin' || role === 'superadmin') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {adminStats.map((stat) => (
                <Card key={stat.title} className="card-interactive bg-card border-border">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.title}</p>
                        <p className="text-2xl font-bold mt-1">{stat.value}</p>
                        <p className={`text-xs mt-1 ${stat.color}`}>{stat.change}</p>
                      </div>
                      <div className={`w-10 h-10 rounded-lg ${stat.bgColor} flex items-center justify-center`}>
                        <stat.icon className={`w-5 h-5 ${stat.color}`} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Recent Activity */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" />
                Последняя активность
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivity.map((activity, index) => (
                  <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
                    <div className="flex items-center gap-3">
                      {activity.status === 'success' ? (
                        <CheckCircle className="w-4 h-4 text-success" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-warning" />
                      )}
                      <span className="text-sm">{activity.action}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{activity.time}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <aside className="space-y-4">
          <Card className="bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center glow-primary">
                  <Shield className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Защита активна</h3>
                  <p className="text-sm text-muted-foreground">Все данные зашифрованы AES-256-GCM. Hash-цепочка аудита валидна.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent>
              <h3 className="font-semibold">Быстрые действия</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Button variant="outline" className="w-full" onClick={() => navigate('/records')}>Создать запись</Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate('/audit')}>Открыть журнал аудита</Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate('/users')}>Пользователи</Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </DashboardLayout>
  );
}
