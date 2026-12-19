import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import axios from 'axios';

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

function escapeHtml(value: unknown) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;
  private mailDriver: 'nodemailer' | 'sendgrid' = 'nodemailer';

  constructor(private configService: ConfigService) {
    this.mailDriver = (this.configService.get<string>('MAIL_DRIVER', 'nodemailer') as any) || 'nodemailer';

    if (this.mailDriver === 'nodemailer') {
      const host = this.configService.get<string>('MAIL_HOST', 'smtp.gmail.com');
      const port = Number(this.configService.get<number>('MAIL_PORT', 587));
      const user = this.configService.get<string>('MAIL_USER');
      const pass = this.configService.get<string>('MAIL_PASS');

      if (user && pass && !pass.startsWith('your_')) {
        this.transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 5000,
          auth: { user, pass },
        });
        this.logger.log('Đã khởi tạo kênh SMTP.');
      } else {
        this.logger.warn('Chưa cấu hình kênh SMTP.');
      }
    } else {
      this.logger.log('📧 SendGrid driver configured.');
    }
  }

  async sendMail(options: SendMailOptions): Promise<boolean> {
    const from = this.configService.get<string>('MAIL_FROM', '"TechStore" <noreply@techstore.vn>');

    try {
      if (this.mailDriver === 'sendgrid') {
        const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
        if (!apiKey || apiKey.includes('your_')) return false;

        await axios.post(
          'https://api.sendgrid.com/v3/mail/send',
          {
            personalizations: [{ to: [{ email: options.to }] }],
            from: { email: 'noreply@techstore.vn', name: 'TechStore' },
            subject: options.subject,
            content: [{ type: 'text/html', value: options.html }],
          },
          {
            timeout: 5000,
            maxRedirects: 0,
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
          },
        );
        return true;
      }

      // Nodemailer driver
      if (this.transporter) {
        await this.transporter.sendMail({
          from,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
        });
        return true;
      }

      return false;
    } catch {
      this.logger.warn('Không gửi được email qua nhà cung cấp hiện tại.');
      return false;
    }
  }

  async sendOrderConfirmationEmail(order: any, customerEmail: string) {
    const itemsHtml = order.items
      ?.map(
        (item: any) =>
          `<tr>
            <td style="padding: 8px; border-bottom: 1px solid #ddd;">${escapeHtml(item.productName)}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${Number(item.quantity)}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${Number(item.price).toLocaleString('vi-VN')} đ</td>
          </tr>`,
      )
      .join('');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #2563eb; text-align: center;">Xác Nhận Đơn Hàng Thành Công</h2>
        <p>Kính chào quý khách,</p>
        <p>Cảm ơn bạn đã đặt hàng tại <strong>TechStore</strong>. Mã đơn hàng của bạn là: <strong>${escapeHtml(order.orderCode)}</strong></p>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
          <thead>
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; text-align: left;">Sản phẩm</th>
              <th style="padding: 8px; text-align: center;">Số lượng</th>
              <th style="padding: 8px; text-align: right;">Đơn giá</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="margin-top: 20px; text-align: right;">
          <p>Phí vận chuyển: <strong>${Number(order.shippingFee || 0).toLocaleString('vi-VN')} đ</strong></p>
          <p style="font-size: 18px; color: #dc2626;">Tổng thanh toán: <strong>${Number(order.finalAmount).toLocaleString('vi-VN')} đ</strong></p>
        </div>

        <p style="margin-top: 20px;">Phương thức thanh toán: <strong>${escapeHtml(order.paymentProvider)}</strong></p>
        <p>Đơn hàng sẽ sớm được xử lý và giao đến bạn.</p>
      </div>
    `;

    return this.sendMail({
      to: customerEmail,
      subject: `[TechStore] Xác nhận đơn hàng #${order.orderCode}`,
      html,
    });
  }

  async sendPasswordResetEmail(email: string, fullName: string, resetUrl: string) {
    const safeName = escapeHtml(fullName);
    const safeUrl = escapeHtml(resetUrl);
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;">
        <h2 style="color: #0f172a; margin-top: 0;">Đặt lại mật khẩu TechStore</h2>
        <p>Xin chào <strong>${safeName}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Nhấn vào nút bên dưới trong vòng <strong>15 phút</strong>:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
            Đặt lại mật khẩu
          </a>
        </p>
        <p style="font-size: 13px; color: #64748b;">Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email — mật khẩu của bạn vẫn an toàn.</p>
      </div>
    `;
    const sent = await this.sendMail({
      to: email,
      subject: '[TechStore] Yêu cầu đặt lại mật khẩu',
      html,
      text: `Đặt lại mật khẩu TechStore (hiệu lực 15 phút): ${resetUrl}`,
    });
    if (!sent && process.env.NODE_ENV !== 'production') {
      this.logger.log(`[DEV Password Reset] ${email} -> ${resetUrl}`);
    }
    return sent;
  }
}
