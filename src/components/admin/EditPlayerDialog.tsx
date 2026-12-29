// src/components/admin/EditPlayerDialog.tsx
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PositionPicker } from '@/components/admin/PositionPicker';
import { secondaryPositions } from '@/lib/positions';
import { updatePlayer } from '@/lib/supabase-queries';
import { useRouter } from 'next/navigation';
import { Edit } from 'lucide-react';
import { PlayerDB } from '@/types';

export function EditPlayerDialog({ player }: { player: PlayerDB }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: player.name,
    number: player.number.toString(),
    position: player.position,
    secondary_positions: secondaryPositions(player),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await updatePlayer(player.id, {
        name: formData.name,
        number: parseInt(formData.number),
        position: formData.position,
        secondary_positions: formData.secondary_positions.filter((p) => p !== formData.position),
      });

      setOpen(false);
      router.refresh();
    } catch (error) {
      console.error('Error actualizando jugador:', error);
      alert('Error al actualizar jugador');
    } finally {
      setLoading(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Edit className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Jugador</DialogTitle>
          <DialogDescription>
            Modifica la información del jugador
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="edit-name">Nombre Completo</Label>
            <Input
              id="edit-name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="edit-number">Número de Jersey</Label>
            <Input
              id="edit-number"
              type="number"
              value={formData.number}
              onChange={(e) => setFormData({ ...formData, number: e.target.value })}
              required
              min="0"
              max="99"
            />
          </div>

          <PositionPicker
            idPrefix={`edit-${player.id}`}
            position={formData.position}
            secondary={formData.secondary_positions}
            onChange={(value) => setFormData({ ...formData, ...value })}
          />

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}