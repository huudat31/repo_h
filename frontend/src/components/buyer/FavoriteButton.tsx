'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';
import { ApiError } from '@/lib/api';
import { getFavorites, setFavorite, subscribeToFavorites } from '@/lib/favorites';
import { clearSession, getToken, SESSION_EVENT } from '@/lib/session';

export default function FavoriteButton({ productId }: { productId: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState(false);
  const [saving, setSaving] = useState(false);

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
    try {
      const next = !selected;
      await setFavorite(productId, next);
      setSelected(next);
      showToast(next ? 'Đã lưu vào sản phẩm yêu thích.' : 'Đã bỏ khỏi sản phẩm yêu thích.', 'info');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        signIn();
      } else {
        showToast('Chưa thể cập nhật danh sách yêu thích.', 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  const label = selected ? 'Bỏ yêu thích' : 'Lưu yêu thích';
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={selected}
      onClick={toggle}
      disabled={saving}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border transition-colors duration-150 disabled:opacity-60 ${
        selected
          ? 'border-red-200 bg-red-50 text-store-error hover:bg-red-100'
          : 'border-store-border bg-white text-store-muted hover:border-red-200 hover:bg-red-50/50 hover:text-store-error'
      }`}
    >
      <Heart className={`h-4 w-4 ${selected ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );
}
