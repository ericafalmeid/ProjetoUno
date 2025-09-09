import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserPasswordService } from './UserPassword.service';
import { UserValidatorService } from './UserValidator.service';
import { user as UserModel } from '@prisma/client';
import { Wrapper } from '../../common/functors/wrapper.functor';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: UserPasswordService,
    private readonly userValidator: UserValidatorService,
  ) {}

  private readonly userPublicSelect = {
    id: true,
    name: true,
    email: true,
    created_at: true,
    updated_at: true,
  };

  async create(createUserDto: CreateUserDto) {
    await this.userValidator.ensureUniqueEmailAndName(
      createUserDto.email,
      createUserDto.name,
    );

    const hashedPassword = await this.passwordService.hash(
      createUserDto.password,
    );

    const newUser = await this.prisma.user.create({
      data: {
        ...createUserDto,
        password: hashedPassword,
      },
      select: this.userPublicSelect,
    });

    const userWrapper = new Wrapper(newUser);

    const userResponse = userWrapper.map((user) => ({
      message: 'User registered successfully',
      user: user,
    }));

    return userResponse.getValue();
  }

  async findByName(name: string): Promise<UserModel | null> {
    return this.prisma.user.findUnique({ where: { name } });
  }

  async findAll() {
    return this.prisma.user.findMany({
      select: this.userPublicSelect,
    });
  }

  async findOne(id: string) {
    return this.userValidator.existsOrFail(id);
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    await this.userValidator.existsOrFail(id);

    if (updateUserDto.password) {
      updateUserDto.password = await this.passwordService.hash(
        updateUserDto.password,
      );
    }

    return this.prisma.user.update({
      where: { id },
      data: updateUserDto,
      select: this.userPublicSelect,
    });
  }

  async remove(id: string) {
    await this.userValidator.existsOrFail(id);
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully' };
  }
}
