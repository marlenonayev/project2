import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <DashboardLayout>
      <div className="min-h-[60vh] bg-black text-white flex items-center justify-center">
        <Card className="w-full max-w-3xl bg-black/95 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-white">
              <AlertTriangle className="w-6 h-6 text-destructive" />
              Страница не найдена
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center gap-4 py-6">
              <h2 className="text-3xl font-bold text-white">404 — Не найдено</h2>
              <p className="text-neutral-300 text-center">Похоже, по этому адресу ничего нет: <span className="font-mono text-neutral-400">{location.pathname}</span></p>
              <div className="w-full flex justify-center mt-4">
                <Button onClick={() => navigate('/dashboard')} className="w-44">Вернуться на панель</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default NotFound;
