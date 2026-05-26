import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuditLog } from '@/hooks/useAuditLog';
import {
  Settings,
  Shield,
  Lock,
  Clock,
  Key,
  Bell,
  Download,
  Upload,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

export function SettingsPage() {
  const { profile, setPin, user, updateProfile } = useAuth();
  const { logAction } = useAuditLog();
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPin, setNewPin] = useState(['', '', '', '']);
  const [confirmPin, setConfirmPin] = useState(['', '', '', '']);
  const [pinStep, setPinStep] = useState<'new' | 'confirm'>('new');
  const [pinError, setPinError] = useState('');
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const confirmPinRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [settings, setSettings] = useState({
    autoLock: true,
    lockTimeout: 5,
    showNotifications: true,
    exportEncrypted: true,
  });

  const handlePinChange = (
    index: number,
    value: string,
    isConfirm: boolean = false
  ) => {
    if (!/^\d*$/.test(value)) return;

    const pinArray = isConfirm ? [...confirmPin] : [...newPin];
    const refs = isConfirm ? confirmPinRefs : pinInputRefs;
    
    pinArray[index] = value.slice(-1);
    
    if (isConfirm) {
      setConfirmPin(pinArray);
    } else {
      setNewPin(pinArray);
    }

    if (value && index < 3) {
      refs.current[index + 1]?.focus();
    }

    // Auto proceed when all digits entered
    if (pinArray.every((d) => d) && index === 3) {
      if (!isConfirm) {
        setPinStep('confirm');
        setTimeout(() => confirmPinRefs.current[0]?.focus(), 100);
      } else {
        handleSetPin(pinArray.join(''));
      }
    }
  };

  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent,
    isConfirm: boolean = false
  ) => {
    const pinArray = isConfirm ? confirmPin : newPin;
    const refs = isConfirm ? confirmPinRefs : pinInputRefs;

    if (e.key === 'Backspace' && !pinArray[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const handleSetPin = async (confirmedPin: string) => {
    if (newPin.join('') !== confirmedPin) {
      setPinError('PIN-коды не совпадают');
      setConfirmPin(['', '', '', '']);
      confirmPinRefs.current[0]?.focus();
      return;
    }

    try {
      await setPin(confirmedPin);
      await logAction({
        action: 'PIN_CHANGED',
        details: {},
      });
      toast.success('PIN-код установлен');
      setNewPin(['', '', '', '']);
      setConfirmPin(['', '', '', '']);
      setPinStep('new');
      setPinError('');
    } catch (error) {
      console.error('Failed to set PIN:', error);
      toast.error('Ошибка установки PIN');
    }
  };

  const resetPinForm = () => {
    setNewPin(['', '', '', '']);
    setConfirmPin(['', '', '', '']);
    setPinStep('new');
    setPinError('');
    pinInputRefs.current[0]?.focus();
  };

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setAvatarUrl(profile?.avatar_url ?? '');
  }, [profile]);

  const handleSaveProfile = async () => {
    if (!updateProfile || !user) return;
    setSavingProfile(true);
    try {
      await updateProfile({ full_name: fullName || null, avatar_url: avatarUrl || null });
      await logAction({ action: 'PROFILE_UPDATED', details: {} });
      toast.success('Профиль обновлён');
    } catch (error) {
      console.error('Failed to update profile', error);
      toast.error('Ошибка при сохранении профиля');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="animate-fade-in grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Header full width */}
        <div className="md:col-span-3">
          <h1 className="text-2xl font-bold">Настройки</h1>
          <p className="text-muted-foreground">Управление безопасностью и настройками системы</p>
        </div>

        {/* Left column - main settings */}
        <div className="md:col-span-2 space-y-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary" />
              {profile?.pin_hash ? 'Изменить PIN-код' : 'Установить PIN-код'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              PIN-код используется для дополнительной защиты при входе в систему
            </p>

            {pinStep === 'new' ? (
              <div className="space-y-4">
                <Label>Введите новый PIN</Label>
                <div className="flex justify-center gap-3">
                  {newPin.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => { pinInputRefs.current[index] = el; }}
                      type="password"
                      inputMode="numeric"
                      value={digit}
                      onChange={(e) => handlePinChange(index, e.target.value)}
                      onKeyDown={(e) => handlePinKeyDown(index, e)}
                      className="w-12 h-12 text-center text-xl font-bold bg-secondary border-2 border-border rounded-lg focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                      maxLength={1}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Label>Подтвердите PIN</Label>
                <div className="flex justify-center gap-3">
                  {confirmPin.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => { confirmPinRefs.current[index] = el; }}
                      type="password"
                      inputMode="numeric"
                      value={digit}
                      onChange={(e) => handlePinChange(index, e.target.value, true)}
                      onKeyDown={(e) => handlePinKeyDown(index, e, true)}
                      className="w-12 h-12 text-center text-xl font-bold bg-secondary border-2 border-border rounded-lg focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                      maxLength={1}
                    />
                  ))}
                </div>
                {pinError && (
                  <div className="flex items-center justify-center gap-2 text-destructive text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    {pinError}
                  </div>
                )}
                <Button variant="ghost" onClick={resetPinForm} className="w-full">
                  Начать заново
                </Button>
              </div>
            )}

            {profile?.pin_hash && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-success/10 text-success text-sm">
                <CheckCircle className="w-4 h-4" />
                PIN-код установлен
              </div>
            )}
          </CardContent>
        </Card>

        {/* Auto Lock Settings */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Автоматическая блокировка
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Автоблокировка</p>
                <p className="text-sm text-muted-foreground">Блокировать сессию при бездействии</p>
              </div>
              <Switch
                checked={settings.autoLock}
                onCheckedChange={(checked) => setSettings({ ...settings, autoLock: checked })}
              />
            </div>

            {settings.autoLock && (
              <div className="space-y-2">
                <Label>Таймаут (минуты)</Label>
                <Input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.lockTimeout}
                  onChange={(e) => setSettings({ ...settings, lockTimeout: parseInt(e.target.value) || 5 })}
                  className="bg-secondary"
                />
              </div>
            )}
          </CardContent>
        </Card>

        </div>

        {/* Right column - quick info & actions */}
        <aside className="md:col-span-1 space-y-6">
          <Card className="bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center glow-primary">
                  <Shield className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Безопасность</h3>
                  <p className="text-sm text-muted-foreground">AES-256-GCM шифрование • Hash-цепочка аудита • RBAC</p>
                </div>
              </div>
            </CardContent>
          </Card>

          
        </aside>
      </div>
    </DashboardLayout>
  );
}
