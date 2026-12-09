// src/components/LoginForm.tsx
'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Lock, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Contraseñas válidas - AGREGAR O QUITAR AQUÍ
  const VALID_PASSWORDS = ["cris", "pepe", "adan", "riki"];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
  
    setTimeout(() => {
      // Verificar si la contraseña está en el array (case insensitive)
      const normalizedPassword = password.toLowerCase();
      if (VALID_PASSWORDS.includes(normalizedPassword)) {
        // Guardar en localStorage que está autenticado Y el nombre de usuario
        localStorage.setItem('isAuthenticated', 'true');
        localStorage.setItem('adminUser', normalizedPassword); // ← AGREGAR ESTA LÍNEA
        
        // Redirigir a donde intentaba ir o a /admin por defecto
        const from = searchParams.get('from') || '/admin';
        router.push(from);
      } else {
        setError('Contraseña incorrecta');
        setPassword('');
      }
      setLoading(false);
    }, 500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        
        {/* Botón volver */}
        <Link href="/">
          <Button variant="ghost" className="mb-4 gap-2">
            <ArrowLeft className="w-4 h-4" />
            Volver al inicio
          </Button>
        </Link>

        {/* Logo y título */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-2xl bg-leather text-leather-foreground">
              <Lock className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-black uppercase text-foreground mb-2">
            Acceso Administrativo
          </h1>
          <p className="text-muted-foreground">Se requiere contraseña para continuar</p>
        </div>

        {/* Card de Login */}
        <Card className="border-0 shadow-2xl bg-card backdrop-blur-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Panel de Administración</CardTitle>
            <CardDescription>
              Esta sección está protegida
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Ingresa la contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 text-lg"
                  autoFocus
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-loss/10 border border-loss/20 text-loss text-sm text-center">
                  ❌ {error}
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-lg font-display uppercase tracking-wider"
                disabled={loading || !password}
              >
                {loading ? 'Verificando...' : 'Ingresar'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}