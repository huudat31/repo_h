import { BadRequestException, Injectable } from '@nestjs/common';
import { OrderStatus, PaymentStatus, ReturnStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportsQuery } from './operations.dto';

const dayInMs = 24 * 60 * 60 * 1000;
const vietnamOffset = 7 * 60 * 60 * 1000;
const dayKey = (date: Date) => new Date(date.getTime() + vietnamOffset).toISOString().slice(0, 10);

type BestSeller = { name: string; sku: string; quantity: number; revenue: number };

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getReport(query: ReportsQuery) {
    const to = query.to ?? dayKey(new Date());
    const finalDay = Date.parse(`${to}T00:00:00+07:00`);
    const end = finalDay + dayInMs;
    const start = query.from ? Date.parse(`${query.from}T00:00:00+07:00`) : end - 30 * dayInMs;
    const periodLength = end - start;
    if (!(periodLength > 0 && periodLength <= 366 * dayInMs)) {
      throw new BadRequestException('Chọn khoảng ngày hợp lệ, tối đa 366 ngày.');
    }

    const previousStart = start - periodLength;
    const within = { gte: new Date(previousStart), lt: new Date(end) };
    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.COMPLETED,
        OR: [
          { completedAt: within },
          { completedAt: null, updatedAt: within },
          { returnRequest: { is: { status: ReturnStatus.APPROVED, updatedAt: within } } },
        ],
      },
      select: {
        orderCode: true,
        recipientName: true,
        totalAmount: true,
        discountAmount: true,
        finalAmount: true,
        paymentStatus: true,
        paymentProvider: true,
        completedAt: true,
        updatedAt: true,
        payments: { where: { status: PaymentStatus.SUCCESS }, select: { amount: true } },
        items: { select: { productName: true, sku: true, quantity: true, price: true } },
        returnRequest: { select: { status: true, updatedAt: true } },
      },
    });

    const bins = new Map<string, number>();
    for (let date = start; date < end; date += dayInMs) {
      bins.set(dayKey(new Date(date)), 0);
    }

    let previousRevenue = 0;
    let deliveredOrders = 0;
    const sellers = new Map<string, BestSeller>();
    const debts: {
      orderCode: string;
      customerName: string;
      method: string;
      completedAt: Date;
      total: number;
      paid: number;
      due: number;
    }[] = [];

    for (const order of orders) {
      const completedAt = order.completedAt ?? order.updatedAt;
      const approvedReturn = order.returnRequest?.status === ReturnStatus.APPROVED
        ? order.returnRequest.updatedAt
        : null;
      const amount = Math.max(0, order.totalAmount - order.discountAmount);
      const ratio = order.totalAmount > 0 ? amount / order.totalAmount : 0;
      const events = [{ date: completedAt, factor: 1 }];
      if (approvedReturn) {
        events.push({ date: approvedReturn, factor: -1 });
      }

      for (const { date, factor } of events) {
        const timestamp = date.getTime();
        if (timestamp >= previousStart && timestamp < start) {
          previousRevenue += factor * amount;
        } else if (timestamp >= start && timestamp < end) {
          const dateKey = dayKey(date);
          bins.set(dateKey, (bins.get(dateKey) ?? 0) + factor * amount);
          for (const item of order.items) {
            const existing = sellers.get(item.sku) ?? {
              name: item.productName,
              sku: item.sku,
              quantity: 0,
              revenue: 0,
            };
            existing.quantity += factor * item.quantity;
            existing.revenue += factor * item.quantity * item.price * ratio;
            sellers.set(item.sku, existing);
          }
        }
      }

      const completion = completedAt.getTime();
      if (completion < start || completion >= end) continue;
      deliveredOrders++;

      if (approvedReturn) continue;
      const paid = order.payments.length
        ? order.payments.reduce((sum, payment) => sum + payment.amount, 0)
        : order.paymentStatus === PaymentStatus.SUCCESS ? order.finalAmount : 0;
      const due = Math.max(0, order.finalAmount - paid);
      if (due > 0) {
        debts.push({
          orderCode: order.orderCode,
          customerName: order.recipientName,
          method: order.paymentProvider,
          completedAt,
          total: order.finalAmount,
          paid,
          due,
        });
      }
    }

    const revenue = [...bins.values()].reduce((sum, value) => sum + value, 0);
    const receivables = debts.reduce((sum, value) => sum + value.due, 0);
    const growthPercent = previousRevenue > 0
      ? Math.round((revenue - previousRevenue) / previousRevenue * 1000) / 10
      : null;
    return {
      period: { from: dayKey(new Date(start)), to, timezone: 'Asia/Ho_Chi_Minh' },
      summary: { revenue, orders: deliveredOrders, receivables, growthPercent, previousRevenue },
      series: [...bins.entries()].map(([date, value]) => ({ date, revenue: value })),
      bestSellers: [...sellers.values()]
        .filter((row) => row.quantity > 0)
        .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue || a.sku.localeCompare(b.sku))
        .slice(0, 10)
        .map((row) => ({ ...row, revenue: Math.round(row.revenue) })),
      debts: debts.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime()),
    };
  }
}
