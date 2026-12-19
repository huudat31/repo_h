'use client';

import { useState, type FormEvent } from 'react';
import { Boxes, Edit3, Image as ImageIcon, Layers, Plus, Trash2 } from 'lucide-react';
import { formatPrice } from '@/lib/formatters';
import {
  badgeKindFor,
  fieldValue,
  formValues,
  localTime,
  statusLabel,
  useResource,
  type Action,
  type Paged,
  type Product,
  type StockMovement,
} from '../types';
import { DotBadge, EmptyState, Field, ImageUploadButton, PaginationBar, Result, SearchInput, SlideDrawer } from '../components/Primitives';
import styles from '../portal.module.css';

type DrawerTab = 'info' | 'variants' | 'stock';

export default function ProductsView({
  revision,
  save,
  isAdmin,
}: {
  revision: number;
  save: Action;
  isAdmin: boolean;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('info');

  const query = new URLSearchParams({
    page: String(page),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const result = useResource<Paged<Product>>('/operations/inventory?' + query.toString(), revision);
  const categories = useResource<{ id: string; name: string }[]>('/categories', revision);
  const brands = useResource<{ id: string; name: string }[]>('/brands', revision);

  const selectedProduct = result?.data?.items.find((p) => p.id === selectedId) ?? null;
  const categoryNameById = new Map((categories?.data ?? []).map((c) => [c.id, c.name]));
  const brandNameById = new Map((brands?.data ?? []).map((b) => [b.id, b.name]));

  const closeDrawer = () => {
    setDrawerMode('closed');
    setSelectedId(null);
    setDrawerTab('info');
  };

  return (
    <>
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarGroup}>
            <SearchInput
              value={search}
              placeholder="Tìm tên sản phẩm hoặc mã SKU..."
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
            />
          </div>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => {
              setSelectedId(null);
              setDrawerMode('create');
            }}
          >
            <Plus size={15} aria-hidden />
            Thêm sản phẩm
          </button>
        </div>

        <Result result={result}>
          {({ items, total, limit }) =>
            items.length ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sản phẩm</th>
                        <th>Danh mục / Hãng</th>
                        <th className={styles.colNum}>Giá bán</th>
                        <th className={styles.colNum}>Tồn kho</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((product) => {
                        const totalStock = product.variants.length
                          ? product.variants.reduce((sum, v) => sum + v.stock, 0)
                          : product.stock;
                        const lowStock = totalStock <= product.lowStockThreshold;
                        const thumb = product.images[0];
                        return (
                          <tr key={product.id}>
                            <td>
                              <div className={styles.cellPrimary}>
                                {thumb ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={thumb} alt="" className={styles.thumb} />
                                ) : (
                                  <span className={styles.thumbPlaceholder}>
                                    <ImageIcon size={16} aria-hidden />
                                  </span>
                                )}
                                <div className={styles.cellStack}>
                                  <span className={styles.cellTitle}>{product.name}</span>
                                  <span className={styles.cellSub}>
                                    <span className={styles.mono}>{product.sku}</span>
                                    {product.variants.length > 0 && ` · ${product.variants.length} biến thể`}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className={styles.cellStack}>
                                <span style={{ fontSize: 13 }}>{categoryNameById.get(product.categoryId) ?? '—'}</span>
                                <span className={styles.cellSub}>
                                  {product.brandId ? brandNameById.get(product.brandId) ?? '—' : 'Chưa gán hãng'}
                                </span>
                              </div>
                            </td>
                            <td className={styles.colNum}>
                              <span className={styles.priceMain}>{formatPrice(product.price)}</span>
                              {product.originalPrice && product.originalPrice > product.price && (
                                <span className={styles.priceStrike}>{formatPrice(product.originalPrice)}</span>
                              )}
                            </td>
                            <td className={styles.colNum}>
                              <DotBadge kind={totalStock === 0 ? 'danger' : lowStock ? 'warning' : 'success'}>
                                {totalStock}
                              </DotBadge>
                            </td>
                            <td>
                              <DotBadge kind={product.isPublished ? 'success' : 'neutral'}>
                                {product.isPublished ? 'Đang bán' : 'Đã ẩn'}
                              </DotBadge>
                            </td>
                            <td className={styles.colActions}>
                              <div className={styles.rowActions}>
                                <button
                                  type="button"
                                  className={`${styles.btnSecondary} ${styles.btnSm}`}
                                  onClick={() => {
                                    setSelectedId(product.id);
                                    setDrawerTab('info');
                                    setDrawerMode('edit');
                                  }}
                                >
                                  <Edit3 size={13} aria-hidden />
                                  Sửa
                                </button>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                    aria-label={`Xóa ${product.name}`}
                                    title="Xóa sản phẩm"
                                    onClick={() =>
                                      save(
                                        '/operations/products/' + product.id,
                                        'DELETE',
                                        undefined,
                                        `Xóa vĩnh viễn sản phẩm "${product.name}" (${product.sku})? Hệ thống sẽ chặn nếu sản phẩm đã phát sinh đơn hàng hoặc bảo hành.`,
                                      )
                                    }
                                  >
                                    <Trash2 size={13} aria-hidden />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar page={page} total={total} limit={limit} onChange={setPage} />
              </>
            ) : (
              <EmptyState
                title="Chưa có sản phẩm phù hợp"
                description="Tạo sản phẩm mới hoặc xóa từ khóa tìm kiếm để xem toàn bộ danh mục."
              />
            )
          }
        </Result>
      </div>

      {/* Create Product Drawer */}
      <SlideDrawer
        open={drawerMode === 'create'}
        title="Thêm sản phẩm mới"
        subtitle="Nhập thông tin hiển thị, giá bán và cấu hình biến thể SKU."
        onClose={closeDrawer}
      >
        <CreateProductForm
          categories={categories?.data ?? []}
          brands={brands?.data ?? []}
          save={save}
          onSuccess={closeDrawer}
        />
      </SlideDrawer>

      {/* Edit Product Drawer with Sub-tabs */}
      <SlideDrawer
        open={drawerMode === 'edit' && Boolean(selectedProduct)}
        title={selectedProduct?.name ?? ''}
        subtitle={selectedProduct ? `SKU: ${selectedProduct.sku} · /products/${selectedProduct.slug}` : undefined}
        onClose={closeDrawer}
        tabs={
          <>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={drawerTab === 'info'}
              onClick={() => setDrawerTab('info')}
            >
              Thông tin chung
            </button>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={drawerTab === 'variants'}
              onClick={() => setDrawerTab('variants')}
            >
              <Layers size={13} aria-hidden />
              Biến thể SKU
              <span className={styles.subTabCount}>{selectedProduct?.variants.length ?? 0}</span>
            </button>
            <button
              type="button"
              role="tab"
              className={styles.subTabBtn}
              aria-selected={drawerTab === 'stock'}
              onClick={() => setDrawerTab('stock')}
            >
              <Boxes size={13} aria-hidden />
              Tồn kho & Sổ kho
            </button>
          </>
        }
      >
        {selectedProduct && drawerTab === 'info' && (
          <EditProductInfoForm
            product={selectedProduct}
            categories={categories?.data ?? []}
            brands={brands?.data ?? []}
            revision={revision}
            isAdmin={isAdmin}
            save={save}
            onDeleted={closeDrawer}
          />
        )}
        {selectedProduct && drawerTab === 'variants' && (
          <ProductVariantsTab product={selectedProduct} revision={revision} isAdmin={isAdmin} save={save} />
        )}
        {selectedProduct && drawerTab === 'stock' && (
          <ProductStockTab product={selectedProduct} revision={revision} save={save} />
        )}
      </SlideDrawer>
    </>
  );
}

function CreateProductForm({
  categories,
  brands,
  save,
  onSuccess,
}: {
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  save: Action;
  onSuccess: () => void;
}) {
  const [variantKeys, setVariantKeys] = useState<number[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [imagesText, setImagesText] = useState('');
  const [validation, setValidation] = useState('');

  const previewImages = imagesText.split('\n').map((s) => s.trim()).filter(Boolean);

  function submit(event: FormEvent<HTMLFormElement>) {
    const data = formValues(event);
    const images = fieldValue(data, 'images').split('\n').map((s) => s.trim()).filter(Boolean);
    if (images.length > 12) {
      setValidation('Tối đa 12 link ảnh cho mỗi sản phẩm.');
      return;
    }
    const sku = fieldValue(data, 'sku');
    const variants = variantKeys.map((k) => ({
      name: fieldValue(data, 'vName' + k),
      sku: fieldValue(data, 'vSku' + k),
      price: Number(data.get('vPrice' + k)),
      stock: Number(data.get('vStock' + k) || 0),
    }));
    const skus = [sku, ...variants.map((v) => v.sku)].map((s) => s.toUpperCase());
    if (new Set(skus).size !== skus.length) {
      setValidation('SKU sản phẩm và từng biến thể phải khác nhau.');
      return;
    }
    setValidation('');
    save(
      '/operations/products',
      'POST',
      {
        name: fieldValue(data, 'name'),
        slug: fieldValue(data, 'slug'),
        sku,
        categoryId: fieldValue(data, 'categoryId'),
        brandId: fieldValue(data, 'brandId') || undefined,
        price: Number(data.get('price')),
        originalPrice: fieldValue(data, 'originalPrice') ? Number(data.get('originalPrice')) : undefined,
        stock: variants.length ? 0 : Number(data.get('stock') || 0),
        warrantyMonths: fieldValue(data, 'warrantyMonths') ? Number(data.get('warrantyMonths')) : undefined,
        powerWatts: fieldValue(data, 'powerWatts') ? Number(data.get('powerWatts')) : undefined,
        shortDescription: fieldValue(data, 'shortDescription') || undefined,
        description: fieldValue(data, 'description'),
        model3dUrl: fieldValue(data, 'model3dUrl') || undefined,
        isPublished: data.has('isPublished'),
        images,
        ...(variants.length ? { variants } : {}),
      },
      undefined,
      onSuccess,
    );
  }

  return (
    <form className={styles.formGrid} onSubmit={submit}>
      <Field label="Tên sản phẩm" span2>
        <input name="name" required maxLength={180} placeholder="VD: Nồi chiên không dầu Philips 6.2L" />
      </Field>
      <Field label="Đường dẫn (slug)">
        <input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} placeholder="noi-chien-philips-6-2l" required />
      </Field>
      <Field label="Mã SKU">
        <input name="sku" pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" maxLength={64} placeholder="PH-AIRFRY-62" required />
      </Field>
      <Field label="Danh mục">
        <select name="categoryId" required>
          <option value="">Chọn danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Thương hiệu">
        <select name="brandId">
          <option value="">Chưa chọn</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Giá bán (₫)">
        <input name="price" type="number" min={1} max={10000000000} required />
      </Field>
      <Field label="Giá niêm yết gốc (₫)">
        <input name="originalPrice" type="number" min={1} max={10000000000} />
      </Field>
      {!variantKeys.length && (
        <Field label="Tồn kho ban đầu">
          <input name="stock" type="number" min={0} max={1000000} defaultValue={10} />
        </Field>
      )}
      <Field label="Bảo hành (tháng)">
        <input name="warrantyMonths" type="number" min={0} max={120} defaultValue={12} />
      </Field>
      <Field label="Công suất (W)">
        <input name="powerWatts" type="number" min={1} max={100000} />
      </Field>
      <Field label="Mô tả ngắn" span2>
        <input name="shortDescription" maxLength={500} />
      </Field>
      <Field label="Mô tả chi tiết" span2>
        <textarea name="description" maxLength={5000} />
      </Field>
      <Field label="Link ảnh (mỗi dòng 1 đường dẫn)" span2>
        <textarea
          name="images"
          value={imagesText}
          onChange={(e) => setImagesText(e.target.value)}
          placeholder="/images/products/noi-chien-philips-xxl.jpg"
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
          <span className={styles.fieldHint}>Tải trực tiếp JPEG/PNG/WebP/GIF (tối đa 5MB) hoặc dán URL.</span>
          <ImageUploadButton
            onUploaded={(url) => setImagesText((prev) => (prev.trim() ? `${prev.trim()}\n${url}` : url))}
          />
        </div>
      </Field>
      {previewImages.length > 0 && (
        <div className={`${styles.previewStrip} ${styles.formSpan2}`}>
          {previewImages.slice(0, 6).map((src, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src + idx} src={src} alt="" className={styles.previewThumb} />
          ))}
        </div>
      )}
      <Field label="Link mô hình 3D (.glb / .gltf)" span2>
        <input name="model3dUrl" maxLength={2048} />
      </Field>

      <div className={`${styles.sectionBox} ${styles.formSpan2}`}>
        <div className={styles.sectionBoxTitle}>
          <span>Biến thể SKU ({variantKeys.length})</span>
          <button
            type="button"
            className={`${styles.btnSecondary} ${styles.btnSm}`}
            disabled={variantKeys.length >= 40}
            onClick={() => {
              setVariantKeys([...variantKeys, nextKey]);
              setNextKey(nextKey + 1);
            }}
          >
            <Plus size={13} aria-hidden />
            Thêm biến thể
          </button>
        </div>
        {variantKeys.map((k) => (
          <div key={k} className={styles.formGrid} style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <Field label="Tên biến thể"><input name={`vName${k}`} required maxLength={120} /></Field>
            <Field label="SKU biến thể"><input name={`vSku${k}`} required maxLength={64} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" /></Field>
            <Field label="Giá bán (₫)"><input name={`vPrice${k}`} type="number" min={1} max={10000000000} required /></Field>
            <Field label="Tồn kho"><input name={`vStock${k}`} type="number" min={0} max={1000000} defaultValue={0} /></Field>
            <div className={styles.formSpan2}>
              <button
                type="button"
                className={`${styles.btnDanger} ${styles.btnSm}`}
                onClick={() => setVariantKeys(variantKeys.filter((item) => item !== k))}
              >
                Bỏ biến thể này
              </button>
            </div>
          </div>
        ))}
      </div>

      <label className={`${styles.checkRow} ${styles.formSpan2}`}>
        <input name="isPublished" type="checkbox" defaultChecked />
        Hiển thị ngay trên cửa hàng
      </label>

      {validation && (
        <div className={`${styles.bannerError} ${styles.formSpan2}`} role="alert">
          {validation}
        </div>
      )}

      <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className={styles.btnSecondary} onClick={onSuccess}>Hủy</button>
        <button className={styles.btnPrimary} disabled={!categories.length}>Tạo sản phẩm</button>
      </div>
    </form>
  );
}

function EditProductInfoForm({
  product,
  categories,
  brands,
  revision,
  isAdmin,
  save,
  onDeleted,
}: {
  product: Product;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  revision: number;
  isAdmin: boolean;
  save: Action;
  onDeleted: () => void;
}) {
  const [imagesText, setImagesText] = useState(() => product.images.join('\n'));
  const previewImages = imagesText.split('\n').map((s) => s.trim()).filter(Boolean);

  return (
    <form
      key={product.id + '-' + revision}
      className={styles.formGrid}
      onSubmit={(event) => {
        const data = formValues(event);
        save('/operations/products/' + product.id, 'PATCH', {
          name: fieldValue(data, 'name'),
          slug: fieldValue(data, 'slug'),
          sku: fieldValue(data, 'sku'),
          categoryId: fieldValue(data, 'categoryId') || undefined,
          brandId: fieldValue(data, 'brandId') || null,
          shortDescription: fieldValue(data, 'shortDescription') || null,
          description: fieldValue(data, 'description'),
          price: Number(data.get('price')),
          originalPrice: fieldValue(data, 'originalPrice') ? Number(data.get('originalPrice')) : null,
          warrantyMonths: Number(data.get('warrantyMonths')),
          lowStockThreshold: Number(data.get('threshold')),
          powerWatts: fieldValue(data, 'powerWatts') ? Number(data.get('powerWatts')) : null,
          images: previewImages,
          isPublished: data.has('isPublished'),
          model3dUrl: fieldValue(data, 'model3dUrl') || null,
        });
      }}
    >
      {previewImages.length > 0 && (
        <div className={`${styles.previewStrip} ${styles.formSpan2}`}>
          {previewImages.slice(0, 6).map((src, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src + idx} src={src} alt="" className={styles.previewThumb} />
          ))}
        </div>
      )}

      <Field label="Tên sản phẩm" span2>
        <input name="name" defaultValue={product.name} maxLength={180} required />
      </Field>
      <Field label="Đường dẫn (slug)">
        <input name="slug" defaultValue={product.slug} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} required />
      </Field>
      <Field label="Mã SKU">
        <input name="sku" defaultValue={product.sku} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" maxLength={64} required />
      </Field>
      <Field label="Danh mục">
        <select name="categoryId" defaultValue={product.categoryId} required>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Thương hiệu">
        <select name="brandId" defaultValue={product.brandId ?? ''}>
          <option value="">Chưa chọn</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Giá bán (₫)">
        <input name="price" type="number" min={1} step={1} defaultValue={product.price} required />
      </Field>
      <Field label="Giá niêm yết gốc (₫)">
        <input name="originalPrice" type="number" min={1} step={1} defaultValue={product.originalPrice ?? undefined} />
      </Field>
      <Field label="Bảo hành (tháng)">
        <input name="warrantyMonths" type="number" min={0} max={120} step={1} defaultValue={product.warrantyMonths} required />
      </Field>
      <Field label="Ngưỡng cảnh báo tồn">
        <input name="threshold" type="number" min={0} step={1} defaultValue={product.lowStockThreshold} required />
      </Field>
      <Field label="Công suất (W)">
        <input name="powerWatts" type="number" min={1} max={100000} step={1} defaultValue={product.powerWatts ?? undefined} />
      </Field>
      <Field label="Mô tả ngắn" span2>
        <input name="shortDescription" maxLength={500} defaultValue={product.shortDescription ?? ''} />
      </Field>
      <Field label="Mô tả chi tiết" span2>
        <textarea name="description" maxLength={5000} defaultValue={product.description ?? ''} />
      </Field>
      <Field label="Link ảnh (mỗi dòng 1 ảnh)" span2>
        <textarea name="images" value={imagesText} onChange={(e) => setImagesText(e.target.value)} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
          <span className={styles.fieldHint}>Tải thêm ảnh từ máy hoặc chỉnh sửa danh sách URL.</span>
          <ImageUploadButton
            onUploaded={(url) => setImagesText((prev) => (prev.trim() ? `${prev.trim()}\n${url}` : url))}
          />
        </div>
      </Field>
      <Field label="Link mô hình 3D (.glb / .gltf)" span2>
        <input name="model3dUrl" defaultValue={product.model3dUrl ?? ''} maxLength={2048} />
      </Field>
      <label className={`${styles.checkRow} ${styles.formSpan2}`}>
        <input name="isPublished" type="checkbox" defaultChecked={product.isPublished} />
        Hiển thị trên cửa hàng
      </label>

      <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6 }}>
        {isAdmin ? (
          <button
            type="button"
            className={styles.btnDanger}
            onClick={() =>
              save(
                '/operations/products/' + product.id,
                'DELETE',
                undefined,
                `Xóa vĩnh viễn sản phẩm "${product.name}" (${product.sku})? Hệ thống sẽ chặn nếu sản phẩm đã phát sinh đơn hàng hoặc bảo hành.`,
                onDeleted,
              )
            }
          >
            <Trash2 size={14} aria-hidden />
            Xóa sản phẩm
          </button>
        ) : (
          <span />
        )}
        <button className={styles.btnPrimary}>Lưu thay đổi</button>
      </div>
    </form>
  );
}

function ProductVariantsTab({
  product,
  revision,
  isAdmin,
  save,
}: {
  product: Product;
  revision: number;
  isAdmin: boolean;
  save: Action;
}) {
  return (
    <>
      <section className={styles.sectionBox}>
        <div className={styles.sectionBoxTitle}>Thêm phiên bản SKU mới</div>
        <form
          key={'add-v-' + product.id + '-' + revision}
          className={styles.formGrid}
          onSubmit={(event) => {
            const data = formValues(event);
            save(`/operations/products/${product.id}/variants`, 'POST', {
              name: fieldValue(data, 'name'),
              sku: fieldValue(data, 'sku'),
              price: Number(data.get('price')),
              stock: Number(data.get('stock') || 0),
            });
          }}
        >
          <Field label="Tên phiên bản"><input name="name" placeholder="VD: Màu Đen 6L" maxLength={120} required /></Field>
          <Field label="SKU mới"><input name="sku" pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" maxLength={64} required /></Field>
          <Field label="Giá bán (₫)"><input name="price" type="number" min={1} step={1} defaultValue={product.price} required /></Field>
          <Field label="Tồn ban đầu"><input name="stock" type="number" min={0} step={1} defaultValue={0} /></Field>
          <div className={styles.formSpan2}>
            <button className={styles.btnPrimary}>
              <Plus size={14} aria-hidden />
              Thêm biến thể
            </button>
          </div>
        </form>
      </section>

      {product.variants.length ? (
        product.variants.map((variant) => (
          <section key={variant.id + '-' + revision} className={styles.sectionBox}>
            <div className={styles.sectionBoxTitle}>
              <span className={styles.mono}>{variant.sku}</span>
              <DotBadge kind={variant.stock === 0 ? 'danger' : variant.stock <= product.lowStockThreshold ? 'warning' : 'success'}>
                Tồn: {variant.stock}
              </DotBadge>
            </div>
            <form
              className={styles.formGrid}
              onSubmit={(event) => {
                const data = formValues(event);
                save(`/operations/products/${product.id}/variants/${variant.id}`, 'PATCH', {
                  name: fieldValue(data, 'name'),
                  sku: fieldValue(data, 'sku'),
                  price: Number(data.get('price')),
                });
              }}
            >
              <Field label="Tên phiên bản" span2><input name="name" defaultValue={variant.name} maxLength={120} required /></Field>
              <Field label="Mã SKU"><input name="sku" defaultValue={variant.sku} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,63}" maxLength={64} required /></Field>
              <Field label="Giá bán (₫)"><input name="price" type="number" min={1} step={1} defaultValue={variant.price} required /></Field>
              <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                {isAdmin ? (
                  <button
                    type="button"
                    className={`${styles.btnDanger} ${styles.btnSm}`}
                    onClick={() =>
                      save(
                        `/operations/products/${product.id}/variants/${variant.id}`,
                        'DELETE',
                        undefined,
                        `Xóa biến thể "${variant.name}" (${variant.sku})? Hệ thống sẽ chặn nếu biến thể đã phát sinh đơn hàng.`,
                      )
                    }
                  >
                    <Trash2 size={13} aria-hidden />
                    Xóa biến thể
                  </button>
                ) : (
                  <span />
                )}
                <button className={`${styles.btnSecondary} ${styles.btnSm}`}>Lưu biến thể</button>
              </div>
            </form>
          </section>
        ))
      ) : (
        <EmptyState title="Chưa có biến thể riêng" description="Sản phẩm đang dùng tồn kho và giá mặc định theo SKU gốc." />
      )}
    </>
  );
}

function ProductStockTab({ product, revision, save }: { product: Product; revision: number; save: Action }) {
  const history = useResource<StockMovement[]>(`/operations/products/${product.id}/stock-history`, revision);

  return (
    <>
      <section className={styles.sectionBox}>
        <div className={styles.sectionBoxTitle}>Ghi sổ nhập kho / kiểm kê</div>
        <form
          key={'stock-' + product.id + '-' + revision}
          className={styles.formGrid}
          onSubmit={(event) => {
            const data = formValues(event);
            save('/operations/inventory/adjust', 'POST', {
              productId: product.id,
              variantId: fieldValue(data, 'variantId') || undefined,
              kind: fieldValue(data, 'kind'),
              quantity: Number(data.get('quantity')),
              reason: fieldValue(data, 'reason'),
            });
          }}
        >
          <Field label="SKU áp dụng" span2>
            <select name="variantId">
              {!product.variants.length && <option value="">{product.sku} · tồn {product.stock}</option>}
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>{v.sku} · {v.name} · tồn {v.stock}</option>
              ))}
            </select>
          </Field>
          <Field label="Nghiệp vụ">
            <select name="kind">
              <option value="RECEIPT">Nhập hàng (+)</option>
              <option value="COUNT">Kiểm kê (= thực tế)</option>
            </select>
          </Field>
          <Field label="Số lượng">
            <input name="quantity" type="number" min={0} step={1} required />
          </Field>
          <Field label="Lý do / mã chứng từ" span2>
            <input name="reason" required maxLength={300} placeholder="VD: Nhập lô hàng tháng 12" />
          </Field>
          <div className={styles.formSpan2}>
            <button className={styles.btnPrimary}>Ghi sổ kho</button>
          </div>
        </form>
      </section>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2>Lịch sử biến động kho</h2>
        </div>
        <Result result={history}>
          {(rows) =>
            rows.length ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Thời điểm</th>
                      <th>SKU</th>
                      <th>Nghiệp vụ</th>
                      <th className={styles.colNum}>SL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td style={{ fontSize: 12 }}>
                          <div>{localTime(row.createdAt)}</div>
                          {row.reason && <div className={styles.cellSub}>{row.reason}</div>}
                        </td>
                        <td className={styles.mono}>
                          {product.variants.find((v) => v.id === row.variantId)?.sku ?? product.sku}
                        </td>
                        <td>
                          <DotBadge kind={badgeKindFor(row.kind)}>{statusLabel(row.kind)}</DotBadge>
                        </td>
                        <td className={styles.colNum} style={{ fontWeight: 600 }}>
                          {row.quantity > 0 ? `+${row.quantity}` : row.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="Chưa có lịch sử kho" />
            )
          }
        </Result>
      </div>
    </>
  );
}
