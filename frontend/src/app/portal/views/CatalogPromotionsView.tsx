'use client';

import { useState } from 'react';
import { Award, Edit3, FolderTree, Plus, Ticket, Trash2, Wrench, Zap } from 'lucide-react';
import { formatPrice } from '@/lib/formatters';
import {
  fieldValue,
  formValues,
  localTime,
  timeInput,
  toTimeInput,
  useResource,
  type Action,
  type Brand,
  type CatalogOption,
  type Category,
  type Sale,
  type ServiceAddon,
  type Voucher,
} from '../types';
import { DotBadge, EmptyState, Field, ImageUploadButton, Result, SlideDrawer } from '../components/Primitives';
import styles from '../portal.module.css';

type SubTab = 'categories' | 'brands' | 'vouchers' | 'flash-sales' | 'addons';

export default function CatalogPromotionsView({ revision, save }: { revision: number; save: Action }) {
  const [subTab, setSubTab] = useState<SubTab>('categories');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [editCategory, setEditCategory] = useState<Category | null>(null);
  const [editBrand, setEditBrand] = useState<Brand | null>(null);
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [editVoucher, setEditVoucher] = useState<Voucher | null>(null);
  const [editSale, setEditSale] = useState<Sale | null>(null);
  const [saleProductId, setSaleProductId] = useState('');
  const [saleProductFilter, setSaleProductFilter] = useState('');
  const [editAddon, setEditAddon] = useState<ServiceAddon | null>(null);

  const categories = useResource<Category[]>('/operations/categories', revision);
  const brands = useResource<Brand[]>('/operations/brands', revision);
  const vouchers = useResource<Voucher[]>('/operations/vouchers', revision);
  const sales = useResource<Sale[]>('/operations/flash-sales', revision);
  const addons = useResource<ServiceAddon[]>('/operations/addons', revision);
  const catalogOptions = useResource<CatalogOption[]>('/operations/catalog-options', revision);

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditCategory(null);
    setEditBrand(null);
    setBrandLogoUrl('');
    setEditVoucher(null);
    setEditSale(null);
    setSaleProductId('');
    setSaleProductFilter('');
    setEditAddon(null);
  };

  const openCreate = () => {
    setEditCategory(null);
    setEditBrand(null);
    setBrandLogoUrl('');
    setEditVoucher(null);
    setEditSale(null);
    setSaleProductId('');
    setSaleProductFilter('');
    setEditAddon(null);
    setDrawerOpen(true);
  };

  const allProducts = catalogOptions?.data ?? [];
  const filteredSaleProducts = saleProductFilter.trim()
    ? allProducts.filter((row) => {
        const q = saleProductFilter.trim().toLowerCase();
        return (
          row.id === saleProductId ||
          row.name.toLowerCase().includes(q) ||
          row.sku.toLowerCase().includes(q)
        );
      })
    : allProducts;
  const selectedSaleProduct = allProducts.find((row) => row.id === (saleProductId || editSale?.productId)) ?? null;

  const tabMeta: { id: SubTab; label: string; icon: typeof FolderTree; count?: number; createLabel: string }[] = [
    { id: 'categories', label: 'Danh mục', icon: FolderTree, count: categories?.data?.length, createLabel: 'Thêm danh mục' },
    { id: 'brands', label: 'Thương hiệu', icon: Award, count: brands?.data?.length, createLabel: 'Thêm thương hiệu' },
    { id: 'vouchers', label: 'Mã giảm giá', icon: Ticket, count: vouchers?.data?.length, createLabel: 'Tạo coupon' },
    { id: 'flash-sales', label: 'Flash sale', icon: Zap, count: sales?.data?.length, createLabel: 'Tạo Flash sale' },
    { id: 'addons', label: 'Dịch vụ đi kèm', icon: Wrench, count: addons?.data?.length, createLabel: 'Thêm dịch vụ' },
  ];

  const activeMeta = tabMeta.find((t) => t.id === subTab)!;

  return (
    <>
      <div className={styles.card}>
        <div style={{ padding: '0 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid var(--border)', background: '#fcfcfd' }}>
          <div className={styles.subTabs} role="tablist" aria-label="Phân mục danh mục và ưu đãi" style={{ borderBottom: 0 }}>
            {tabMeta.map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                type="button"
                role="tab"
                className={styles.subTabBtn}
                aria-selected={subTab === id}
                onClick={() => {
                  setSubTab(id);
                  closeDrawer();
                }}
              >
                <Icon size={14} aria-hidden />
                {label}
                {typeof count === 'number' && <span className={styles.subTabCount}>{count}</span>}
              </button>
            ))}
          </div>
          <div style={{ padding: '6px 0' }}>
            <button type="button" className={`${styles.btnPrimary} ${styles.btnSm}`} onClick={openCreate}>
              <Plus size={14} aria-hidden />
              {activeMeta.createLabel}
            </button>
          </div>
        </div>

        {/* 1. Categories */}
        {subTab === 'categories' && (
          <Result result={categories}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Tên danh mục</th>
                        <th>Đường dẫn</th>
                        <th>Danh mục cha</th>
                        <th className={styles.colNum}>SP / Con</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>{row.name}</span>
                              {row.description && <span className={styles.cellSub}>{row.description}</span>}
                            </div>
                          </td>
                          <td className={styles.mono}>{row.slug}</td>
                          <td>{rows.find((p) => p.id === row.parentId)?.name ?? 'Danh mục gốc'}</td>
                          <td className={styles.colNum}>
                            {row._count ? `${row._count.products} / ${row._count.children}` : '—'}
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditCategory(row);
                                  setDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                aria-label={`Xóa danh mục ${row.name}`}
                                onClick={() =>
                                  save(
                                    '/operations/categories/' + row.id,
                                    'DELETE',
                                    undefined,
                                    `Xóa vĩnh viễn danh mục "${row.name}"? Hệ thống sẽ chặn nếu còn sản phẩm hoặc danh mục con.`,
                                  )
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có danh mục nào" />
              )
            }
          </Result>
        )}

        {/* 2. Brands */}
        {subTab === 'brands' && (
          <Result result={brands}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Thương hiệu</th>
                        <th>Đường dẫn</th>
                        <th>Xuất xứ</th>
                        <th className={styles.colNum}>Sản phẩm</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellPrimary}>
                              {row.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={row.logoUrl} alt="" className={styles.thumb} />
                              ) : (
                                <span className={styles.thumbPlaceholder}>
                                  <Award size={16} aria-hidden />
                                </span>
                              )}
                              <span className={styles.cellTitle}>{row.name}</span>
                            </div>
                          </td>
                          <td className={styles.mono}>{row.slug}</td>
                          <td>{row.origin ?? '—'}</td>
                          <td className={styles.colNum}>{row._count?.products ?? 0}</td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditBrand(row);
                                  setBrandLogoUrl(row.logoUrl ?? '');
                                  setDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                aria-label={`Xóa thương hiệu ${row.name}`}
                                onClick={() =>
                                  save(
                                    '/operations/brands/' + row.id,
                                    'DELETE',
                                    undefined,
                                    `Xóa vĩnh viễn thương hiệu "${row.name}"? Hệ thống sẽ chặn nếu còn sản phẩm gắn thương hiệu này.`,
                                  )
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có thương hiệu nào" />
              )
            }
          </Result>
        )}

        {/* 3. Vouchers */}
        {subTab === 'vouchers' && (
          <Result result={vouchers}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Mã / Chương trình</th>
                        <th className={styles.colNum}>Mức giảm</th>
                        <th className={styles.colNum}>Đã dùng</th>
                        <th>Hạn dùng</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.mono} style={{ fontWeight: 700, color: 'var(--ink)' }}>{row.code}</span>
                              <span className={styles.cellSub}>{row.title}</span>
                            </div>
                          </td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain}>
                              {row.discountType === 'PERCENT' ? `${row.discountValue}%` : formatPrice(row.discountValue)}
                            </span>
                            {row.minOrderValue > 0 && (
                              <span className={styles.cellSub} style={{ display: 'block' }}>
                                Đơn từ {formatPrice(row.minOrderValue)}
                              </span>
                            )}
                          </td>
                          <td className={styles.colNum}>
                            {row.usedCount} / {row.usageLimit}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{localTime(row.validTo)}</td>
                          <td>
                            <DotBadge kind={row.isActive ? 'success' : 'neutral'}>
                              {row.isActive ? 'Đang bật' : 'Đã tắt'}
                            </DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditVoucher(row);
                                  setDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                aria-label={`Xóa mã ${row.code}`}
                                onClick={() =>
                                  save(
                                    '/operations/vouchers/' + row.id,
                                    'DELETE',
                                    undefined,
                                    `Xóa vĩnh viễn mã giảm giá "${row.code}"? Hệ thống sẽ chặn nếu mã đã được sử dụng trong đơn hàng.`,
                                  )
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có mã giảm giá nào" />
              )
            }
          </Result>
        )}

        {/* 4. Flash Sales */}
        {subTab === 'flash-sales' && (
          <Result result={sales}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sản phẩm</th>
                        <th className={styles.colNum}>Giá ưu đãi</th>
                        <th className={styles.colNum}>Đã bán</th>
                        <th>Kết thúc</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>
                                {row.product.name}
                                {row.variant ? ` · ${row.variant.name}` : ''}
                              </span>
                              <span className={styles.mono}>
                                {row.variant ? `${row.variant.sku} (riêng biến thể)` : `${row.product.sku} · toàn sản phẩm`}
                              </span>
                            </div>
                          </td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain}>{formatPrice(row.salePrice)}</span>
                            {(row.variant?.price ?? row.product.price) && (
                              <span className={styles.priceStrike}>{formatPrice((row.variant?.price ?? row.product.price)!)}</span>
                            )}
                          </td>
                          <td className={styles.colNum}>
                            {row.soldCount}
                            {row.quantityLimit ? ` / ${row.quantityLimit}` : ''}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{localTime(row.endsAt)}</td>
                          <td>
                            <DotBadge kind={row.isActive ? 'accent' : 'neutral'}>
                              {row.isActive ? 'Đang bật' : 'Đã tắt'}
                            </DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditSale(row);
                                  setSaleProductId(row.productId);
                                  setSaleProductFilter('');
                                  setDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                aria-label={`Xóa Flash sale ${row.product.name}`}
                                onClick={() =>
                                  save(
                                    '/operations/flash-sales/' + row.id,
                                    'DELETE',
                                    undefined,
                                    `Xóa vĩnh viễn Flash sale cho "${row.product.name}"? Hệ thống sẽ chặn nếu đã phát sinh đơn hàng.`,
                                  )
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có chương trình Flash sale" />
              )
            }
          </Result>
        )}

        {/* 5. Service Addons */}
        {subTab === 'addons' && (
          <Result result={addons}>
            {(rows) =>
              rows.length ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Mã / Dịch vụ</th>
                        <th className={styles.colNum}>Phí dịch vụ</th>
                        <th>Trạng thái</th>
                        <th className={styles.colActions}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className={styles.cellStack}>
                              <span className={styles.cellTitle}>{row.name}</span>
                              <span className={styles.cellSub}>
                                <span className={styles.mono}>{row.code}</span>
                                {row.description ? ` · ${row.description}` : ''}
                              </span>
                            </div>
                          </td>
                          <td className={styles.colNum}>
                            <span className={styles.priceMain}>{formatPrice(row.price)}</span>
                          </td>
                          <td>
                            <DotBadge kind={row.isActive ? 'success' : 'neutral'}>
                              {row.isActive ? 'Đang bật' : 'Đã tắt'}
                            </DotBadge>
                          </td>
                          <td className={styles.colActions}>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                className={`${styles.btnSecondary} ${styles.btnSm}`}
                                onClick={() => {
                                  setEditAddon(row);
                                  setDrawerOpen(true);
                                }}
                              >
                                <Edit3 size={13} aria-hidden />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className={`${styles.btnDanger} ${styles.btnSm} ${styles.btnIconOnly}`}
                                aria-label={`Xóa dịch vụ ${row.name}`}
                                onClick={() =>
                                  save(
                                    '/operations/addons/' + row.id,
                                    'DELETE',
                                    undefined,
                                    `Xóa vĩnh viễn dịch vụ "${row.name}" (${row.code})? Hệ thống sẽ chặn nếu đã có đơn hàng sử dụng.`,
                                  )
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Chưa có dịch vụ đi kèm nào" />
              )
            }
          </Result>
        )}
      </div>

      {/* Contextual Create / Edit Drawer for Active Sub-Tab */}
      <SlideDrawer
        open={drawerOpen}
        title={
          subTab === 'categories'
            ? editCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'
            : subTab === 'brands'
              ? editBrand ? 'Chỉnh sửa thương hiệu' : 'Thêm thương hiệu mới'
              : subTab === 'vouchers'
                ? editVoucher ? `Sửa mã ${editVoucher.code}` : 'Tạo mã giảm giá mới'
                : subTab === 'flash-sales'
                  ? editSale ? 'Chỉnh sửa Flash sale' : 'Tạo chương trình Flash sale'
                  : editAddon ? `Sửa dịch vụ ${editAddon.code}` : 'Thêm dịch vụ đi kèm'
        }
        onClose={closeDrawer}
      >
        {subTab === 'categories' && (
          <form
            key={(editCategory?.id ?? 'new-cat') + revision}
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(
                '/operations/categories' + (editCategory ? '/' + editCategory.id : ''),
                editCategory ? 'PATCH' : 'POST',
                {
                  name: fieldValue(data, 'name'),
                  slug: fieldValue(data, 'slug'),
                  parentId: fieldValue(data, 'parentId') || null,
                  description: fieldValue(data, 'description'),
                },
                undefined,
                closeDrawer,
              );
            }}
          >
            <Field label="Tên danh mục" span2>
              <input name="name" defaultValue={editCategory?.name} maxLength={100} required />
            </Field>
            <Field label="Đường dẫn (slug)" span2>
              <input name="slug" defaultValue={editCategory?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="noi-chien" maxLength={100} required />
            </Field>
            <Field label="Danh mục cha" span2>
              <select name="parentId" defaultValue={editCategory?.parentId ?? ''}>
                <option value="">Danh mục gốc</option>
                {(categories?.data ?? [])
                  .filter((row) => row.id !== editCategory?.id)
                  .map((row) => (
                    <option key={row.id} value={row.id}>{row.name}</option>
                  ))}
              </select>
            </Field>
            <Field label="Mô tả" span2>
              <textarea name="description" defaultValue={editCategory?.description ?? ''} maxLength={1000} />
            </Field>
            <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
              <button className={styles.btnPrimary}>{editCategory ? 'Lưu danh mục' : 'Thêm danh mục'}</button>
            </div>
          </form>
        )}

        {subTab === 'brands' && (
          <form
            key={(editBrand?.id ?? 'new-brand') + revision}
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(
                '/operations/brands' + (editBrand ? '/' + editBrand.id : ''),
                editBrand ? 'PATCH' : 'POST',
                {
                  name: fieldValue(data, 'name'),
                  slug: fieldValue(data, 'slug'),
                  origin: fieldValue(data, 'origin') || null,
                  logoUrl: brandLogoUrl.trim() || null,
                },
                undefined,
                closeDrawer,
              );
            }}
          >
            <Field label="Tên thương hiệu" span2>
              <input name="name" defaultValue={editBrand?.name} maxLength={100} required />
            </Field>
            <Field label="Đường dẫn (slug)">
              <input name="slug" defaultValue={editBrand?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="lock-and-lock" maxLength={100} required />
            </Field>
            <Field label="Xuất xứ">
              <input name="origin" defaultValue={editBrand?.origin ?? ''} placeholder="Hàn Quốc" maxLength={100} />
            </Field>
            <Field label="Link logo (tùy chọn)" span2>
              <input name="logoUrl" value={brandLogoUrl} onChange={(e) => setBrandLogoUrl(e.target.value)} maxLength={2048} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <span className={styles.fieldHint}>Tải logo trực tiếp hoặc dán URL.</span>
                <ImageUploadButton label="Tải logo" onUploaded={setBrandLogoUrl} />
              </div>
            </Field>
            <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
              <button className={styles.btnPrimary}>{editBrand ? 'Lưu thương hiệu' : 'Thêm thương hiệu'}</button>
            </div>
          </form>
        )}

        {subTab === 'vouchers' && (
          <form
            key={(editVoucher?.id ?? 'new-voucher') + revision}
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              const discountType = fieldValue(data, 'discountType');
              const maxDiscountRaw = fieldValue(data, 'maxDiscount');
              const maxPerUserRaw = fieldValue(data, 'maxPerUser');
              save(
                '/operations/vouchers' + (editVoucher ? '/' + editVoucher.id : ''),
                editVoucher ? 'PATCH' : 'POST',
                {
                  code: fieldValue(data, 'code').toUpperCase(),
                  title: fieldValue(data, 'title'),
                  discountType,
                  discountValue: Number(data.get('discountValue')),
                  minOrderValue: Number(data.get('minOrderValue')),
                  maxDiscount: discountType === 'PERCENT' && maxDiscountRaw ? Number(maxDiscountRaw) : null,
                  maxPerUser: maxPerUserRaw ? Number(maxPerUserRaw) : null,
                  usageLimit: Number(data.get('usageLimit')),
                  validFrom: timeInput(fieldValue(data, 'validFrom')),
                  validTo: timeInput(fieldValue(data, 'validTo')),
                  isActive: data.has('isActive'),
                },
                undefined,
                closeDrawer,
              );
            }}
          >
            <Field label="Mã giảm giá">
              <input name="code" defaultValue={editVoucher?.code} placeholder="GIAM200K" required />
            </Field>
            <Field label="Loại giảm">
              <select name="discountType" defaultValue={editVoucher?.discountType ?? 'FIXED'}>
                <option value="FIXED">Số tiền (₫)</option>
                <option value="PERCENT">Phần trăm (%)</option>
              </select>
            </Field>
            <Field label="Tên chương trình" span2>
              <input name="title" defaultValue={editVoucher?.title} required />
            </Field>
            <Field label="Giá trị giảm">
              <input name="discountValue" type="number" min={1} defaultValue={editVoucher?.discountValue} required />
            </Field>
            <Field label="Đơn tối thiểu (₫)">
              <input name="minOrderValue" type="number" min={0} defaultValue={editVoucher?.minOrderValue ?? 0} required />
            </Field>
            <Field label="Giảm tối đa (₫, cho loại %)" hint="Để trống nếu không giới hạn mức giảm tối đa.">
              <input name="maxDiscount" type="number" min={1} defaultValue={editVoucher?.maxDiscount ?? ''} placeholder="VD: 500000" />
            </Field>
            <Field label="Giới hạn lượt / khách" hint="Để trống nếu không giới hạn theo tài khoản.">
              <input name="maxPerUser" type="number" min={1} max={1000} defaultValue={editVoucher?.maxPerUser ?? ''} placeholder="VD: 1" />
            </Field>
            <Field label="Tổng giới hạn lượt dùng" span2>
              <input name="usageLimit" type="number" min={1} defaultValue={editVoucher?.usageLimit ?? 100} required />
            </Field>
            <Field label="Bắt đầu (giờ VN)">
              <input name="validFrom" type="datetime-local" defaultValue={editVoucher ? toTimeInput(editVoucher.validFrom) : undefined} required />
            </Field>
            <Field label="Kết thúc (giờ VN)">
              <input name="validTo" type="datetime-local" defaultValue={editVoucher ? toTimeInput(editVoucher.validTo) : undefined} required />
            </Field>
            <label className={`${styles.checkRow} ${styles.formSpan2}`}>
              <input name="isActive" type="checkbox" defaultChecked={editVoucher?.isActive ?? true} />
              Kích hoạt chương trình ngay
            </label>
            <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
              <button className={styles.btnPrimary}>{editVoucher ? 'Lưu coupon' : 'Tạo coupon'}</button>
            </div>
          </form>
        )}

        {subTab === 'flash-sales' && (
          <form
            key={(editSale?.id ?? 'new-sale') + revision}
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(
                '/operations/flash-sales' + (editSale ? '/' + editSale.id : ''),
                editSale ? 'PATCH' : 'POST',
                {
                  productId: fieldValue(data, 'productId'),
                  variantId: fieldValue(data, 'variantId') || null,
                  salePrice: Number(data.get('salePrice')),
                  startsAt: timeInput(fieldValue(data, 'startsAt')),
                  endsAt: timeInput(fieldValue(data, 'endsAt')),
                  quantityLimit: fieldValue(data, 'quantityLimit') ? Number(data.get('quantityLimit')) : null,
                  isActive: data.has('isActive'),
                },
                undefined,
                closeDrawer,
              );
            }}
          >
            <Field label={`Tìm nhanh sản phẩm (${allProducts.length} sản phẩm trong kho)`} span2>
              <input
                type="search"
                value={saleProductFilter}
                onChange={(e) => setSaleProductFilter(e.target.value)}
                placeholder="Gõ tên hoặc mã SKU để lọc danh sách bên dưới..."
              />
            </Field>
            <Field label="Sản phẩm áp dụng" span2>
              <select
                name="productId"
                value={saleProductId || editSale?.productId || ''}
                onChange={(e) => setSaleProductId(e.target.value)}
                required
              >
                <option value="" disabled>Chọn sản phẩm ({filteredSaleProducts.length})</option>
                {filteredSaleProducts.map((row) => (
                  <option key={row.id} value={row.id}>{row.sku} · {row.name} ({formatPrice(row.price)})</option>
                ))}
              </select>
            </Field>
            {selectedSaleProduct && selectedSaleProduct.variants.length > 0 && (
              <Field
                label="Phiên bản áp dụng (tùy chọn)"
                hint="Để trống nếu giảm cho cả sản phẩm (các bản cao hơn giữ nguyên chênh lệch giá)."
                span2
              >
                <select
                  key={selectedSaleProduct.id}
                  name="variantId"
                  defaultValue={editSale?.productId === selectedSaleProduct.id ? (editSale.variantId ?? '') : ''}
                >
                  <option value="">Tất cả phiên bản (giảm đều theo giá gốc)</option>
                  {selectedSaleProduct.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      Chỉ {v.name} · {v.sku} ({formatPrice(v.price)})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Giá Flash sale (₫)">
              <input name="salePrice" type="number" min={1} defaultValue={editSale?.salePrice} required />
            </Field>
            <Field label="Số suất giới hạn (tùy chọn)">
              <input name="quantityLimit" type="number" min={1} defaultValue={editSale?.quantityLimit ?? undefined} />
            </Field>
            <Field label="Bắt đầu (giờ VN)">
              <input name="startsAt" type="datetime-local" defaultValue={editSale ? toTimeInput(editSale.startsAt) : undefined} required />
            </Field>
            <Field label="Kết thúc (giờ VN)">
              <input name="endsAt" type="datetime-local" defaultValue={editSale ? toTimeInput(editSale.endsAt) : undefined} required />
            </Field>
            <label className={`${styles.checkRow} ${styles.formSpan2}`}>
              <input name="isActive" type="checkbox" defaultChecked={editSale?.isActive ?? true} />
              Kích hoạt Flash sale
            </label>
            <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
              <button className={styles.btnPrimary}>{editSale ? 'Lưu Flash sale' : 'Tạo Flash sale'}</button>
            </div>
          </form>
        )}

        {subTab === 'addons' && (
          <form
            key={(editAddon?.id ?? 'new-addon') + revision}
            className={styles.formGrid}
            onSubmit={(event) => {
              const data = formValues(event);
              save(
                '/operations/addons' + (editAddon ? '/' + editAddon.id : ''),
                editAddon ? 'PATCH' : 'POST',
                {
                  code: fieldValue(data, 'code').toUpperCase(),
                  name: fieldValue(data, 'name'),
                  price: Number(data.get('price')),
                  description: fieldValue(data, 'description') || null,
                  isActive: data.has('isActive'),
                },
                undefined,
                closeDrawer,
              );
            }}
          >
            <Field label="Mã dịch vụ">
              <input name="code" defaultValue={editAddon?.code} pattern="[A-Za-z0-9_\-]+" placeholder="INSTALL_PRO" maxLength={40} required />
            </Field>
            <Field label="Phí dịch vụ (₫)">
              <input name="price" type="number" min={0} step={1} defaultValue={editAddon?.price ?? 0} required />
            </Field>
            <Field label="Tên dịch vụ" span2>
              <input name="name" defaultValue={editAddon?.name} maxLength={120} required />
            </Field>
            <Field label="Mô tả chi tiết" span2>
              <textarea name="description" defaultValue={editAddon?.description ?? ''} maxLength={1000} />
            </Field>
            <label className={`${styles.checkRow} ${styles.formSpan2}`}>
              <input name="isActive" type="checkbox" defaultChecked={editAddon?.isActive ?? true} />
              Hiển thị dịch vụ tại trang thanh toán
            </label>
            <div className={styles.formSpan2} style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btnSecondary} onClick={closeDrawer}>Hủy</button>
              <button className={styles.btnPrimary}>{editAddon ? 'Lưu dịch vụ' : 'Thêm dịch vụ'}</button>
            </div>
          </form>
        )}
      </SlideDrawer>
    </>
  );
}
