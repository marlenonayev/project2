import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuditLog } from '@/hooks/useAuditLog';
import { encryptData, decryptData, deriveKey, hashData, maskData, maskPhone, maskEmail } from '@/lib/crypto';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Search,
  Eye,
  EyeOff,
  Edit,
  Trash2,
  FileText,
  User,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Lock,
  Shield,
  Share2,
  Filter,
} from 'lucide-react';
import { toast } from 'sonner';

interface PersonalRecord {
  id: string;
  record_type: string;
  encrypted_data: string;
  iv: string;
  data_hash: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

interface DecryptedRecord {
  id: string;
  type: string;
  data: Record<string, string>;
  created_at: string;
  updated_at: string;
}

const recordTypes = [
  { value: 'personal', label: 'Персональные данные', icon: User },
  { value: 'passport', label: 'Паспортные данные', icon: CreditCard },
  { value: 'contact', label: 'Контактные данные', icon: Phone },
  { value: 'address', label: 'Адрес', icon: MapPin },
  { value: 'medical', label: 'Медицинские данные', icon: FileText },
];

const fieldsByType: Record<string, { name: string; label: string; mask?: (v: string) => string }[]> = {
  personal: [
    { name: 'full_name', label: 'ФИО' },
    { name: 'birth_date', label: 'Дата рождения' },
    { name: 'birth_place', label: 'Место рождения' },
  ],
  passport: [
    { name: 'series', label: 'Серия', mask: maskData },
    { name: 'number', label: 'Номер', mask: maskData },
    { name: 'issued_by', label: 'Кем выдан' },
    { name: 'issued_date', label: 'Дата выдачи' },
  ],
  contact: [
    { name: 'phone', label: 'Телефон', mask: maskPhone },
    { name: 'email', label: 'Email', mask: maskEmail },
    { name: 'work_phone', label: 'Рабочий телефон', mask: maskPhone },
  ],
  address: [
    { name: 'city', label: 'Город' },
    { name: 'street', label: 'Улица' },
    { name: 'building', label: 'Дом' },
    { name: 'apartment', label: 'Квартира' },
    { name: 'postal_code', label: 'Индекс' },
  ],
  medical: [
    { name: 'blood_type', label: 'Группа крови' },
    { name: 'allergies', label: 'Аллергии' },
    { name: 'chronic', label: 'Хронические заболевания' },
    { name: 'insurance', label: 'Номер полиса', mask: maskData },
  ],
};

export function RecordsPage() {
  const { user } = useAuth();
  const { logAction } = useAuditLog();
  const [records, setRecords] = useState<DecryptedRecord[]>([]);
  const [sharedRecords, setSharedRecords] = useState<DecryptedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showData, setShowData] = useState<Record<string, boolean>>({});
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newRecordType, setNewRecordType] = useState('personal');
  const [newRecordData, setNewRecordData] = useState<Record<string, string>>({});
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [editing, setEditing] = useState<DecryptedRecord | null>(null);
  const [editData, setEditData] = useState<Record<string, string>>({});
  const [sharingRecord, setSharingRecord] = useState<DecryptedRecord | null>(null);
  const [shareEmail, setShareEmail] = useState('');
  const [sharePerm, setSharePerm] = useState<'read' | 'edit'>('read');
  const [shareDays, setShareDays] = useState<string>('7');

  useEffect(() => {
    if (user) {
      initializeEncryption();
    }
  }, [user]);

  useEffect(() => {
    if (encryptionKey) {
      loadRecords();
    }
  }, [encryptionKey]);

  const initializeEncryption = async () => {
    if (!user) return;
    // Use user ID as salt for key derivation
    const key = await deriveKey(user.id, 'SECUREPD_SALT_' + user.id);
    setEncryptionKey(key);
  };

  const loadRecords = async () => {
    if (!encryptionKey || !user) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('personal_records')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const decrypted: DecryptedRecord[] = await Promise.all(
        (data || []).map(async (record: PersonalRecord) => {
          try {
            const decryptedData = await decryptData(
              record.encrypted_data,
              record.iv,
              encryptionKey
            );
            return {
              id: record.id,
              type: record.record_type,
              data: JSON.parse(decryptedData),
              created_at: record.created_at,
              updated_at: record.updated_at,
            };
          } catch {
            return {
              id: record.id,
              type: record.record_type,
              data: { error: 'Ошибка расшифровки' },
              created_at: record.created_at,
              updated_at: record.updated_at,
            };
          }
        })
      );

      setRecords(decrypted);

      // Load records shared WITH this user
      const { data: shares } = await supabase
        .from('record_shares')
        .select('record_id, owner_id, permission, personal_records:record_id(*)')
        .eq('shared_with_id', user.id);
      const sharedDec: DecryptedRecord[] = await Promise.all(
        (shares || [])
          .map((s: any) => s.personal_records)
          .filter(Boolean)
          .map(async (r: PersonalRecord) => {
            // decrypt with OWNER key
            try {
              const ownerKey = await deriveKey(r.user_id, 'SECUREPD_SALT_' + r.user_id);
              const txt = await decryptData(r.encrypted_data, r.iv, ownerKey);
              return { id: r.id, type: r.record_type, data: JSON.parse(txt), created_at: r.created_at, updated_at: r.updated_at };
            } catch {
              return { id: r.id, type: r.record_type, data: { info: 'Зашифровано' }, created_at: r.created_at, updated_at: r.updated_at };
            }
          })
      );
      setSharedRecords(sharedDec);
    } catch (error) {
      console.error('Failed to load records:', error);
      toast.error('Ошибка загрузки записей');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRecord = async () => {
    if (!encryptionKey || !user) return;

    try {
      const dataString = JSON.stringify(newRecordData);
      const { encrypted, iv } = await encryptData(dataString, encryptionKey);
      const dataHash = await hashData(dataString);

      const { error } = await supabase.from('personal_records').insert({
        user_id: user.id,
        record_type: newRecordType,
        encrypted_data: encrypted,
        iv,
        data_hash: dataHash,
      });

      if (error) throw error;

      await logAction({
        action: 'RECORD_CREATED',
        resourceType: 'personal_record',
        details: { record_type: newRecordType },
      });

      toast.success('Запись создана');
      setIsCreateOpen(false);
      setNewRecordData({});
      loadRecords();
    } catch (error) {
      console.error('Failed to create record:', error);
      toast.error('Ошибка создания записи');
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      const { error } = await supabase
        .from('personal_records')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;

      await logAction({
        action: 'RECORD_DELETED',
        resourceType: 'personal_record',
        resourceId: id,
      });

      toast.success('Запись перемещена в корзину');
      loadRecords();
    } catch (error) {
      console.error('Failed to delete record:', error);
      toast.error('Ошибка удаления записи');
    }
  };

  const openEdit = (record: DecryptedRecord) => {
    setEditing(record);
    setEditData({ ...record.data });
  };

  const handleSaveEdit = async () => {
    if (!editing || !encryptionKey) return;
    try {
      const dataString = JSON.stringify(editData);
      const { encrypted, iv } = await encryptData(dataString, encryptionKey);
      const dataHash = await hashData(dataString);
      const { error } = await supabase
        .from('personal_records')
        .update({ encrypted_data: encrypted, iv, data_hash: dataHash })
        .eq('id', editing.id);
      if (error) throw error;
      await logAction({ action: 'RECORD_UPDATED', resourceType: 'personal_record', resourceId: editing.id });
      toast.success('Запись обновлена');
      setEditing(null);
      loadRecords();
    } catch (e) {
      console.error(e);
      toast.error('Ошибка обновления');
    }
  };

  const handleShare = async () => {
    if (!sharingRecord || !user) return;
    try {
      const { data: targetId, error: lookupErr } = await supabase.rpc('find_user_id_by_email', { _email: shareEmail });
      if (lookupErr) throw lookupErr;
      if (!targetId) { toast.error('Пользователь не найден'); return; }
      if (targetId === user.id) { toast.error('Нельзя поделиться с самим собой'); return; }
      const days = parseInt(shareDays, 10);
      const expires = days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null;
      const { error } = await supabase.from('record_shares').insert({
        record_id: sharingRecord.id,
        owner_id: user.id,
        shared_with_id: targetId as string,
        permission: sharePerm,
        expires_at: expires,
      });
      if (error) throw error;
      await logAction({ action: 'RECORD_SHARED', resourceType: 'personal_record', resourceId: sharingRecord.id, details: { permission: sharePerm, days } });
      toast.success('Доступ предоставлен');
      setSharingRecord(null); setShareEmail('');
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Ошибка');
    }
  };

  const toggleShowData = (id: string) => {
    setShowData((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyFilter = (list: DecryptedRecord[]) => list.filter((record) => {
    if (typeFilter !== 'all' && record.type !== typeFilter) return false;
    if (!searchQuery) return true;
    const s = searchQuery.toLowerCase();
    return (
      record.type.toLowerCase().includes(s) ||
      Object.values(record.data).some((v) => String(v).toLowerCase().includes(s))
    );
  });
  const filteredRecords = applyFilter(records);
  const filteredShared = applyFilter(sharedRecords);

  const getRecordIcon = (type: string) => {
    const found = recordTypes.find((rt) => rt.value === type);
    return found ? found.icon : FileText;
  };

  const getRecordLabel = (type: string) => {
    const found = recordTypes.find((rt) => rt.value === type);
    return found ? found.label : type;
  };

  const fullMask = (v: string) => {
    return '*'.repeat(v.length);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Мои записи</h1>
            <p className="text-muted-foreground">
              Управление персональными данными
            </p>
          </div>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Новая запись
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Создать запись</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Тип записи</Label>
                  <Select value={newRecordType} onValueChange={setNewRecordType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {recordTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <type.icon className="w-4 h-4" />
                            {type.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {fieldsByType[newRecordType]?.map((field) => (
                  <div key={field.name} className="space-y-2">
                    <Label>{field.label}</Label>
                    <Input
                      value={newRecordData[field.name] || ''}
                      onChange={(e) =>
                        setNewRecordData((prev) => ({
                          ...prev,
                          [field.name]: e.target.value,
                        }))
                      }
                      className="bg-secondary"
                    />
                  </div>
                ))}

                <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 text-sm">
                  <Lock className="w-4 h-4 text-primary" />
                  <span>Данные будут зашифрованы AES-256-GCM</span>
                </div>

                <Button onClick={handleCreateRecord} className="w-full">
                  Создать запись
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search + filter */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по записям..."
            className="pl-10 bg-secondary"
          />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="sm:w-56 bg-secondary"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all"><div className="flex items-center gap-2"><Filter className="w-4 h-4" /> Все типы</div></SelectItem>
              {recordTypes.map((t) => (
                <SelectItem key={t.value} value={t.value}><div className="flex items-center gap-2"><t.icon className="w-4 h-4" />{t.label}</div></SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs defaultValue="mine">
          <TabsList>
            <TabsTrigger value="mine">Мои ({filteredRecords.length})</TabsTrigger>
            <TabsTrigger value="shared">Со мной поделились ({filteredShared.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="mine">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredRecords.length === 0 ? (
          <Card className="bg-card border-border">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Shield className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">Нет записей</h3>
              <p className="text-sm text-muted-foreground text-center">
                Создайте первую запись для хранения персональных данных
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredRecords.map((record) => {
              const Icon = getRecordIcon(record.type);
              const isVisible = showData[record.id];
              const fields = fieldsByType[record.type] || [];

              return (
                <Card key={record.id} className="card-interactive bg-card border-border">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Icon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base">
                          {getRecordLabel(record.type)}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          Создано:{' '}
                          {new Date(record.created_at).toLocaleDateString('ru-RU')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleShowData(record.id)}
                      >
                        {isVisible ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(record)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setSharingRecord(record)}>
                        <Share2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteRecord(record.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {fields.map((field) => {
                        const value = record.data[field.name];
                        if (!value) return null;
                        const displayValue = isVisible ? value : fullMask(value);
                        return (
                          <div key={field.name} className="space-y-1">
                            <p className="text-xs text-muted-foreground">
                              {field.label}
                            </p>
                            <p className={`text-sm font-mono ${!isVisible ? 'masked-data' : ''}`}>
                              {displayValue}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
          </TabsContent>
          <TabsContent value="shared">
            {filteredShared.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">Никто не делился с вами записями</CardContent></Card>
            ) : (
              <div className="grid gap-4">
                {filteredShared.map((record) => {
                  const Icon = getRecordIcon(record.type);
                  const isVisible = showData[record.id];
                  const fields = fieldsByType[record.type] || [];
                  return (
                    <Card key={record.id} className="bg-card border-border">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-accent/30 flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                          <div>
                            <CardTitle className="text-base flex items-center gap-2">{getRecordLabel(record.type)} <Badge variant="outline" className="text-xs">общий доступ</Badge></CardTitle>
                            <p className="text-xs text-muted-foreground">{new Date(record.created_at).toLocaleDateString('ru-RU')}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => toggleShowData(record.id)}>{isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</Button>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {fields.map((field) => {
                            const value = record.data[field.name];
                            if (!value) return null;
                            return (
                              <div key={field.name} className="space-y-1">
                                <p className="text-xs text-muted-foreground">{field.label}</p>
                                <p className="text-sm font-mono">{isVisible ? value : fullMask(value)}</p>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Edit dialog */}
        <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Редактировать запись</DialogTitle></DialogHeader>
            <div className="space-y-3">
              {editing && (fieldsByType[editing.type] || []).map((field) => (
                <div key={field.name} className="space-y-1">
                  <Label>{field.label}</Label>
                  <Input value={editData[field.name] || ''} onChange={(e) => setEditData((p) => ({ ...p, [field.name]: e.target.value }))} className="bg-secondary" />
                </div>
              ))}
              <Button onClick={handleSaveEdit} className="w-full">Сохранить</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Share dialog */}
        <Dialog open={!!sharingRecord} onOpenChange={(o) => !o && setSharingRecord(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Share2 className="w-4 h-4" /> Поделиться записью</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Email пользователя</Label>
                <Input type="email" placeholder="user@example.com" value={shareEmail} onChange={(e) => setShareEmail(e.target.value)} className="bg-secondary" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Права</Label>
                  <Select value={sharePerm} onValueChange={(v) => setSharePerm(v as any)}>
                    <SelectTrigger className="bg-secondary"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read">Только чтение</SelectItem>
                      <SelectItem value="edit">Чтение + редактирование</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Срок (дни)</Label>
                  <Select value={shareDays} onValueChange={setShareDays}>
                    <SelectTrigger className="bg-secondary"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 день</SelectItem>
                      <SelectItem value="7">7 дней</SelectItem>
                      <SelectItem value="30">30 дней</SelectItem>
                      <SelectItem value="0">Без ограничений</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleShare} className="w-full">Предоставить доступ</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
