import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAuditLog } from '@/hooks/useAuditLog';
import { toast } from 'sonner';
import { Trash2, RotateCcw, Trash } from 'lucide-react';

export function TrashPage() {
  const { user } = useAuth();
  const { logAction } = useAuditLog();
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from('personal_records').select('*').eq('user_id', user.id).not('deleted_at', 'is', null).order('deleted_at', { ascending: false });
    setItems(data || []);
  };
  useEffect(() => { load(); }, [user?.id]);

  const restore = async (id: string) => {
    await supabase.from('personal_records').update({ deleted_at: null }).eq('id', id);
    await logAction({ action: 'record_restored', resourceType: 'personal_record', resourceId: id });
    toast.success('Восстановлено'); load();
  };
  const purge = async (id: string) => {
    await supabase.from('personal_records').delete().eq('id', id);
    await logAction({ action: 'record_purged', resourceType: 'personal_record', resourceId: id });
    toast.success('Удалено навсегда'); load();
  };
  const purgeAll = async () => {
    if (!confirm('Удалить все записи в корзине навсегда?')) return;
    await supabase.from('personal_records').delete().eq('user_id', user!.id).not('deleted_at', 'is', null);
    toast.success('Корзина очищена'); load();
  };

  const daysLeft = (d: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Trash2 className="w-6 h-6" /> Корзина</h1>
            <p className="text-muted-foreground text-sm">Записи хранятся 30 дней, затем удаляются автоматически</p>
          </div>
          {items.length > 0 && <Button variant="destructive" onClick={purgeAll}><Trash className="w-4 h-4 mr-1" /> Очистить</Button>}
        </div>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Тип</TableHead><TableHead>Удалена</TableHead><TableHead>Осталось дней</TableHead><TableHead></TableHead></TableRow></TableHeader>
              <TableBody>
                {items.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Корзина пуста</TableCell></TableRow>}
                {items.map(r => (
                  <TableRow key={r.id}>
                    <TableCell>{r.record_type}</TableCell>
                    <TableCell className="text-xs">{new Date(r.deleted_at).toLocaleString()}</TableCell>
                    <TableCell>{daysLeft(r.deleted_at)}</TableCell>
                    <TableCell className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => restore(r.id)}><RotateCcw className="w-4 h-4 mr-1" /> Восстановить</Button>
                      <Button size="sm" variant="ghost" onClick={() => purge(r.id)}><Trash className="w-4 h-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}