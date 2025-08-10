import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  ParseIntPipe,
  NotFoundException,
} from '@nestjs/common';
import { UserMatchService } from './userMatch.service';
import { CreateUserMatchDto } from '../user_match/dto/createUserMath.dto';
import { UserMatch } from './userMatch.model';

@Controller('user-match')
export class UserMatchController {
  constructor(private readonly userMatchService: UserMatchService) {}

  @Post('create')
  async create(
    @Body() createUserMatchDto: CreateUserMatchDto,
  ): Promise<UserMatch> {
    return this.userMatchService.createUserMatch(createUserMatchDto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<UserMatch> {
    const userMatch = await this.userMatchService.getUserMatchById(id);
    if (!userMatch) {
      throw new NotFoundException('User match not found');
    }
    return userMatch;
  }
}
