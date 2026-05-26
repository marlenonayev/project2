import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { hashData } from '@/lib/crypto';
import {
  ScrollText,
  Search,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Shield,
  RefreshCw,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  details: unknown;
  previous_hash: string | null;
  current_hash: string;
  created_at: string;
}

const actionLabels: Record<string, string> = {
  LOGIN_SUCCESS: 'Успешный вход',
  LOGIN_FAILED: 'Неудачный вход',
  LOGOUT: 'Выход',
  REGISTER_SUCCESS: 'Регистрация',
  REGISTER_FAILED: 'Ошибка регистрации',
  PIN_VERIFICATION_SUCCESS: 'PIN подтверждён',
  PIN_VERIFICATION_FAILED: 'Неверный PIN',
  RECORD_CREATED: 'Создана запись',
  RECORD_UPDATED: 'Обновлена запись',
  RECORD_DELETED: 'Удалена запись',
  USER_CREATED: 'Создан пользователь',
  USER_UPDATED: 'Обновлён пользователь',
  ROLE_CHANGED: 'Изменена роль',
};

const actionColors: Record<string, { icon: typeof CheckCircle; color: string }> = {
  LOGIN_SUCCESS: { icon: CheckCircle, color: 'text-success' },
  LOGIN_FAILED: { icon: XCircle, color: 'text-destructive' },
  LOGOUT: { icon: CheckCircle, color: 'text-muted-foreground' },
  REGISTER_SUCCESS: { icon: CheckCircle, color: 'text-success' },
  REGISTER_FAILED: { icon: XCircle, color: 'text-destructive' },
  PIN_VERIFICATION_SUCCESS: { icon: CheckCircle, color: 'text-success' },
  PIN_VERIFICATION_FAILED: { icon: AlertTriangle, color: 'text-warning' },
  RECORD_CREATED: { icon: CheckCircle, color: 'text-primary' },
  RECORD_UPDATED: { icon: CheckCircle, color: 'text-info' },
  RECORD_DELETED: { icon: AlertTriangle, color: 'text-warning' },
  USER_CREATED: { icon: CheckCircle, color: 'text-success' },
  USER_UPDATED: { icon: CheckCircle, color: 'text-info' },
  ROLE_CHANGED: { icon: AlertTriangle, color: 'text-warning' },
};

export function AuditPage() {
  const { role } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [hashChainValid, setHashChainValid] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setLogs(data || []);
    } catch (error) {
      console.error('Failed to load logs:', error);
      toast.error('Ошибка загрузки журнала');
    } finally {
      setLoading(false);
    }
  };

  const verifyHashChain = async () => {
    setVerifying(true);
    try {
      const sortedLogs = [...logs].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      let isValid = true;
      for (let i = 0; i < sortedLogs.length; i++) {
        const log = sortedLogs[i];
        const prevLog = i > 0 ? sortedLogs[i - 1] : null;

        // Verify previous_hash matches
        if (prevLog && log.previous_hash !== prevLog.current_hash) {
          isValid = false;
          break;
        }

        // Verify current_hash
        const data = `${log.previous_hash || 'GENESIS'}|${log.action}|${log.created_at}|${log.user_id || 'SYSTEM'}`;
        const expectedHash = await hashData(data);
        if (expectedHash !== log.current_hash) {
          isValid = false;
          break;
        }
      }

      setHashChainValid(isValid);
      if (isValid) {
        toast.success('Hash-цепочка валидна');
      } else {
        toast.error('Обнаружено нарушение целостности!');
      }
    } catch (error) {
      console.error('Verification failed:', error);
      toast.error('Ошибка проверки');
    } finally {
      setVerifying(false);
    }
  };

  const exportLogs = () => {
    const csv = [
      ['ID', 'Действие', 'Пользователь', 'Ресурс', 'Дата', 'Hash'].join(','),
      ...logs.map((log) =>
        [
          log.id,
          log.action,
          log.user_id || 'SYSTEM',
          log.resource_type || '-',
          log.created_at,
          log.current_hash,
        ].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredLogs = logs.filter((log) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return (
      log.action.toLowerCase().includes(searchLower) ||
      actionLabels[log.action]?.toLowerCase().includes(searchLower) ||
      log.user_id?.toLowerCase().includes(searchLower)
    );
  });

  const chartData = (() => {
    const buckets: Record<string, number> = {};
    logs.forEach((l) => {
      const d = new Date(l.created_at).toLocaleDateString('ru-RU');
      buckets[d] = (buckets[d] || 0) + 1;
    });
    return Object.entries(buckets).slice(-14).map(([date, count]) => ({ date, count }));
  })();

  if (role !== 'admin' && role !== 'auditor' && role !== 'superadmin') {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-12">
          <Shield className="w-12 h-12 text-destructive mb-4" />
          <h2 className="text-xl font-bold mb-2">Доступ запрещён</h2>
          <p className="text-muted-foreground">
            У вас нет прав для просмотра журнала аудита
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
          <div>
            <h1 className="text-2xl font-bold">Журнал аудита</h1>
            <p className="text-muted-foreground">История всех действий в системе</p>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по действиям..."
              className="pl-10 bg-secondary"
            />
          </div>

          {/* Logs Table */}
          <Card className="bg-card border-border overflow-hidden">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScrollText className="w-5 h-5 text-primary" />
                Записи журнала
                <span className="text-sm font-normal text-muted-foreground">({filteredLogs.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <ScrollText className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Нет записей</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border bg-secondary/50">
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">Действие</th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">Ресурс</th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">Дата</th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">Hash</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLogs.map((log) => {
                        const actionConfig = actionColors[log.action] || { icon: CheckCircle, color: 'text-muted-foreground' };
                        const Icon = actionConfig.icon;
                        return (
                          <tr key={log.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-2">
                                <Icon className={`w-4 h-4 ${actionConfig.color}`} />
                                <span className="text-sm">{actionLabels[log.action] || log.action}</span>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="text-sm text-muted-foreground">{log.resource_type || '-'}</span>
                            </td>
                            <td className="p-4">
                              <span className="text-sm">{new Date(log.created_at).toLocaleString('ru-RU')}</span>
                            </td>
                            <td className="p-4">
                              <code className="text-xs font-mono text-muted-foreground">{log.current_hash.slice(0, 16)}...</code>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="bg-card border-border">
            <CardHeader><CardTitle className="text-sm">События за 14 дней</CardTitle></CardHeader>
            <CardContent style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent>
              <h3 className="font-semibold">Быстрые действия</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Button variant="outline" onClick={verifyHashChain} disabled={verifying || logs.length === 0} className="w-full gap-2">
                  <RefreshCw className={`w-4 h-4 ${verifying ? 'animate-spin' : ''}`} />
                  Проверить цепочку
                </Button>
                <Button variant="outline" onClick={exportLogs} className="w-full gap-2">
                  <Download className="w-4 h-4" />
                  Экспорт
                </Button>
              </div>
            </CardContent>
          </Card>

          {hashChainValid !== null && (
            <Card className={`border ${hashChainValid ? 'border-success/50 bg-success/5' : 'border-destructive/50 bg-destructive/5'}`}>
              <CardContent className="flex items-center gap-3 py-4">
                {hashChainValid ? (
                  <>
                    <CheckCircle className="w-5 h-5 text-success" />
                    <div>
                      <p className="font-medium text-success">Целостность подтверждена</p>
                      <p className="text-sm text-muted-foreground">Все {logs.length} записей валидны. Hash-цепочка не нарушена.</p>
                    </div>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-destructive" />
                    <div>
                      <p className="font-medium text-destructive">Нарушение целостности!</p>
                      <p className="text-sm text-muted-foreground">Обнаружены изменения в журнале аудита</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </DashboardLayout>
  );
}
