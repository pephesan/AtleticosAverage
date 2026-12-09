// src/components/Navbar.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Home, Users, Calendar, TrendingUp, DollarSign, Settings, Menu, X, LogOut, User } from 'lucide-react';
import * as gtag from '@/lib/gtag';
import { TEAM } from '@/lib/team';

// Botones sobre la barra verde: texto cal, fondo oscuro translúcido al pasar el mouse
const onFieldButton =
  'text-chalk/85 hover:text-chalk hover:bg-black/20 dark:hover:bg-black/20 focus-visible:ring-gold/60';

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Jugadores', href: '/players', icon: Users },
  { name: 'Juegos', href: '/games', icon: Calendar },
  { name: 'Estadísticas', href: '/stats', icon: TrendingUp },
  { name: 'Finanzas', href: '/finanzas', icon: DollarSign },
  { name: 'Admin', href: '/admin', icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    // Verificar si está autenticado
    const auth = localStorage.getItem('isAuthenticated');
    const user = localStorage.getItem('adminUser');
    setIsAuthenticated(auth === 'true');
    setUserName(user);
  }, [pathname]);

  const handleLogout = () => {
    // Track logout event
    gtag.event({
      action: 'logout',
      category: 'user_interaction',
      label: 'User Logout',
    });
  
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('adminUser');
    setIsAuthenticated(false);
    setUserName(null);
    window.location.href = '/';
  };

  const toggleMobileMenu = () => {
    const willOpen = !mobileMenuOpen;
    gtag.event({
      action: 'mobile_menu_toggle',
      category: 'navigation',
      label: willOpen ? 'Open Menu' : 'Close Menu',
    });
    setMobileMenuOpen(willOpen);
  };
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <nav className="sticky top-0 z-50 bg-field field-texture text-field-foreground shadow-md">
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group" onClick={closeMobileMenu}>
            <div className="relative w-12 h-12 rounded-full overflow-hidden ring-2 ring-chalk group-hover:ring-gold group-hover:rotate-12 transition-all duration-300">
              <div className="w-full h-full bg-black flex items-center justify-center">
                <Image
                  src={TEAM.logo}
                  alt={`Logo de ${TEAM.name}`}
                  width={40}
                  height={40}
                  className="object-contain"
                  priority
                />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="font-script text-3xl leading-none text-chalk drop-shadow-[0_2px_0_var(--stitch)] -rotate-3">
                {TEAM.shortName}
              </span>
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.35em] text-gold mt-1">
                {TEAM.city.split(',')[0]}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href));
              const Icon = item.icon;
              
              return (
                <Link
                    key={item.name}
                    href={item.href}
                    className="relative group"
                    onClick={() => {
                      gtag.event({
                        action: 'nav_click',
                        category: 'navigation',
                        label: `Desktop Nav - ${item.name}`,
                      });
                    }}
                  >
                  <div
                    className={cn(
                      'relative flex items-center gap-2 px-3 py-2 rounded-md font-display text-sm font-medium uppercase tracking-wider transition-colors duration-200',
                      isActive
                        ? 'bg-black/25 text-gold font-semibold'
                        : 'text-chalk/85 hover:text-chalk hover:bg-black/20'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                    {/* Línea de base dorada bajo la sección activa */}
                    {isActive && (
                      <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-gold" aria-hidden="true" />
                    )}
                  </div>

                </Link>
              );
            })}
            
            {/* Theme Toggle */}
            <div className="ml-2">
              <ThemeToggle className={onFieldButton} />
            </div>

            {/* User Badge - Mostrar si está autenticado */}
            {isAuthenticated && userName && (
              <Badge className="ml-2 bg-black/20 text-chalk border border-chalk/30 gap-1 px-3 py-1">
                <User className="w-3 h-3" />
                <span className="capitalize">{userName}</span>
              </Badge>
            )}

            {/* Logout Button - Visible siempre que esté autenticado */}
            {isAuthenticated && (
              <Button
                onClick={handleLogout}
                variant="ghost"
                size="sm"
                className="ml-2 gap-2 border border-chalk/30 text-chalk/85 hover:text-chalk hover:bg-stitch dark:hover:bg-stitch"
              >
                <LogOut className="w-4 h-4" />
                Salir
              </Button>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center gap-2">
            {/* User Badge Mobile */}
            {isAuthenticated && userName && (
              <Badge className="bg-black/20 text-chalk border border-chalk/30 gap-1 px-2 py-1 text-xs">
                <User className="w-3 h-3" />
                <span className="capitalize">{userName}</span>
              </Badge>
            )}
            
            <ThemeToggle className={onFieldButton} />
            
            {isAuthenticated && (
              <Button
                onClick={handleLogout}
                variant="ghost"
                size="icon"
                className="text-chalk/85 hover:text-chalk hover:bg-stitch dark:hover:bg-stitch"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            )}
            
            <button
              onClick={toggleMobileMenu}
              className="p-2 rounded-md text-chalk/85 hover:text-chalk hover:bg-black/20 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-white/10">
            <div className="flex flex-col gap-2">
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href));
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={closeMobileMenu}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium uppercase tracking-wide transition-colors duration-200',
                      isActive
                        ? 'bg-black/25 text-gold font-semibold'
                        : 'text-chalk/85 hover:text-chalk hover:bg-black/20'
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}

              {/* Logout Button Mobile */}
              {isAuthenticated && (
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  className="justify-start gap-3 px-4 py-3 text-chalk/85 hover:text-chalk hover:bg-stitch dark:hover:bg-stitch"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Cerrar Sesión</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="h-[3px] bg-field chalk-line" aria-hidden="true" />
    </nav>
  );
}