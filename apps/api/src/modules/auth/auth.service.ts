import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../infra/database/prisma.service';
import {
  DEFAULT_USER_EMAIL,
  DEFAULT_USER_NAME,
  DEFAULT_USER_PASSWORD,
} from './auth.constants';
import type { AuthResponseDto, LoginDto, RegisterDto } from './auth.dto';
import { hashPassword, verifyPassword } from './password';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureDefaultUser();
    } catch (error) {
      this.logger.warn(
        `Não foi possível garantir o usuário padrão: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const email = this.normalizeEmail(dto.email);
    this.assertCredentials(email, dto.password);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Já existe um usuário com este e-mail');
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        name: dto.name?.trim() || null,
        passwordHash: await hashPassword(dto.password),
      },
    });

    return this.toAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const email = this.normalizeEmail(dto.email);
    this.assertCredentials(email, dto.password);

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    return this.toAuthResponse(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Usuário não encontrado');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      credits: user.credits,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  async ensureDefaultUser(): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email: DEFAULT_USER_EMAIL },
    });

    if (existing) {
      return;
    }

    await this.prisma.user.create({
      data: {
        email: DEFAULT_USER_EMAIL,
        name: DEFAULT_USER_NAME,
        passwordHash: await hashPassword(DEFAULT_USER_PASSWORD),
      },
    });

    this.logger.log(
      `Usuário padrão criado: ${DEFAULT_USER_EMAIL} / ${DEFAULT_USER_PASSWORD}`,
    );
  }

  private async toAuthResponse(user: {
    id: string;
    email: string;
    name: string | null;
    credits: number;
  }): Promise<AuthResponseDto> {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        credits: user.credits,
      },
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private assertCredentials(email: string, password: string): void {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('E-mail inválido');
    }

    if (!password || password.length < 6) {
      throw new BadRequestException('A senha deve ter pelo menos 6 caracteres');
    }
  }
}
