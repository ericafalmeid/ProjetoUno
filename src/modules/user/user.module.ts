import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { PrismaService } from './../../database/prisma.service';
import { UserPasswordService } from './UserPassword.service';
import { UserValidatorService } from './UserValidator.service';

@Module({
  controllers: [UserController],
  providers: [
    UserService,
    PrismaService,
    UserPasswordService,
    UserValidatorService,
  ],
  exports: [UserService],
})
export class UserModule {}
