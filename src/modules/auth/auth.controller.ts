import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokenBlocklistService } from './blocklist/token-blocklist.service';
import { Request } from 'express';

@Controller('api')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tokenBlocklistService: TokenBlocklistService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    const user = await this.authService.validateUser(
      loginDto.name,
      loginDto.password,
    );

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.authService.login(user);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  logout(@Req() req: Request) {
    const token = req.headers.authorization?.split(' ')[1];

    if (token) {
      this.tokenBlocklistService.addToBlocklist(token);
    }

    return { message: 'User logged out successfully' };
  }
}
