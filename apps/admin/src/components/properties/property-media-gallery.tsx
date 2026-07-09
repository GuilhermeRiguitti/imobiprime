'use client';

import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ACCEPTED_IMAGE_TYPES, mediaApi, uploadPropertyImage } from '@/lib/api/media';
import { ApiError } from '@/lib/api-client';
import type { PropertyMedia } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export function PropertyMediaGallery({
  propertyId,
  media,
  disabled = false,
}: {
  propertyId: string;
  media: PropertyMedia[];
  disabled?: boolean;
}) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<string | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['properties', propertyId] });
  const isMock = media.some((m) => m.url.includes('picsum.photos'));

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
          throw new Error(`Formato não suportado: ${file.name} (use JPG, PNG, WebP, AVIF ou GIF).`);
        }
        await uploadPropertyImage(propertyId, file);
      }
    },
    onSuccess: invalidate,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => mediaApi.reorder(propertyId, ids),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (mediaId: string) => mediaApi.remove(propertyId, mediaId),
    onSuccess: async () => {
      setToRemove(null);
      await invalidate();
    },
  });

  const busy = upload.isPending || reorder.isPending || remove.isPending;

  function onFilesPicked(fileList: FileList | null) {
    setLocalError(null);
    if (!fileList || fileList.length === 0) return;
    upload.mutate(Array.from(fileList), {
      onError: (e) => setLocalError(e instanceof Error ? e.message : 'Falha no upload'),
    });
    if (inputRef.current) inputRef.current.value = '';
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= media.length) return;
    const ids = media.map((m) => m.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate(ids);
  }

  const mutationError = [upload.error, reorder.error, remove.error].find(Boolean);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <CardTitle className="text-base">Fotos ({media.length})</CardTitle>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            multiple
            hidden
            onChange={(e) => onFilesPicked(e.target.files)}
          />
          <Button
            type="button"
            size="sm"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
          >
            {upload.isPending ? 'Enviando…' : 'Adicionar fotos'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isMock && (
          <Alert>
            <AlertTitle>Modo demonstração (R2 não configurado)</AlertTitle>
            <AlertDescription>
              As imagens enviadas viram placeholders até as credenciais do Cloudflare R2 serem
              configuradas no ambiente.
            </AlertDescription>
          </Alert>
        )}

        {localError && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível enviar</AlertTitle>
            <AlertDescription>{localError}</AlertDescription>
          </Alert>
        )}

        {mutationError instanceof ApiError && (
          <Alert variant="destructive">
            <AlertTitle>Erro</AlertTitle>
            <AlertDescription>{mutationError.message}</AlertDescription>
          </Alert>
        )}

        {media.length === 0 ? (
          <p className="rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">
            Nenhuma foto ainda. Clique em “Adicionar fotos” para enviar.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {media.map((m, index) => (
              <div key={m.id} className="group relative overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.url}
                  alt={m.alt ?? ''}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
                {index === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
                    Capa
                  </span>
                )}
                {!disabled && (
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/55 p-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex gap-1">
                      <IconButton
                        label="Mover para a esquerda"
                        disabled={index === 0 || busy}
                        onClick={() => move(index, -1)}
                      >
                        ←
                      </IconButton>
                      <IconButton
                        label="Mover para a direita"
                        disabled={index === media.length - 1 || busy}
                        onClick={() => move(index, 1)}
                      >
                        →
                      </IconButton>
                    </div>
                    <IconButton
                      label="Remover foto"
                      disabled={busy}
                      onClick={() => setToRemove(m.id)}
                    >
                      ✕
                    </IconButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={!!toRemove}
          title="Remover foto?"
          description="A imagem será removida do imóvel e do armazenamento."
          confirmLabel="Remover"
          destructive
          pending={remove.isPending}
          onConfirm={() => toRemove && remove.mutate(toRemove)}
          onCancel={() => setToRemove(null)}
        />
      </CardContent>
    </Card>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded bg-white/90 text-xs text-slate-900 hover:bg-white disabled:opacity-40"
    >
      {children}
    </button>
  );
}
