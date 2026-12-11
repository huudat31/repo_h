'use client';

import { useEffect, useRef } from 'react';

export default function ConfirmDialog({ title, description, onCancel, onConfirm }: {
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-description" onCancel={onCancel} className="store-panel m-auto w-[calc(100%-2rem)] max-w-md px-5 py-6 backdrop:bg-slate-950/50">
      <h2 id="confirm-title" className="text-lg font-semibold">{title}</h2>
      <p id="confirm-description" className="mt-2 text-sm text-store-muted">{description}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" autoFocus className="store-button-secondary" onClick={onCancel}>Quay lại</button>
        <button type="button" className="store-button-primary" onClick={onConfirm}>Xác nhận</button>
      </div>
    </dialog>
  );
}
