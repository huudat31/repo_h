export type AddressFields = {
  recipientName: string;
  phone: string;
  provinceName: string;
  districtName: string;
  wardName: string;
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
  createdAt: string;
  updatedAt: string;
  status: string;
  paymentProvider: string;
  paymentStatus: string;
  totalAmount: number;
  finalAmount: number;
  shippingFee: number;
  addonAmount: number;
  discountAmount: number;
  items: BuyerOrderItem[];
  statusEvents?: { id?: string; status?: string; toStatus?: string; createdAt: string; note?: string }[];
  returnRequest?: { status: string; reason: string; decisionNote?: string } | null;
};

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
