'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="vi">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', background: '#f7f8f6', color: '#182520' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div style={{ maxWidth: 440, width: '100%', background: '#ffffff', border: '1px solid #e2e6e1', borderRadius: 16, padding: 28 }}>
            <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#1b4d3e' }}>
              TechStore
            </p>
            <h1 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 700 }}>Hệ thống đang gặp gián đoạn</h1>
            <p style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.6, color: '#5b6861' }}>
              Vui lòng tải lại trang để tiếp tục mua sắm hoặc quay lại trang chủ.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  height: 40,
                  padding: '0 18px',
                  borderRadius: 10,
                  border: 0,
                  background: '#1b4d3e',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Tải lại trang
              </button>
              <a
                href="/"
                style={{
                  height: 40,
                  padding: '0 18px',
                  borderRadius: 10,
                  border: '1px solid #cfd6d1',
                  background: '#ffffff',
                  color: '#182520',
                  fontSize: 14,
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                Về trang chủ
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
