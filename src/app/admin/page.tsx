// src/app/admin/page.tsx
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Users, Calendar, BarChart3, Settings, Clock, AlertTriangle, Save, Download } from 'lucide-react';
import { IconBadge } from '@/components/IconBadge';
import { BatIcon, HelmetIcon } from '@/components/icons/baseball';

export default function AdminPage() {
  const adminSections = [
    {
      title: 'Gestión de Jugadores',
      description: 'Agregar, editar o eliminar jugadores del roster',
      icon: Users,
      href: '/players/manage',
      tone: 'bg-leather text-leather-foreground',
    },
    {
      title: 'Gestión de Juegos',
      description: 'Registrar resultados y programar nuevos juegos',
      icon: Calendar,
      href: '/admin/games',
      tone: 'bg-field text-field-foreground',
    },
    {
      title: 'Actualizar Estadísticas',
      description: 'Modificar estadísticas de jugadores',
      icon: BarChart3,
      href: '/admin/stats',
      tone: 'bg-clay text-clay-foreground',
    },
  ];

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center gap-3 mb-2">
            <IconBadge tone="leather" size="lg">
              <Settings />
            </IconBadge>
            <h1 className="text-4xl md:text-5xl font-black uppercase text-foreground">
              Panel Administrativo
            </h1>
          </div>
          <p className="text-muted-foreground text-lg ml-16">
            Gestiona jugadores, juegos y estadísticas del equipo
          </p>
        </div>

        {/* Warning Banner */}
        <Card className="border-0 shadow-xl bg-card border-2 backdrop-blur-xl">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <IconBadge tone="gold" size="md">
                <AlertTriangle />
              </IconBadge>
              <div className="flex-1">
                <h3 className="font-bold text-lg mb-2">Panel de Administración</h3>
                <p className="text-sm text-muted-foreground">
                  Los cambios que realices aquí afectarán directamente la base de datos. Asegúrate de verificar la información antes de guardar.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Admin Sections Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {adminSections.map((section) => {
            const Icon = section.icon;
            return (
              <Link key={section.href} href={section.href} className="group">
                <div className="relative">
                  <Card className="relative border-0 shadow-xl hover:shadow-2xl transition-all group-hover:scale-105 h-full bg-card backdrop-blur-xl">
                    <CardHeader>
                      <div className={`w-16 h-16 rounded-full ring-4 ring-chalk ${section.tone} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                        <Icon className="w-8 h-8 text-white" />
                      </div>
                      <CardTitle className="text-2xl group-hover:text-primary transition-colors">
                        {section.title}
                      </CardTitle>
                      <CardDescription className="text-base">
                        {section.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button className="w-full font-display uppercase tracking-wider text-white border-0">
                        Administrar →
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </Link>
            );
          })}

          {/* Respaldo: es una descarga, no una página */}
          <a href="/admin/respaldo" download className="group">
            <Card className="relative border-0 shadow-xl hover:shadow-2xl transition-all group-hover:scale-105 h-full bg-card backdrop-blur-xl">
              <CardHeader>
                <div className="w-16 h-16 rounded-full ring-4 ring-chalk bg-primary text-primary-foreground flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Download className="w-8 h-8 text-white" />
                </div>
                <CardTitle className="text-2xl group-hover:text-primary transition-colors">Respaldo en Excel</CardTitle>
                <CardDescription className="text-base">
                  Descarga todo (jugadores, juegos, jugadas, pitcheo y pagos) por si algo se borra
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full font-display uppercase tracking-wider text-white border-0" tabIndex={-1}>
                  Descargar →
                </Button>
              </CardContent>
            </Card>
          </a>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <div className="flex items-center justify-between">
                <Users className="w-10 h-10 opacity-80" />
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  Activos
                </Badge>
              </div>
              <CardTitle className="text-5xl font-black mt-4">5</CardTitle>
              <CardDescription className="text-scoreboard-muted text-base font-medium">
                Total Jugadores
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <div className="flex items-center justify-between">
                <Calendar className="w-10 h-10 opacity-80" />
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  Total
                </Badge>
              </div>
              <CardTitle className="text-5xl font-black mt-4">10</CardTitle>
              <CardDescription className="text-scoreboard-muted text-base font-medium">
                Juegos Registrados
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <div className="flex items-center justify-between">
                <Clock className="w-10 h-10 opacity-80" />
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  Reciente
                </Badge>
              </div>
              <CardTitle className="text-4xl font-black mt-4">Hoy</CardTitle>
              <CardDescription className="text-scoreboard-muted text-base font-medium">
                Última Actualización
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Info Card */}
        <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <IconBadge tone="leather" size="md">
                <BatIcon />
              </IconBadge>
              <CardTitle className="text-2xl">Consejos y Mejores Prácticas</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/30">
                <div className="flex items-start gap-3">
                  <IconBadge tone="primary" size="sm">
                    <BatIcon />
                  </IconBadge>
                  <div>
                    <h4 className="font-bold mb-1">Estadísticas</h4>
                    <p className="text-sm text-muted-foreground">
                      Actualiza las estadísticas después de cada juego para mantener los datos al día
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="p-4 rounded-xl bg-win/10 border border-win/30">
                <div className="flex items-start gap-3">
                  <IconBadge tone="win" size="sm">
                    <HelmetIcon />
                  </IconBadge>
                  <div>
                    <h4 className="font-bold mb-1">Números</h4>
                    <p className="text-sm text-muted-foreground">
                      Verifica que los números de jersey no se repitan al agregar nuevos jugadores
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="p-4 rounded-xl bg-leather/10 border border-leather/30">
                <div className="flex items-start gap-3">
                  <IconBadge tone="leather" size="sm">
                    <Save />
                  </IconBadge>
                  <div>
                    <h4 className="font-bold mb-1">Guardado</h4>
                    <p className="text-sm text-muted-foreground">
                      Los cambios se guardan automáticamente en la base de datos de Supabase
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}