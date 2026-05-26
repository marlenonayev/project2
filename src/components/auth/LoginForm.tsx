import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Shield, Eye, EyeOff, Lock, Mail, AlertCircle } from 'lucide-react';
import { useAuditLog } from '@/hooks/useAuditLog';

interface LoginFormProps {
  onToggleMode: () => void;
}

export function LoginForm({ onToggleMode }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);

  const { signIn } = useAuth();
  const { logAction } = useAuditLog();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Check if account is locked
    if (lockedUntil && new Date() < lockedUntil) {
      const secondsLeft = Math.ceil((lockedUntil.getTime() - Date.now()) / 1000);
      setError(`Аккаунт заблокирован. Попробуйте через ${secondsLeft} секунд.`);
      return;
    }

    setLoading(true);

    const { error: signInError } = await signIn(email, password);

    if (signInError) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);

      if (newAttempts >= 5) {
        const lockTime = new Date(Date.now() + 30 * 1000);
        setLockedUntil(lockTime);
        setError('Превышено количество попыток. Аккаунт заблокирован на 30 секунд.');
        setAttempts(0);
      } else {
        setError(`Неверные учётные данные. Осталось попыток: ${5 - newAttempts}`);
      }

      await logAction({
        action: 'LOGIN_FAILED',
        details: { email, attempt: newAttempts },
      });
    } else {
      await logAction({
        action: 'LOGIN_SUCCESS',
        details: { email },
      });
    }

    setLoading(false);
  };

  const isLocked = lockedUntil && new Date() < lockedUntil;

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="glass rounded-2xl p-8 shadow-elevated animate-scale-in">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mb-4 glow-primary">
            <Shield className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold gradient-text">ИС защиты пользовательских данных (RBAC)</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Защищённая система персональных данных
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className="pl-10 secure-input bg-secondary border-border"
                required
                disabled={isLocked || loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-medium">
              Пароль
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-10 pr-10 secure-input bg-secondary border-border"
                required
                disabled={isLocked || loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity"
            disabled={isLocked || loading}
          >
            {loading ? 'Вход...' : 'Войти в систему'}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={onToggleMode}
            className="text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            Нет аккаунта? <span className="text-primary font-medium">Регистрация</span>
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-border">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <div className="status-dot-online" />
            <span>Защищённое соединение</span>
          </div>
        </div>
      </div>
    </div>
  );
}
