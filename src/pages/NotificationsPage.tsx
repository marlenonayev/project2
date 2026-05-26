import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Bell, Check, Trash2 } from 'lucide-react';

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [prefs, setPrefs] = useState<any>(null);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    setItems(data || []);
    const { data: p } = await supabase.from('notification_prefs').select('*').eq('user_id', user.id).maybeSingle();
    if (!p) {
      await supabase.from('notification_prefs').insert({ user_id: user.id });
      const { data: p2 } = await supabase.from('notification_prefs').select('*').eq('user_id', user.id).maybeSingle();
      setPrefs(p2);
    } else setPrefs(p);
  };
  useEffect(() => { load(); }, [user?.id]);

  // Realtime: listen for new notifications
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('notifications-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
        setItems((prev) => [payload.new as any, ...prev]);
        toast.success((payload.new as any).title);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const markRead = async (id: string) => { await supabase.from('notifications').update({ is_read: true }).eq('id', id); load(); };
  const markAllRead = async () => { await supabase.from('notifications').update({ is_read: true }).eq('user_id', user!.id); load(); };
  const del = async (id: string) => { await supabase.from('notifications').delete().eq('id', id); load(); };
  const updatePref = async (key: string, value: boolean) => {
    await supabase.from('notification_prefs').update({ [key]: value } as any).eq('user_id', user!.id);
    toast.success('Настройки сохранены'); load();
  };

  const unread = items.filter(i => !i.is_read).length;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Bell className="w-6 h-6" /> Уведомления {unread > 0 && <Badge>{unread}</Badge>}</h1>
        </div>
        <Tabs defaultValue="inbox">
          <TabsList>
            <TabsTrigger value="inbox">Входящие</TabsTrigger>
            <TabsTrigger value="prefs">Настройки</TabsTrigger>
          </TabsList>
          <TabsContent value="inbox">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Входящие</CardTitle>
                {unread > 0 && <Button size="sm" variant="outline" onClick={markAllRead}>Прочитать все</Button>}
              </CardHeader>
              <CardContent className="space-y-2">
                {items.length === 0 && <p className="text-muted-foreground text-sm">Нет уведомлений</p>}
                {items.map(n => (
                  <div key={n.id} className={`p-3 rounded border ${!n.is_read ? 'bg-accent/30 border-primary/30' : 'bg-card'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2"><Badge variant="outline" className="text-xs">{n.category}</Badge><p className="font-medium">{n.title}</p></div>
                        <p className="text-sm text-muted-foreground mt-1">{n.message}</p>
                        <p className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                      </div>
                      <div className="flex gap-1">
                        {!n.is_read && <Button size="icon" variant="ghost" onClick={() => markRead(n.id)}><Check className="w-4 h-4" /></Button>}
                        <Button size="icon" variant="ghost" onClick={() => del(n.id)}><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="prefs">
            <Card>
              <CardHeader><CardTitle>Настройки уведомлений</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {prefs && [
                  { key: 'inapp_all', label: 'In-app уведомления' },
                  { key: 'email_login_alerts', label: 'Email — алерты входа' },
                  { key: 'email_role_changes', label: 'Email — изменения ролей' },
                  { key: 'email_share_received', label: 'Email — поделились записью' },
                ].map(p => (
                  <div key={p.key} className="flex items-center justify-between border-b pb-2">
                    <Label>{p.label}</Label>
                    <Switch checked={prefs[p.key]} onCheckedChange={(v) => updatePref(p.key, v)} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}