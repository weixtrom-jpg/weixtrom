import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UploadsService } from './uploads.service';

// Firmas binarias reales (magic bytes) para que la validación de contenido
// (no solo el mimetype declarado) acepte estos fixtures como válidos.
const SIGNATURES: Record<string, Buffer> = {
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/webp': Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]),
  'application/pdf': Buffer.from('%PDF-1.4\n'),
  'application/vnd.ms-excel': Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  'video/mp4': Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42')]),
  'video/quicktime': Buffer.concat([Buffer.from([0, 0, 0, 0x14]), Buffer.from('ftypqt  ')]),
};

function createMockFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
  const mimetype = overrides.mimetype ?? 'image/jpeg';
  return {
    fieldname: 'file',
    originalname: 'photo.jpg',
    encoding: '7bit',
    mimetype,
    size: 1024,
    buffer: SIGNATURES[mimetype] ?? Buffer.from('fake-image-data'),
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  };
}

describe('UploadsService', () => {
  let service: UploadsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadsService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<UploadsService>(UploadsService);
    service.onModuleInit();
  });

  describe('validateFile (via upload)', () => {
    it('debe aceptar image/jpeg', async () => {
      const file = createMockFile({ mimetype: 'image/jpeg', size: 1024 });
      const result = await service.upload(file, 'test');
      expect(result.key).toMatch(/^test\/.+\.jpg$/);
    });

    it('debe aceptar image/png', async () => {
      const file = createMockFile({ mimetype: 'image/png', originalname: 'img.png', size: 1024 });
      const result = await service.upload(file, 'test');
      expect(result.key).toMatch(/\.png$/);
    });

    it('debe aceptar application/pdf', async () => {
      const file = createMockFile({ mimetype: 'application/pdf', originalname: 'doc.pdf', size: 1024 });
      const result = await service.upload(file, 'docs');
      expect(result.key).toMatch(/\.pdf$/);
    });

    it('debe rechazar tipo de archivo no permitido', async () => {
      const file = createMockFile({ mimetype: 'application/exe', size: 1024 });
      await expect(service.upload(file, 'test')).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar text/html', async () => {
      const file = createMockFile({ mimetype: 'text/html', size: 1024 });
      await expect(service.upload(file, 'test')).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar archivo mayor a 5 MB', async () => {
      const file = createMockFile({ size: 6 * 1024 * 1024 });
      await expect(service.upload(file, 'test')).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar archivo nulo', async () => {
      await expect(service.upload(null as any, 'test')).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar un .exe disfrazado de image/jpeg (mimetype declarado falso)', async () => {
      const file = createMockFile({
        mimetype: 'image/jpeg',
        buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00]), // firma real de un .exe (MZ)
      });
      await expect(service.upload(file, 'test')).rejects.toThrow(BadRequestException);
    });

    it('debe aceptar application/vnd.ms-excel con firma OLE2 válida', async () => {
      const file = createMockFile({ mimetype: 'application/vnd.ms-excel', originalname: 'cotizacion.xls' });
      const result = await service.upload(file, 'quotes');
      expect(result.key).toMatch(/\.xls$/);
    });

    it('debe aceptar xlsx (zip) con firma PK válida', async () => {
      const file = createMockFile({
        mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        originalname: 'cotizacion.xlsx',
      });
      const result = await service.upload(file, 'quotes');
      expect(result.key).toMatch(/\.xlsx$/);
    });

    it('debe aceptar video/mp4 con firma ftyp válida', async () => {
      const file = createMockFile({ mimetype: 'video/mp4', originalname: 'clip.mp4', size: 2 * 1024 * 1024 });
      const result = await service.upload(file, 'videos');
      expect(result.key).toMatch(/\.mp4$/);
    });
  });

  describe('path traversal protection', () => {
    it('debe generar key con folder + UUID', async () => {
      const file = createMockFile();
      const result = await service.upload(file, 'vehicles');
      expect(result.key).toMatch(/^vehicles\/[0-9a-f-]+\.jpg$/);
    });
  });
});
