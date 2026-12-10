'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { getFavorites, setFavorite, subscribeToFavorites } from '@/lib/favorites';
import { clearSession, getToken, SESSION_EVENT } from '@/lib/session';

export default function FavoriteButton({ productId }: { productId: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let request = 0;
    function update() {
      const current = ++request;
      getFavorites()
        .then((products) => { if (current === request) setSelected(products.some((item) => item.id === productId)); })
        .catch(() => { if (current === request) setSelected(false); });
    }
    update();
    const unsubscribe = subscribeToFavorites(update);
    window.addEventListener(SESSION_EVENT, update);
    return () => {
      ++request;
      unsubscribe();
      window.removeEventListener(SESSION_EVENT, update);
    };
  }, [productId]);

  async function toggle() {
    function signIn() {
      router.push(`/tai-khoan?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }

    if (!getToken()) {
      signIn();
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      await setFavorite(productId, !selected);
      setSelected(!selected);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        signIn();
      } else {
        setMessage('Chưa thể cập nhật yêu thích.');
      }
    } finally {
      setSaving(false);
    }
  }

  const label = selected ? 'Bỏ yêu thích' : 'Lưu yêu thích';
  return (
    <div className="relative">
      <button type="button" title={label} aria-label={label} aria-pressed={selected} onClick={toggle} disabled={saving} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-700 disabled:opacity-60">
        <Heart className={`h-4 w-4 ${selected ? 'fill-rose-600 text-rose-600' : ''}`} aria-hidden="true" />
      </button>
      {message && <p role="alert" className="absolute right-0 z-10 mt-1 w-40 rounded-lg border border-red-100 bg-white p-2 text-xs text-red-700 shadow">{message}</p>}
    </div>
  );
}
