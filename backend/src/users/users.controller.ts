import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserResponseDto } from './dto/user-response.dto';

@ApiTags('users') @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get('me')
  async getMe(@CurrentUser() u: { id: string }): Promise<UserResponseDto> {
    return UserResponseDto.fromEntity((await this.usersService.findByIdOrNull(u.id))!);
  }
  @Patch('me')
  async updateMe(@CurrentUser() u: { id: string }, @Body() dto: UpdateProfileDto): Promise<UserResponseDto> {
    return UserResponseDto.fromEntity(await this.usersService.updateProfile(u.id, dto));
  }
}
