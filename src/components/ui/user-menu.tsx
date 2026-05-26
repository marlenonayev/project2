import React, { useState, useRef } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from './popover';
import { Avatar, AvatarImage, AvatarFallback } from './avatar';
import { Button } from './button';
import { Input } from './input';
import { Label } from './label';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function UserMenu() {
  const { profile, updateProfile, user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file?: File) => {
    if (!file || !user) return;
    setUploading(true);

    try {
      const useLocal = import.meta.env.VITE_USE_LOCAL_API === 'true';

      if (useLocal) {
        const localApi = import.meta.env.VITE_LOCAL_API_URL || 'http://localhost:4000';
        const form = new FormData();
        form.append('avatar', file);
        form.append('userId', user.id);

        const res = await fetch(`${localApi}/upload-avatar`, { method: 'POST', body: form });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json?.error || 'Ошибка загрузки аватара');
          return;
        }

        const publicUrl = json.url;
        if (!publicUrl) {
          toast.error('Не удалось получить URL загруженного аватара');
          return;
        }

        // update profile via local API
        try {
          await fetch(`${localApi}/profiles/${user.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ avatar_url: publicUrl }),
          });
        } catch (e) {
          console.warn('Failed to update profile on local API', e);
        }

        await updateProfile?.({ avatar_url: publicUrl });
        toast.success('Аватар загружен (локально)');
      } else {
        const filePath = `avatars/${user.id}-${Date.now()}-${file.name}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, file, { cacheControl: '3600', upsert: false });

        if (uploadError) {
          const msg = uploadError.message || String(uploadError);
          console.error('Upload failed:', uploadError);
          if (msg.toLowerCase().includes('bucket') || msg.toLowerCase().includes('not found')) {
            toast.error('Бакет "avatars" не найден. Создайте бакет в Supabase Storage и разрешите доступ.');
          } else {
            toast.error(`Ошибка загрузки аватара: ${msg}`);
          }
          return;
        }

        const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(filePath);
        const publicUrl = publicData?.publicUrl;

        if (!publicUrl) {
          console.error('No publicUrl returned for uploaded avatar', uploadData, publicData);
          toast.error('Не удалось получить публичный URL. Проверьте настройки бакета.');
          return;
        }

        await updateProfile?.({ avatar_url: publicUrl });
        toast.success('Аватар загружен');
      }
    } catch (err) {
      console.error('Upload failed', err);
      const msg = (err as { message?: string })?.message || String(err);
      toast.error(`Ошибка загрузки аватара: ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  const handleChooseFile = () => fileRef.current?.click();

  const handleSaveName = async () => {
    if (!updateProfile) return;
    try {
      await updateProfile({ full_name: name || null });
      toast.success('Имя обновлено');
      setEditing(false);
    } catch (err) {
      console.error('Save name error', err);
      toast.error('Ошибка при сохранении');
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full overflow-hidden">
            <Avatar>
              {profile?.avatar_url ? (
                <AvatarImage src={profile.avatar_url} alt={profile.full_name || 'avatar'} />
              ) : (
                <AvatarFallback>{profile?.full_name?.charAt(0) ?? 'U'}</AvatarFallback>
              )}
            </Avatar>
          </div>
        </Button>
      </PopoverTrigger>

      <PopoverContent>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full overflow-hidden">
              <Avatar>
                {profile?.avatar_url ? (
                  <AvatarImage src={profile.avatar_url} alt={profile.full_name || 'avatar'} />
                ) : (
                  <AvatarFallback>{profile?.full_name?.charAt(0) ?? 'U'}</AvatarFallback>
                )}
              </Avatar>
            </div>
            <div className="flex-1">
              {editing ? (
                <div className="space-y-2">
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                  <div className="flex gap-2">
                    <Button onClick={handleSaveName}>Сохранить</Button>
                    <Button variant="outline" onClick={() => { setEditing(false); setName(profile?.full_name ?? ''); }}>Отменить</Button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-medium">{profile?.full_name ?? 'Пользователь'}</p>
                  <p className="text-xs text-muted-foreground">Нажмите, чтобы редактировать</p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <Label>Аватар</Label>
            <div className="flex gap-2 mt-2">
              <Button onClick={handleChooseFile} disabled={uploading}>Загрузить с устройства</Button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
              <Button variant="ghost" onClick={() => setEditing(true)}>Изменить имя</Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default UserMenu;
