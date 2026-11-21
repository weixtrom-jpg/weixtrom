import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { AuditService } from '../audit/audit.service';
import { RegisterDto, LoginDto, ForgotPasswordDto, ResetPasswordDto } from './dto';
import { UserStatus } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private notifications: NotificationService,
    private audit: AuditService,
  ) {}

  // WX-016: Registro de usuario
  async register(dto: RegisterDto) {
    // S4: Respuesta genérica — no revelar si el correo ya existe
    const genericResponse = {
      message: 'Revisa tu correo para verificar tu cuenta.',
    };

    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) {
      // S4: Notificar al dueño de la cuenta sin revelar info en la API
      await this.notifications.sendAccountExistsEmail(exists.email, exists.firstName);
      // S4: Igualar latencia con bcrypt dummy para evitar timing side-channel
      await bcrypt.hash('timing-equalization', 10);
      return genericResponse;
    }

    // WX-021: Validar política de contraseñas
    this.validatePasswordPolicy(dto.password);

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    // S2: Hashear el token antes de almacenarlo
    const verificationTokenHash = crypto.createHash('sha256').update(verificationToken).digest('hex');

    const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: dto.role,
        verificationToken: verificationTokenHash,
        verificationTokenExpiry,
      },
    });

    await this.audit.log({ userId: user.id, action: 'REGISTER', entity: 'User', entityId: user.id });
    // S2: Enviar el token original (no hasheado) por email
    await this.notifications.sendVerificationEmail(user.email, verificationToken, user.firstName);

    return genericResponse;
  }

  // WX-017: Verificación de correo
  async verifyEmail(token: string) {
    // S2: Hashear el token recibido para comparar con el almacenado
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await this.prisma.user.findFirst({
      where: { verificationToken: tokenHash },
    });

    if (!user) {
      throw new BadRequestException('Token de verificación inválido o expirado');
    }

    if (!user.verificationTokenExpiry || user.verificationTokenExpiry < new Date()) {
      throw new BadRequestException('Token de verificación expirado. Solicita uno nuevo.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        status: UserStatus.ACTIVE,
        verificationToken: null,
        verificationTokenExpiry: null,
      },
    });

    await this.audit.log({ userId: user.id, action: 'VERIFY_EMAIL', entity: 'User', entityId: user.id });

    return { message: 'Correo verificado exitosamente. Ya puedes iniciar sesión.' };
  }

  // WX-017: Reenviar correo de verificación
  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerified) {
      return { message: 'Si el correo existe y no está verificado, se envió un nuevo enlace.' };
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    // S2: Hashear el token antes de almacenarlo
    const verificationTokenHash = crypto.createHash('sha256').update(verificationToken).digest('hex');
    const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas
    await this.prisma.user.update({
      where: { id: user.id },
      data: { verificationToken: verificationTokenHash, verificationTokenExpiry },
    });

    // S2: Enviar el token original (no hasheado) por email
    await this.notifications.sendVerificationEmail(user.email, verificationToken, user.firstName);

    return { message: 'Si el correo existe y no está verificado, se envió un nuevo enlace.' };
  }

  // WX-018: Login con JWT
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // WX-019: Verificar bloqueo
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Cuenta bloqueada. Intenta de nuevo en ${minutes} minutos.`,
      );
    }

    // TODO: Descomentar cuando SMTP esté configurado
    // if (!user.emailVerified) {
    //   throw new ForbiddenException('Debes verificar tu correo antes de iniciar sesión');
    // }

    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Tu cuenta está suspendida. Contacta al administrador.');
    }

    // WX-088: Soft-delete — usuario eliminado por admin
    if (user.status === UserStatus.BLOCKED && !user.lockedUntil) {
      throw new ForbiddenException('Tu cuenta ha sido desactivada. Contacta al administrador.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordValid) {
      // WX-019: Incrementar intentos fallidos
      const newAttempts = user.failedAttempts + 1;
      const updateData: Record<string, unknown> = { failedAttempts: newAttempts };

      if (newAttempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos
        updateData.status = UserStatus.BLOCKED;
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });

      if (newAttempts >= 5) {
        await this.audit.log({
          userId: user.id,
          action: 'ACCOUNT_LOCKED',
          entity: 'User',
          entityId: user.id,
          newValue: { reason: '5 failed attempts' },
        });
      }

      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Reset intentos fallidos y actualizar último login
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        status: user.status === UserStatus.BLOCKED ? UserStatus.ACTIVE : user.status,
        lastLoginAt: new Date(),
      },
    });

    // WX-018: Generar tokens
    const tokens = await this.generateTokens(user.id, user.email, user.role);

    // Guardar hash del refresh token (C04: nunca almacenar en texto plano)
    const tokenHash = crypto.createHash('sha256').update(tokens.refreshToken).digest('hex');
    await this.prisma.refreshToken.create({
      data: {
        token: tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 días
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  // WX-018: Refresh token
  async refreshTokens(refreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      if (stored) {
        await this.prisma.refreshToken.delete({ where: { id: stored.id } });
      }
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }

    // Rotar el refresh token
    await this.prisma.refreshToken.delete({ where: { id: stored.id } });

    const tokens = await this.generateTokens(
      stored.user.id,
      stored.user.email,
      stored.user.role,
    );

    const newHash = crypto.createHash('sha256').update(tokens.refreshToken).digest('hex');
    await this.prisma.refreshToken.create({
      data: {
        token: newHash,
        userId: stored.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return tokens;
  }

  // WX-020: Recuperación de contraseña
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // Siempre responder igual (no revelar si el correo existe)
    const message = 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';

    if (!user) return { message };

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const resetTokenExpiry = new Date(Date.now() + 30 * 60 * 1000); // 30 min

    await this.prisma.user.update({
      where: { id: user.id },
      data: { resetToken: resetTokenHash, resetTokenExpiry },
    });

    // Enviar el token original (no hasheado) en el email
    await this.notifications.sendPasswordResetEmail(user.email, resetToken, user.firstName);

    return { message };
  }

  // WX-020: Reset de contraseña
  async resetPassword(dto: ResetPasswordDto) {
    // Hashear el token recibido para comparar con el almacenado
    const tokenHash = crypto.createHash('sha256').update(dto.token).digest('hex');

    const user = await this.prisma.user.findFirst({
      where: {
        resetToken: tokenHash,
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user) {
      throw new BadRequestException('Token inválido o expirado');
    }

    this.validatePasswordPolicy(dto.newPassword);

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
        failedAttempts: 0,
        lockedUntil: null,
        status: user.status === UserStatus.BLOCKED ? UserStatus.ACTIVE : user.status,
      },
    });

    // Invalidar todos los refresh tokens
    await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });

    await this.audit.log({ userId: user.id, action: 'RESET_PASSWORD', entity: 'User', entityId: user.id });

    return { message: 'Contraseña actualizada exitosamente.' };
  }

  // Logout
  async logout(refreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await this.prisma.refreshToken.deleteMany({ where: { token: tokenHash } });
    return { message: 'Sesión cerrada.' };
  }

  // WX-021: Validar política de contraseñas
  private validatePasswordPolicy(password: string) {
    if (password.length < 8) {
      throw new BadRequestException('La contraseña debe tener al menos 8 caracteres');
    }
    if (!/[A-Z]/.test(password)) {
      throw new BadRequestException('La contraseña debe contener al menos una mayúscula');
    }
    if (!/[a-z]/.test(password)) {
      throw new BadRequestException('La contraseña debe contener al menos una minúscula');
    }
    if (!/\d/.test(password)) {
      throw new BadRequestException('La contraseña debe contener al menos un número');
    }
  }

  private async generateTokens(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_SECRET'),
        expiresIn: '15m',
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
