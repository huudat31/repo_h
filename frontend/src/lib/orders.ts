export type AddressFields = {
  recipientName: string;
  phone: string;
  provinceName: string;
  provinceId?: number;
  districtName: string;
  districtId?: number;
  wardName: string;
  wardCode?: string;
  detailAddress: string;
  isDefault: boolean;
};

export type Address = AddressFields & { id: string };

export type BuyerOrderItem = {
  id: string;
  productId: string | null;
  productName: string;
  sku: string;
  price: number;
  quantity: number;
};

export type BuyerOrder = {
  id: string;
  orderCode: string;
  userId?: string | null;
  createdAt: string;
  updatedAt: string;
  status: string;
  paymentProvider: string;
  paymentStatus: string;
  shippingCarrier?: string | null;
  shippingTrackingCode?: string | null;
  totalAmount: number;
  finalAmount: number;
  shippingFee: number;
  addonAmount: number;
  discountAmount: number;
  items: BuyerOrderItem[];
  statusEvents?: { id?: string; status?: string; toStatus?: string; createdAt: string; note?: string }[];
  returnRequest?: { status: string; reason: string; decisionNote?: string } | null;
};

export function canCustomerCancelOrder(
  order: Pick<BuyerOrder, 'status' | 'paymentProvider' | 'paymentStatus' | 'shippingTrackingCode'>,
): boolean {
  if (order.status === 'CANCELLED' || order.status === 'COMPLETED' || order.status === 'RETURNED') return false;
  if (order.paymentStatus === 'SUCCESS') return false;
  if (order.shippingTrackingCode) return false;
  if (order.status === 'PENDING') return true;
  if (order.status === 'CONFIRMED' && order.paymentProvider === 'COD') return true;
  return false;
}

export function cancelBlockedHint(
  order: Pick<BuyerOrder, 'status' | 'paymentProvider' | 'paymentStatus' | 'shippingTrackingCode'>,
): string | null {
  if (order.status === 'CANCELLED' || order.status === 'COMPLETED' || order.status === 'RETURNED') return null;
  if (order.paymentStatus === 'SUCCESS') {
    return 'Đơn đã thanh toán — vui lòng liên hệ CSKH nếu cần hỗ trợ hủy và hoàn tiền.';
  }
  if (order.shippingTrackingCode || order.status === 'PROCESSING' || order.status === 'SHIPPING') {
    return 'Đơn đang đóng gói hoặc đã bàn giao vận chuyển nên không thể tự hủy.';
  }
  return null;
}

export const ORDER_STATUS: Record<string, string> = {
  PENDING: 'Chờ tiếp nhận',
  CONFIRMED: 'Đã tiếp nhận',
  PROCESSING: 'Đang đóng gói',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Đã giao',
  CANCELLED: 'Đã hủy',
  RETURNED: 'Đã trả hàng',
};

export const PAYMENT_STATUS: Record<string, string> = {
  PENDING: 'Chưa xác nhận thu tiền',
  SUCCESS: 'Đã thanh toán',
  FAILED: 'Thanh toán thất bại',
  REFUNDED: 'Đã hoàn tiền',
};

export const PAYMENT_METHOD: Record<string, string> = {
  COD: 'Tiền mặt khi nhận hàng',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  MOMO: 'Ví MoMo',
  VNPAY: 'VNPAY',
};

export const RETURN_STATUS: Record<string, string> = {
  REQUESTED: 'Đang chờ xử lý',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
};

export const WARRANTY_REQUEST_STATUS: Record<string, string> = {
  OPEN: 'Mới tiếp nhận',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã xử lý',
};
