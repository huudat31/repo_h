import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { StaffGuard } from '../auth/auth.guards';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SAFE_FILENAME_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export function detectImageType(buffer: Buffer): { ext: '.jpg' | '.png' | '.webp' | '.gif'; mimeType: string } | null {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mimeType: 'image/webp' };
  }
  // GIF87a / GIF89a
  const gifHead = buffer.subarray(0, 6).toString('ascii');
  if (gifHead === 'GIF87a' || gifHead === 'GIF89a') {
    return { ext: '.gif', mimeType: 'image/gif' };
  }
  return null;
}

function uploadsDir() {
  return process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(process.cwd(), 'uploads');
}

export function extractLocalUploadFilename(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/^\/api\/(?:store\/)?uploads\/([^/?#]+)$/);
  if (!match) return null;
  const filename = match[1];
  return SAFE_FILENAME_RE.test(filename) ? filename : null;
}

export async function removeLocalUploadFiles(urls: (string | null | undefined)[]) {
  const filenames = Array.from(
    new Set(urls.map(extractLocalUploadFilename).filter((name): name is string => Boolean(name))),
  );
  if (!filenames.length) return;
  const dir = uploadsDir();
  await Promise.all(
    filenames.map((filename) => fs.unlink(path.join(dir, filename)).catch(() => undefined)),
  );
}

@ApiTags('operations')
@ApiBearerAuth()
@UseGuards(StaffGuard)
@Controller('operations/uploads')
export class OperationsUploadsController {
  @ApiOperation({ summary: 'Tải lên ảnh sản phẩm / thương hiệu (kiểm tra magic bytes JPEG/PNG/WebP/GIF, tối đa 5MB)' })
  @ApiConsumes('multipart/form-data')
  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  async uploadImage(@UploadedFile() file?: { buffer?: Buffer; size?: number }) {
    if (!file?.buffer || !file.buffer.length) {
      throw new BadRequestException('Vui lòng chọn tệp ảnh hợp lệ để tải lên.');
    }
    if (file.buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Ảnh vượt quá dung lượng tối đa 5MB.');
    }
    const detected = detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException('Chỉ hỗ trợ định dạng ảnh JPEG, PNG, WebP hoặc GIF hợp lệ.');
    }

    const dir = uploadsDir();
    await fs.mkdir(dir, { recursive: true });
    const filename = `${randomUUID()}${detected.ext}`;
    await fs.writeFile(path.join(dir, filename), file.buffer);

    return {
      url: `/api/store/uploads/${filename}`,
      filename,
      mimeType: detected.mimeType,
      size: file.buffer.length,
    };
  }
}

@ApiTags('uploads')
@Controller('uploads')
export class PublicUploadsController {
  @Get(':filename')
  async serve(@Param('filename') filename: string, @Res() res: Response) {
    if (!SAFE_FILENAME_RE.test(filename)) {
      throw new NotFoundException('Không tìm thấy tệp ảnh.');
    }
    const target = path.join(uploadsDir(), filename);
    let data: Buffer;
    try {
      data = await fs.readFile(target);
    } catch {
      throw new NotFoundException('Không tìm thấy tệp ảnh.');
    }
    const ext = path.extname(filename).toLowerCase();
    res.setHeader('Content-Type', MIME_BY_EXT[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(data);
  }
}
