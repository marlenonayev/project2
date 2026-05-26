import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Shield, Lock, AlertCircle } from 'lucide-react';
import { useAuditLog } from '@/hooks/useAuditLog';

export function PinVerification() {
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);
  
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { verifyPin, profile, signOut } = useAuth();
  const { logAction } = useAuditLog();

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (lockedUntil) {
      const interval = setInterval(() => {
        if (new Date() >= lockedUntil) {
          setLockedUntil(null);
          setError('');
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [lockedUntil]);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value.slice(-1);
    setPin(newPin);

    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits entered
    if (newPin.every((d) => d) && index === 3) {
      handleSubmit(newPin.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (pinCode: string) => {
    if (lockedUntil && new Date() < lockedUntil) {
      return;
    }

    setError('');
    setLoading(true);

    const isValid = await verifyPin(pinCode);

    if (!isValid) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);

      if (newAttempts >= 3) {
        const lockTime = new Date(Date.now() + 30 * 1000);
        setLockedUntil(lockTime);
        setError('PIN заблокирован на 30 секунд');
        setAttempts(0);
      } else {
        setError(`Неверный PIN. Осталось попыток: ${3 - newAttempts}`);
      }

      setPin(['', '', '', '']);
      inputRefs.current[0]?.focus();

      await logAction({
        action: 'PIN_VERIFICATION_FAILED',
        details: { attempt: newAttempts },
      });
    } else {
      await logAction({
        action: 'PIN_VERIFICATION_SUCCESS',
      });
    }

    setLoading(false);
  };

  const isLocked = lockedUntil && new Date() < lockedUntil;
  const secondsLeft = lockedUntil ? Math.max(0, Math.ceil((lockedUntil.getTime() - Date.now()) / 1000)) : 0;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-secondary/20">
      <div className="w-full max-w-sm">
        <div className="glass rounded-2xl p-8 shadow-elevated animate-scale-in">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mb-4 glow-primary">
              <Lock className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-bold">Введите PIN-код</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {profile?.full_name || 'Пользователь'}
            </p>
          </div>

          <div className="flex justify-center gap-3 mb-6">
            {pin.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="password"
                inputMode="numeric"
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                disabled={isLocked || loading}
                className="w-14 h-14 text-center text-2xl font-bold bg-secondary border-2 border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all disabled:opacity-50"
                maxLength={1}
              />
            ))}
          </div>

          {error && (
            <div className="flex items-center justify-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm mb-4">
              <AlertCircle className="w-4 h-4" />
              {isLocked ? `${error} (${secondsLeft}с)` : error}
            </div>
          )}

          <div className="space-y-3">
            <Button
              variant="ghost"
              className="w-full text-muted-foreground hover:text-foreground"
              onClick={signOut}
            >
              Выйти из системы
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-border">
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Shield className="w-3 h-3" />
              <span>Защита данных активна</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
