'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({ title, description, onCancel, onConfirm, danger = false }: {
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
  danger?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
      onCancel={onCancel}
      className="store-panel m-auto w-[calc(100%-2rem)] max-w-md p-6 shadow-xl backdrop:bg-[#182520]/50"
    >
      <div className="flex items-start gap-3">
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${danger ? 'bg-red-50 text-store-error' : 'bg-amber-50 text-store-warning'}`}>
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id="confirm-title" className="text-base font-semibold text-store-ink">{title}</h2>
          <p id="confirm-description" className="mt-1.5 text-sm leading-relaxed text-store-muted">{description}</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" autoFocus className="store-button-secondary" onClick={onCancel}>Quay lại</button>
        <button type="button" className={danger ? 'store-button-danger' : 'store-button-primary'} onClick={onConfirm}>Xác nhận</button>
      </div>
    </dialog>
  );
}
