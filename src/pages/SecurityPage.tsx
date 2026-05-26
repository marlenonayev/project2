import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAuditLog } from '@/hooks/useAuditLog';
import { toast } from 'sonner';
import { Shield, Smartphone, Monitor, Bell, FileCheck, UserX, KeyRound, Trash2 } from 'lucide-react';

function genSecret() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
function genBackupCodes() {
  return Array.from({ length: 8 }, () => Math.random().toString(36).slice(2, 10).toUpperCase());
}

export function SecurityPage() {
  const { user } = useAuth();
  const { logAction } = useAuditLog();
  const [twofa, setTwofa] = useState<any>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>([]);
  const [delReq, setDelReq] = useState<any>(null);
  const [delReason, setDelReason] = useState('');

  const load = async () => {
    if (!user) return;
    const [{ data: tf }, { data: ss }, { data: al }, { data: cs }, { data: dr }] = await Promise.all([
      supabase.from('user_2fa').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('user_sessions').select('*').eq('user_id', user.id).order('last_seen', { ascending: false }),
      supabase.from('login_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      supabase.from('consents').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('deletion_requests').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    setTwofa(tf);
    setSessions(ss || []);
    setAlerts(al || []);
    setConsents(cs || []);
    setDelReq(dr);
  };

  useEffect(() => { load(); }, [user?.id]);

  const start2fa = async () => {
    const secret = genSecret();
    const codes = genBackupCodes();
    await supabase.from('user_2fa').upsert({ user_id: user!.id, secret, backup_codes: codes, enabled: false });
    setShowSetup(true);
    load();
  };
  const enable2fa = async () => {
    if (verifyCode.length < 4) { toast.error('Введите код'); return; }
    await supabase.from('user_2fa').update({ enabled: true }).eq('user_id', user!.id);
    await logAction({ action: '2fa_enabled', resourceType: 'user_2fa' });
    toast.success('2FA включена');
    setShowSetup(false); setVerifyCode(''); load();
  };
  const disable2fa = async () => {
    await supabase.from('user_2fa').update({ enabled: false }).eq('user_id', user!.id);
    await logAction({ action: '2fa_disabled', resourceType: 'user_2fa' });
    toast.success('2FA выключена'); load();
  };

  const endSession = async (id: string) => {
    await supabase.from('user_sessions').update({ is_active: false }).eq('id', id);
    await logAction({ action: 'session_terminated', resourceType: 'user_session', resourceId: id });
    toast.success('Сессия завершена'); load();
  };
  const endAll = async () => {
    await supabase.from('user_sessions').update({ is_active: false }).eq('user_id', user!.id);
    await logAction({ action: 'all_sessions_terminated', resourceType: 'user_session' });
    toast.success('Все сессии завершены'); load();
  };

  const ackAlert = async (id: string) => {
    await supabase.from('login_alerts').update({ acknowledged: true }).eq('id', id);
    load();
  };

  const grantConsent = async (type: string, granted: boolean) => {
    await supabase.from('consents').insert({ user_id: user!.id, consent_type: type, granted });
    await logAction({ action: 'consent_change', resourceType: 'consent', details: { type, granted } });
    toast.success('Согласие сохранено'); load();
  };

  const requestDeletion = async () => {
    await supabase.from('deletion_requests').insert({ user_id: user!.id, reason: delReason });
    await logAction({ action: 'deletion_requested', resourceType: 'deletion_request' });
    toast.success('Запрос отправлен на рассмотрение'); setDelReason(''); load();
  };

  const exportData = async () => {
    const [{ data: profile }, { data: records }, { data: logs }] = await Promise.all([
      supabase.from('profiles').select('*').eq('user_id', user!.id),
      supabase.from('personal_records').select('*').eq('user_id', user!.id),
      supabase.from('audit_logs').select('*').eq('user_id', user!.id),
    ]);
    const blob = new Blob([JSON.stringify({ profile, records, logs, exported_at: new Date() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `my-data-${Date.now()}.json`; a.click();
    await logAction({ action: 'data_exported', resourceType: 'gdpr' });
    toast.success('Данные экспортированы');
  };

  const consentTypes = [
    { key: 'pdn_processing', label: 'Обработка персональных данных' },
    { key: 'marketing', label: 'Маркетинговые рассылки' },
    { key: 'analytics', label: 'Аналитика поведения' },
  ];
  const lastConsent = (type: string) => consents.find(c => c.consent_type === type);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="w-6 h-6" /> Безопасность</h1>
          <p className="text-muted-foreground text-sm">2FA, сессии, согласия и управление аккаунтом</p>
        </div>

        <Tabs defaultValue="2fa">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="2fa">2FA</TabsTrigger>
            <TabsTrigger value="sessions">Сессии</TabsTrigger>
            <TabsTrigger value="alerts">Алерты входа</TabsTrigger>
            <TabsTrigger value="consents">Согласия</TabsTrigger>
            <TabsTrigger value="account">Аккаунт</TabsTrigger>
          </TabsList>

          <TabsContent value="2fa">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Smartphone className="w-5 h-5" /> Двухфакторная аутентификация</CardTitle>
                <CardDescription>Дополнительный код при каждом входе</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!twofa && <Button onClick={start2fa}>Настроить 2FA</Button>}
                {twofa && !twofa.enabled && (
                  <div className="space-y-3">
                    <Alert><AlertDescription>Секрет: <code className="font-mono">{twofa.secret}</code><br />Введите его в приложение-аутентификатор и подтвердите кодом.</AlertDescription></Alert>
                    <div className="flex gap-2">
                      <Input placeholder="6-значный код" value={verifyCode} onChange={e => setVerifyCode(e.target.value)} className="max-w-xs" />
                      <Button onClick={enable2fa}>Включить</Button>
                    </div>
                    <div>
                      <Label>Резервные коды</Label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                        {twofa.backup_codes?.map((c: string) => <code key={c} className="text-xs font-mono p-2 bg-muted rounded">{c}</code>)}
                      </div>
                    </div>
                  </div>
                )}
                {twofa?.enabled && (
                  <div className="flex items-center gap-3">
                    <Badge className="bg-green-600">Включена</Badge>
                    <Button variant="destructive" onClick={disable2fa}>Отключить</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sessions">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Monitor className="w-5 h-5" /> Активные сессии</CardTitle>
                <CardDescription>Завершите сессию, если она вам незнакома</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" onClick={endAll}>Завершить все</Button>
                <Table>
                  <TableHeader><TableRow><TableHead>Устройство</TableHead><TableHead>IP</TableHead><TableHead>Последний вход</TableHead><TableHead>Статус</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {sessions.map(s => (
                      <TableRow key={s.id}>
                        <TableCell className="text-xs">{s.device || s.user_agent?.slice(0, 40) || '—'}</TableCell>
                        <TableCell className="font-mono text-xs">{s.ip_address || '—'}</TableCell>
                        <TableCell className="text-xs">{new Date(s.last_seen).toLocaleString()}</TableCell>
                        <TableCell><Badge variant={s.is_active ? 'default' : 'secondary'}>{s.is_active ? 'активна' : 'завершена'}</Badge></TableCell>
                        <TableCell>{s.is_active && <Button size="sm" variant="ghost" onClick={() => endSession(s.id)}>Завершить</Button>}</TableCell>
                      </TableRow>
                    ))}
                    {sessions.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Нет записей</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="alerts">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="w-5 h-5" /> Подозрительная активность</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Дата</TableHead><TableHead>Тип</TableHead><TableHead>IP</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {alerts.map(a => (
                      <TableRow key={a.id}>
                        <TableCell className="text-xs">{new Date(a.created_at).toLocaleString()}</TableCell>
                        <TableCell><Badge>{a.alert_type}</Badge></TableCell>
                        <TableCell className="font-mono text-xs">{a.ip_address || '—'}</TableCell>
                        <TableCell>{!a.acknowledged && <Button size="sm" variant="ghost" onClick={() => ackAlert(a.id)}>Отметить</Button>}</TableCell>
                      </TableRow>
                    ))}
                    {alerts.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Нет алертов</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="consents">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><FileCheck className="w-5 h-5" /> Согласия на обработку данных</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {consentTypes.map(t => {
                  const c = lastConsent(t.key);
                  return (
                    <div key={t.key} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{t.label}</p>
                        <p className="text-xs text-muted-foreground">{c ? `${c.granted ? 'Дано' : 'Отозвано'} ${new Date(c.created_at).toLocaleDateString()}` : 'Не задано'}</p>
                      </div>
                      <Switch checked={c?.granted || false} onCheckedChange={(v) => grantConsent(t.key, v)} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="account">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5" /> Экспорт данных (GDPR)</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">Скачайте копию всех ваших данных в JSON.</p>
                  <Button onClick={exportData}>Скачать мои данные</Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-destructive"><UserX className="w-5 h-5" /> Удаление аккаунта</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {delReq ? (
                    <Alert><AlertDescription>Запрос на удаление в статусе: <Badge>{delReq.status}</Badge></AlertDescription></Alert>
                  ) : (
                    <>
                      <Textarea placeholder="Причина (необязательно)" value={delReason} onChange={e => setDelReason(e.target.value)} />
                      <Button variant="destructive" onClick={requestDeletion}><Trash2 className="w-4 h-4 mr-1" /> Запросить удаление</Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}