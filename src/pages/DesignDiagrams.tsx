import React from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Download, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function DesignDiagrams() {
  const navigate = useNavigate();

  const exportSvg = (id: string, name: string) => {
    const svg = document.getElementById(id) as SVGElement | null;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="animate-fade-in grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div>
            <h1 className="text-2xl font-bold gradient-text">Диаграммы системы защиты данных</h1>
          </div>

          <section className="grid md:grid-cols-2 gap-6">
            <Card className="p-6">
              <CardHeader>
                <CardTitle className="text-lg font-semibold mb-2">Архитектура системы</CardTitle>
              </CardHeader>
              <CardContent>
                <svg id="diagram-arch" viewBox="0 0 800 300" className="w-full h-64" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <marker id="arrow" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto">
                      <path d="M0 0 L10 5 L0 10 z" fill="#94a3b8" />
                    </marker>
                  </defs>

                  <g className="animate-fade-in">
                    <rect x="20" y="20" width="220" height="100" rx="12" fill="#ffffff" stroke="#e6eef6" />
                    <text x="130" y="75" textAnchor="middle" fill="#0f172a" fontSize="14">Web клиент (frontend)</text>

                    <rect x="290" y="20" width="220" height="100" rx="12" fill="#fffaf0" stroke="#ffe6e6" />
                    <text x="400" y="75" textAnchor="middle" fill="#271f1f" fontSize="14">API / Business Logic</text>

                    <rect x="560" y="20" width="220" height="100" rx="12" fill="#f6fbff" stroke="#e7e3ff" />
                    <text x="670" y="75" textAnchor="middle" fill="#1e1b4b" fontSize="14">Хранилище (Encrypted DB)</text>

                    <path className="diagram-line delay-1" d="M240 70 L290 70" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrow)" />
                    <path className="diagram-line delay-2" d="M510 70 L560 70" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrow)" />

                    <rect x="300" y="150" width="200" height="100" rx="12" fill="#ffffff" stroke="#e6eef6" />
                    <text x="400" y="200" textAnchor="middle" fill="#0f172a" fontSize="14">Supabase / Auth</text>

                    <path className="diagram-line" d="M400 120 L400 150" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrow)" />
                  </g>
                </svg>
              </CardContent>
            </Card>

            <Card className="p-6">
              <CardHeader>
                <CardTitle className="text-lg font-semibold mb-2">Поток данных и шифрование</CardTitle>
              </CardHeader>
              <CardContent>
                <svg id="diagram-flow" viewBox="0 0 800 300" className="w-full h-64" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <marker id="arrow2" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto">
                      <path d="M0 0 L10 5 L0 10 z" fill="#94a3b8" />
                    </marker>
                  </defs>

                  <rect x="40" y="40" width="140" height="60" rx="10" fill="#f0f9ff" stroke="#c7e7ff" />
                  <text x="110" y="75" textAnchor="middle" fontSize="12" fill="#0f172a">Пользователь</text>

                  <rect x="260" y="30" width="160" height="80" rx="10" fill="#fffaf0" stroke="#ffd3cc" />
                  <text x="340" y="75" textAnchor="middle" fontSize="12" fill="#271f1f">Клиент: AES-256-GCM</text>

                  <rect x="520" y="40" width="180" height="60" rx="10" fill="#f6fffa" stroke="#bbf7d0" />
                  <text x="610" y="75" textAnchor="middle" fontSize="12" fill="#065f46">Хранилище (зашифровано)</text>

                  <path className="diagram-line delay-1" d="M180 70 L260 70" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrow2)" />
                  <path className="diagram-line delay-2" d="M420 70 L520 70" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrow2)" />

                  <text x="350" y="120" textAnchor="middle" fontSize="12" fill="#374151">Клиент шифрует данные перед отправкой</text>

                  <g>
                    <circle className="diagram-pulse" cx="180" cy="70" r="6" fill="#60a5fa" opacity="0.9" />
                    <circle className="diagram-pulse" cx="420" cy="70" r="6" fill="#34d399" opacity="0.9" />
                  </g>
                </svg>
              </CardContent>
            </Card>
          </section>

          <section>
            <Card className="p-6">
              <CardHeader>
                <CardTitle className="text-lg font-semibold mb-2">Матрица ролей и разграничение доступа</CardTitle>
              </CardHeader>
              <CardContent>
                <svg id="diagram-roles" viewBox="0 0 760 260" className="w-full h-56" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <style>{`
                      .role-header { font: 600 12px sans-serif; fill: #0f172a; }
                      .cell-label { font: 12px sans-serif; fill: #0f172a; }
                      .row-label { font: 600 12px sans-serif; fill: #374151; }
                    `}</style>
                  </defs>

                  {/* Column headers */}
                  <rect x="160" y="20" width="120" height="36" rx="8" fill="#fff4e6" stroke="#ffd08a" />
                  <text x="220" y="43" textAnchor="middle" className="role-header">Admin</text>

                  <rect x="280" y="20" width="120" height="36" rx="8" fill="#f0fff4" stroke="#a7f3d0" />
                  <text x="340" y="43" textAnchor="middle" className="role-header">User</text>

                  <rect x="400" y="20" width="120" height="36" rx="8" fill="#f6f5ff" stroke="#d6cbff" />
                  <text x="460" y="43" textAnchor="middle" className="role-header">Auditor</text>

                  <rect x="520" y="20" width="120" height="36" rx="8" fill="#fff7f0" stroke="#ffd6a5" />
                  <text x="580" y="43" textAnchor="middle" className="role-header">Superadmin</text>

                  {/* Row labels */}
                  <g>
                    <text x="20" y="80" className="row-label">Просмотр записей</text>
                    <text x="20" y="120" className="row-label">Создание / Редактирование</text>
                    <text x="20" y="160" className="row-label">Удаление</text>
                    <text x="20" y="200" className="row-label">Управление пользователями</text>
                    <text x="20" y="240" className="row-label">Просмотр журнала аудита</text>
                  </g>

                  {/* Grid lines */}
                  <g stroke="#e6eef6" strokeWidth="1">
                    <line x1="150" y1="60" x2="660" y2="60" />
                    <line x1="150" y1="100" x2="660" y2="100" />
                    <line x1="150" y1="140" x2="660" y2="140" />
                    <line x1="150" y1="180" x2="660" y2="180" />
                    <line x1="150" y1="220" x2="660" y2="220" />
                    <line x1="150" y1="60" x2="150" y2="220" />
                    <line x1="270" y1="60" x2="270" y2="220" />
                    <line x1="390" y1="60" x2="390" y2="220" />
                    <line x1="510" y1="60" x2="510" y2="220" />
                    <line x1="630" y1="60" x2="630" y2="220" />
                  </g>

                  {/* Helper: draw check (green) and cross (red) symbols */}
                  {/* Check function: circle + path, Cross: circle + two lines */}

                  {/* Permissions matrix (order: Admin, User, Auditor, Superadmin) */}
                  {/* Row 1: View Records -> Admin(Y), User(Y), Auditor(Y), Superadmin(Y) */}
                  <g>
                    {/* Admin */}
                    <circle cx="210" cy="80" r="10" fill="#10b981" />
                    <path d="M204 80 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                    {/* User */}
                    <circle cx="330" cy="80" r="10" fill="#10b981" />
                    <path d="M324 80 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                    {/* Auditor */}
                    <circle cx="450" cy="80" r="10" fill="#10b981" />
                    <path d="M444 80 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                    {/* Superadmin */}
                    <circle cx="570" cy="80" r="10" fill="#10b981" />
                    <path d="M564 80 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>

                  {/* Row 2: Create/Edit -> Admin(Y), User(Y), Auditor(N), Superadmin(Y) */}
                  <g>
                    <circle cx="210" cy="120" r="10" fill="#10b981" />
                    <path d="M204 120 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    <circle cx="330" cy="120" r="10" fill="#10b981" />
                    <path d="M324 120 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    {/* Auditor: no */}
                    <circle cx="450" cy="120" r="10" fill="#94a3b8" />
                    <line x1="444" y1="114" x2="456" y2="126" stroke="#ffffff" strokeWidth="2" />
                    <line x1="456" y1="114" x2="444" y2="126" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="570" cy="120" r="10" fill="#10b981" />
                    <path d="M564 120 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>

                  {/* Row 3: Delete -> Admin(Y), User(N), Auditor(N), Superadmin(Y) */}
                  <g>
                    <circle cx="210" cy="160" r="10" fill="#10b981" />
                    <path d="M204 160 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    <circle cx="330" cy="160" r="10" fill="#ef4444" />
                    <line x1="324" y1="154" x2="336" y2="166" stroke="#ffffff" strokeWidth="2" />
                    <line x1="336" y1="154" x2="324" y2="166" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="450" cy="160" r="10" fill="#ef4444" />
                    <line x1="444" y1="154" x2="456" y2="166" stroke="#ffffff" strokeWidth="2" />
                    <line x1="456" y1="154" x2="444" y2="166" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="570" cy="160" r="10" fill="#10b981" />
                    <path d="M564 160 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>

                  {/* Row 4: Manage Users -> Admin(Y), User(N), Auditor(N), Superadmin(Y) */}
                  <g>
                    <circle cx="210" cy="200" r="10" fill="#10b981" />
                    <path d="M204 200 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    <circle cx="330" cy="200" r="10" fill="#ef4444" />
                    <line x1="324" y1="194" x2="336" y2="206" stroke="#ffffff" strokeWidth="2" />
                    <line x1="336" y1="194" x2="324" y2="206" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="450" cy="200" r="10" fill="#ef4444" />
                    <line x1="444" y1="194" x2="456" y2="206" stroke="#ffffff" strokeWidth="2" />
                    <line x1="456" y1="194" x2="444" y2="206" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="570" cy="200" r="10" fill="#10b981" />
                    <path d="M564 200 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>

                  {/* Row 5: View Audit Logs -> Admin(Y), User(N), Auditor(Y), Superadmin(Y) */}
                  <g>
                    <circle cx="210" cy="240" r="10" fill="#10b981" />
                    <path d="M204 240 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    <circle cx="330" cy="240" r="10" fill="#94a3b8" />
                    <line x1="324" y1="234" x2="336" y2="246" stroke="#ffffff" strokeWidth="2" />
                    <line x1="336" y1="234" x2="324" y2="246" stroke="#ffffff" strokeWidth="2" />

                    <circle cx="450" cy="240" r="10" fill="#10b981" />
                    <path d="M444 240 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />

                    <circle cx="570" cy="240" r="10" fill="#10b981" />
                    <path d="M564 240 l3 3 l6 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>

                  {/* Legend */}
                  <g transform="translate(150, 260)">
                    <rect x="0" y="0" width="420" height="36" rx="8" fill="#ffffff" stroke="#e6eef6" />
                    <circle cx="28" cy="18" r="8" fill="#10b981" />
                    <text x="48" y="22" fontSize="12" fill="#334155">Разрешено</text>
                    <circle cx="160" cy="18" r="8" fill="#ef4444" />
                    <text x="180" y="22" fontSize="12" fill="#334155">Запрещено</text>
                    <circle cx="300" cy="18" r="8" fill="#94a3b8" />
                    <text x="320" y="22" fontSize="12" fill="#334155">Не применимо</text>
                  </g>
                </svg>
              </CardContent>
            </Card>
          </section>
        </div>

        <aside className="space-y-4">
          <Card className="bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Shield className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Диаграммы</h3>
                  <p className="text-sm text-muted-foreground">Визуализация архитектуры и потоков данных</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent>
              <h3 className="font-semibold">Быстрые действия</h3>
              <div className="mt-4 flex flex-col gap-3">
                <Button variant="outline" onClick={() => navigate('/dashboard')} className="w-full gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  Назад на панель
                </Button>
                <Button variant="ghost" onClick={() => exportSvg('diagram-arch', 'architecture')} className="w-full">Скачать архитектуру (SVG)</Button>
                <Button variant="ghost" onClick={() => exportSvg('diagram-flow', 'data-flow')} className="w-full">Скачать поток (SVG)</Button>
                <Button variant="ghost" onClick={() => exportSvg('diagram-roles', 'roles-matrix')} className="w-full">Скачать матрицу ролей (SVG)</Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </DashboardLayout>
  );
}
