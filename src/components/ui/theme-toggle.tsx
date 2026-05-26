import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Button } from './button';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Button variant="ghost" size="sm" aria-label="Toggle theme" className="flex items-center gap-2">
        <Sun className="w-4 h-4" />
      </Button>
    );
  }

  const current = resolvedTheme || theme;
  const toggle = () => {
    // Toggle to a full black theme named `black` (falls back to `light` when toggled off)
    if (current === 'black') {
      setTheme('light');
    } else {
      setTheme('black');
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      aria-label="Toggle theme"
      className="flex items-center gap-2"
    >
      {current === 'black' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      <span className="text-sm">{current === 'black' ? 'Светлая' : 'Чёрная'}</span>
    </Button>
  );
}

export default ThemeToggle;
