import {
  Injectable,
  BadRequestException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import * as path from 'path';
import * as fs from 'fs/promises';

const IMAGE_DOC_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime'];

const ALLOWED_MIME_TYPES = [...IMAGE_DOC_MIME_TYPES, ...VIDEO_MIME_TYPES];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB (imagen/PDF/excel)
const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25 MB (video)

// Firmas binarias (magic bytes) de los tipos permitidos. El mimetype que
// manda el cliente en el multipart es solo una declaración, no una garantía
// del contenido real — se verifica contra los primeros bytes del archivo.
type SignatureCheck = (buf: Buffer) => boolean;
const startsWith = (bytes: number[]): SignatureCheck => (buf) =>
  buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);
const riffWebp: SignatureCheck = (buf) =>
  buf.length >= 12 &&
  buf.toString('ascii', 0, 4) === 'RIFF' &&
  buf.toString('ascii', 8, 12) === 'WEBP';
const isoBaseMedia: SignatureCheck = (buf) =>
  buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp';

const MIME_SIGNATURES: Record<string, SignatureCheck> = {
  'image/jpeg': startsWith([0xff, 0xd8, 0xff]),
  'image/png': startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/webp': riffWebp,
  'application/pdf': startsWith([0x25, 0x50, 0x44, 0x46]), // "%PDF"
  'application/vnd.ms-excel': startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), // OLE2
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': startsWith([0x50, 0x4b, 0x03, 0x04]), // ZIP ("PK")
  'video/mp4': isoBaseMedia,
  'video/quicktime': isoBaseMedia,
};

@Injectable()
export class UploadsService implements OnModuleInit {
  private readonly logger = new Logger(UploadsService.name);
  private s3: S3Client | null = null;
  private bucket: string;
  private endpoint: string;
  private useLocalFallback = false;
  private localUploadDir: string;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    const endpoint = this.config.get<string>('S3_ENDPOINT');
    const region = this.config.get<string>('S3_REGION');
    const bucket = this.config.get<string>('S3_BUCKET');
    const accessKey = this.config.get<string>('S3_ACCESS_KEY');
    const secretKey = this.config.get<string>('S3_SECRET_KEY');

    if (endpoint && bucket && accessKey && secretKey) {
      this.s3 = new S3Client({
        endpoint,
        region: region || 'us-east-1',
        credentials: {
          accessKeyId: accessKey,
          secretAccessKey: secretKey,
        },
        forcePathStyle: true, // Required for MinIO / S3-compatible
      });
      this.bucket = bucket;
      this.endpoint = endpoint;
      this.logger.log(`S3 storage configured: ${endpoint}/${bucket}`);
    } else {
      this.useLocalFallback = true;
      this.localUploadDir = path.resolve(process.cwd(), 'uploads');
      this.logger.warn(
        'S3 not configured — using local disk fallback (uploads/). ' +
          'Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY for production.',
      );
    }
  }

  async upload(
    file: Express.Multer.File,
    folder: string,
  ): Promise<{ url: string; key: string }> {
    this.validateFile(file);

    const ext = this.getExtension(file.originalname, file.mimetype);
    const key = `${folder}/${randomUUID()}.${ext}`;

    if (this.useLocalFallback) {
      return this.uploadLocal(file, key);
    }

    return this.uploadS3(file, key);
  }

  async delete(key: string): Promise<void> {
    if (this.useLocalFallback) {
      return this.deleteLocal(key);
    }

    return this.deleteS3(key);
  }

  // ─── Private ───────────────────────────────────

  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException('No se proporcionó ningún archivo.');
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Tipo de archivo no permitido: ${file.mimetype}. ` +
          `Permitidos: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }

    const signatureCheck = MIME_SIGNATURES[file.mimetype];
    if (!signatureCheck || !signatureCheck(file.buffer)) {
      throw new BadRequestException(
        `El contenido del archivo no coincide con el tipo declarado (${file.mimetype}).`,
      );
    }

    const isVideo = VIDEO_MIME_TYPES.includes(file.mimetype);
    const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_FILE_SIZE;

    if (file.size > maxSize) {
      throw new BadRequestException(
        `El archivo excede el tamaño máximo de ${maxSize / 1024 / 1024} MB ` +
          `(${(file.size / 1024 / 1024).toFixed(2)} MB).`,
      );
    }
  }

  private getExtension(_originalName: string, mimetype: string): string {
    const mimeToExt: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
      'application/vnd.ms-excel': 'xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
    };
    return mimeToExt[mimetype] || 'bin';
  }

  private async uploadS3(
    file: Express.Multer.File,
    key: string,
  ): Promise<{ url: string; key: string }> {
    await this.s3!.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    const url = `${this.endpoint}/${this.bucket}/${key}`;
    return { url, key };
  }

  private async deleteS3(key: string): Promise<void> {
    await this.s3!.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  private async uploadLocal(
    file: Express.Multer.File,
    key: string,
  ): Promise<{ url: string; key: string }> {
    const filePath = path.resolve(this.localUploadDir, key);
    if (!filePath.startsWith(path.resolve(this.localUploadDir) + path.sep)) {
      throw new BadRequestException('Ruta de archivo inválida.');
    }
    const dir = path.dirname(filePath);

    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, file.buffer);

    const url = `/uploads/${key}`;
    return { url, key };
  }

  private async deleteLocal(key: string): Promise<void> {
    const filePath = path.resolve(this.localUploadDir, key);
    if (!filePath.startsWith(path.resolve(this.localUploadDir) + path.sep)) {
      throw new BadRequestException('Ruta de archivo inválida.');
    }
    try {
      await fs.unlink(filePath);
    } catch (error: unknown) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== 'ENOENT') throw error;
      // File already gone — not an error
    }
  }
}
