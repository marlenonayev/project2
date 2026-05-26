import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAuditLog } from '@/hooks/useAuditLog';
import { toast } from 'sonner';
import { Shield, Building2, Mail, Inbox, Globe, History, Trash2, Plus, Check, X, Copy } from 'lucide-react';

type Role = 'user' | 'admin' | 'auditor' | 'superadmin';

export function AdminPage() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const isAdmin = role === 'admin' || role === 'superadmin';

  // Permissions matrix
  const [permissions, setPermissions] = useState<{ role: string; permission: string }[]>([]);
  // Departments
  const [depts, setDepts] = useState<{ id: string; name: string; description: string | null }[]>([]);
  const [newDept, setNewDept] = useState({ name: '', description: '' });
  // Invitations
  const [invites, setInvites] = useState<any[]>([]);
  const [newInvite, setNewInvite] = useState({ email: '', role: 'user' as Role });
  // Access requests
  const [requests, setRequests] = useState<any[]>([]);
  // IP whitelist
  const [ips, setIps] = useState<any[]>([]);
  const [newIp, setNewIp] = useState({ ip_address: '', description: '' });
  // Role history
  const [history, setHistory] = useState<any[]>([]);

  const loadAll = async () => {
    const [{ data: rp }, { data: d }, { data: inv }, { data: ar }, { data: ip }, { data: rh }] = await Promise.all([
      supabase.from('role_permissions').select('role, permission').order('role'),
      supabase.from('departments').select('*').order('name'),
      supabase.from('invitations').select('*').order('created_at', { ascending: false }),
      supabase.from('access_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('ip_whitelist').select('*').order('created_at', { ascending: false }),
      supabase.from('role_change_history').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    setPermissions(rp || []);
    setDepts(d || []);
    setInvites(inv || []);
    setRequests(ar || []);
    setIps(ip || []);
    setHistory(rh || []);
  };

  useEffect(() => { loadAll(); }, []);

  if (!isAdmin) {
    return <DashboardLayout><Card><CardContent className="p-6">Доступ только для администраторов.</CardContent></Card></DashboardLayout>;
  }

  const roles: Role[] = ['superadmin', 'admin', 'auditor', 'user'];
  const allPerms = Array.from(new Set(permissions.map(p => p.permission))).sort();
  const hasPerm = (r: string, p: string) => permissions.some(x => x.role === r && x.permission === p);

  const togglePerm = async (r: Role, p: string) => {
    if (hasPerm(r, p)) {
      await supabase.from('role_permissions').delete().eq('role', r).eq('permission', p as any);
    } else {
      await supabase.from('role_permissions').insert({ role: r, permission: p as any });
    }
    await logAction({ action: 'permission_toggle', resourceType: 'role_permission', details: { role: r, permission: p } });
    loadAll();
  };

  const addDept = async () => {
    if (!newDept.name) return;
    const { error } = await supabase.from('departments').insert(newDept);
    if (error) toast.error(error.message); else { toast.success('Отдел создан'); setNewDept({ name: '', description: '' }); loadAll(); }
  };
  const delDept = async (id: string) => { await supabase.from('departments').delete().eq('id', id); loadAll(); };

  const sendInvite = async () => {
    if (!newInvite.email) return;
    const { error } = await supabase.from('invitations').insert({ ...newInvite, invited_by: (await supabase.auth.getUser()).data.user?.id! });
    if (error) toast.error(error.message); else { toast.success('Приглашение создано'); setNewInvite({ email: '', role: 'user' }); loadAll(); }
  };
  const revokeInvite = async (id: string) => { await supabase.from('invitations').update({ status: 'revoked' }).eq('id', id); loadAll(); };
  const copyToken = (t: string) => { navigator.clipboard.writeText(`${window.location.origin}/auth?invite=${t}`); toast.success('Ссылка скопирована'); };

  const reviewRequest = async (id: string, status: 'approved' | 'denied', userId: string, requested: Role) => {
    await supabase.from('access_requests').update({ status, reviewed_at: new Date().toISOString(), reviewed_by: (await supabase.auth.getUser()).data.user?.id }).eq('id', id);
    if (status === 'approved') {
      await supabase.from('user_roles').insert({ user_id: userId, role: requested });
      await supabase.from('role_change_history').insert({ user_id: userId, role: requested, action: 'granted', reason: 'Access request approved' });
    }
    await logAction({ action: 'access_request_review', resourceType: 'access_request', resourceId: id, details: { status } });
    loadAll();
  };

  const addIp = async () => {
    if (!newIp.ip_address) return;
    await supabase.from('ip_whitelist').insert(newIp);
    setNewIp({ ip_address: '', description: '' });
    loadAll();
  };
  const delIp = async (id: string) => { await supabase.from('ip_whitelist').delete().eq('id', id); loadAll(); };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="w-6 h-6" /> Администрирование</h1>
          <p className="text-muted-foreground text-sm">Управление ролями, отделами, приглашениями и политиками безопасности</p>
        </div>

        <Tabs defaultValue="permissions">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="permissions">Матрица ролей</TabsTrigger>
            <TabsTrigger value="departments">Отделы</TabsTrigger>
            <TabsTrigger value="invitations">Приглашения</TabsTrigger>
            <TabsTrigger value="requests">Запросы доступа</TabsTrigger>
            <TabsTrigger value="ip">IP-whitelist</TabsTrigger>
            <TabsTrigger value="history">История ролей</TabsTrigger>
          </TabsList>

          <TabsContent value="permissions">
            <Card>
              <CardHeader><CardTitle>Матрица «Роль × Разрешение»</CardTitle><CardDescription>Кликните, чтобы переключить разрешение</CardDescription></CardHeader>
              <CardContent className="overflow-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Разрешение</TableHead>{roles.map(r => <TableHead key={r} className="text-center">{r}</TableHead>)}</TableRow></TableHeader>
                  <TableBody>
                    {allPerms.map(p => (
                      <TableRow key={p}>
                        <TableCell className="font-mono text-xs">{p}</TableCell>
                        {roles.map(r => (
                          <TableCell key={r} className="text-center">
                            <button onClick={() => togglePerm(r, p)} className={`w-6 h-6 rounded ${hasPerm(r, p) ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                              {hasPerm(r, p) ? <Check className="w-4 h-4 mx-auto" /> : ''}
                            </button>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="departments">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="w-5 h-5" /> Отделы</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 flex-wrap">
                  <Input placeholder="Название" value={newDept.name} onChange={e => setNewDept({ ...newDept, name: e.target.value })} className="max-w-xs" />
                  <Input placeholder="Описание" value={newDept.description} onChange={e => setNewDept({ ...newDept, description: e.target.value })} className="max-w-xs" />
                  <Button onClick={addDept}><Plus className="w-4 h-4 mr-1" /> Добавить</Button>
                </div>
                <Table>
                  <TableHeader><TableRow><TableHead>Название</TableHead><TableHead>Описание</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {depts.map(d => (
                      <TableRow key={d.id}><TableCell>{d.name}</TableCell><TableCell className="text-muted-foreground">{d.description}</TableCell>
                        <TableCell><Button size="icon" variant="ghost" onClick={() => delDept(d.id)}><Trash2 className="w-4 h-4" /></Button></TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invitations">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Mail className="w-5 h-5" /> Приглашения</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 flex-wrap">
                  <Input placeholder="email@example.com" value={newInvite.email} onChange={e => setNewInvite({ ...newInvite, email: e.target.value })} className="max-w-xs" />
                  <Select value={newInvite.role} onValueChange={(v: Role) => setNewInvite({ ...newInvite, role: v })}>
                    <SelectTrigger className="max-w-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{roles.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button onClick={sendInvite}><Plus className="w-4 h-4 mr-1" /> Пригласить</Button>
                </div>
                <Table>
                  <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Роль</TableHead><TableHead>Статус</TableHead><TableHead>Истекает</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {invites.map(i => (
                      <TableRow key={i.id}>
                        <TableCell>{i.email}</TableCell>
                        <TableCell><Badge>{i.role}</Badge></TableCell>
                        <TableCell><Badge variant={i.status === 'pending' ? 'default' : 'secondary'}>{i.status}</Badge></TableCell>
                        <TableCell className="text-xs">{new Date(i.expires_at).toLocaleDateString()}</TableCell>
                        <TableCell className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => copyToken(i.token)}><Copy className="w-4 h-4" /></Button>
                          {i.status === 'pending' && <Button size="icon" variant="ghost" onClick={() => revokeInvite(i.id)}><X className="w-4 h-4" /></Button>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="requests">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Inbox className="w-5 h-5" /> Запросы на повышение прав</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Пользователь</TableHead><TableHead>Запрошенная роль</TableHead><TableHead>Причина</TableHead><TableHead>Статус</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {requests.map(r => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">{r.user_id.slice(0, 8)}…</TableCell>
                        <TableCell><Badge>{r.requested_role}</Badge></TableCell>
                        <TableCell className="max-w-xs truncate">{r.reason}</TableCell>
                        <TableCell><Badge variant={r.status === 'pending' ? 'default' : 'secondary'}>{r.status}</Badge></TableCell>
                        <TableCell>
                          {r.status === 'pending' && (
                            <div className="flex gap-1">
                              <Button size="sm" onClick={() => reviewRequest(r.id, 'approved', r.user_id, r.requested_role)}>Одобрить</Button>
                              <Button size="sm" variant="outline" onClick={() => reviewRequest(r.id, 'denied', r.user_id, r.requested_role)}>Отклонить</Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ip">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Globe className="w-5 h-5" /> Доверенные IP-адреса</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 flex-wrap">
                  <Input placeholder="192.168.1.1" value={newIp.ip_address} onChange={e => setNewIp({ ...newIp, ip_address: e.target.value })} className="max-w-xs" />
                  <Input placeholder="Описание" value={newIp.description} onChange={e => setNewIp({ ...newIp, description: e.target.value })} className="max-w-xs" />
                  <Button onClick={addIp}><Plus className="w-4 h-4 mr-1" /> Добавить</Button>
                </div>
                <Table>
                  <TableHeader><TableRow><TableHead>IP</TableHead><TableHead>Описание</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {ips.map(i => (
                      <TableRow key={i.id}><TableCell className="font-mono">{i.ip_address}</TableCell><TableCell>{i.description}</TableCell>
                        <TableCell><Button size="icon" variant="ghost" onClick={() => delIp(i.id)}><Trash2 className="w-4 h-4" /></Button></TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><History className="w-5 h-5" /> История изменений ролей</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>Дата</TableHead><TableHead>Пользователь</TableHead><TableHead>Роль</TableHead><TableHead>Действие</TableHead><TableHead>Причина</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {history.map(h => (
                      <TableRow key={h.id}>
                        <TableCell className="text-xs">{new Date(h.created_at).toLocaleString()}</TableCell>
                        <TableCell className="font-mono text-xs">{h.user_id.slice(0, 8)}…</TableCell>
                        <TableCell><Badge>{h.role}</Badge></TableCell>
                        <TableCell><Badge variant={h.action === 'granted' ? 'default' : 'secondary'}>{h.action}</Badge></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{h.reason}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}