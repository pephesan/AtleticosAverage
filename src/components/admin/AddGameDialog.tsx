// src/components/admin/AddGameDialog.tsx
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addGame } from '@/lib/supabase-queries';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export function AddGameDialog() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    date: '',
    opponent: '',
    location: '' as 'home' | 'away' | '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // El marcador queda vacío: se llena al terminar el juego en el scorecard
      const game = await addGame({
        date: formData.date,
        opponent: formData.opponent,
        location: formData.location as 'home' | 'away',
      });

      setFormData({ date: '', opponent: '', location: '' });
      setOpen(false);
      // Directo a armar el lineup de este juego
      router.push(`/games/${game.id}/scorecard`);
    } catch (error) {
      console.error('Error agregando juego:', error);
      alert('Error al agregar juego');
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return null;
  }


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Registrar Juego
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar Nuevo Juego</DialogTitle>
          <DialogDescription>
            Al registrarlo pasas a armar el lineup. El marcador y las estadísticas se llenan desde el scorecard.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="opponent">Oponente</Label>
            <Input
              id="opponent"
              value={formData.opponent}
              onChange={(e) => setFormData({ ...formData, opponent: e.target.value })}
              placeholder="Toros"
              required
            />
          </div>

          <div>
            <Label htmlFor="location">Ubicación</Label>
            <Select
              value={formData.location}
              onValueChange={(value: 'home' | 'away') => setFormData({ ...formData, location: value })}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona ubicación" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="home">🏠 Local</SelectItem>
                <SelectItem value="away">✈️ Visitante</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Guardando...' : 'Registrar y armar lineup'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}