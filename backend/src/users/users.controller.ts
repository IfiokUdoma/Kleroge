import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { BadRequestException, Body, Controller, Get, Header, HttpCode, Patch, Put, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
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
  @Get('me/photo')
  @Header('Cache-Control', 'private, no-store')
  async getPhoto(@CurrentUser() user: { id: string }, @Res() response: Response) {
    const photo = await this.usersService.getProfilePhoto(user.id);
    response.type(photo.type).send(photo.body);
  }

  @Put('me/photo')
  @HttpCode(204)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  async savePhoto(@CurrentUser() user: { id: string }, @UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer?.length) throw new BadRequestException('Choose an image to upload.');
    await this.usersService.saveProfilePhoto(user.id, file);
  }

  @Patch('me')
  async updateMe(@CurrentUser() u: { id: string }, @Body() dto: UpdateProfileDto): Promise<UserResponseDto> {
    return UserResponseDto.fromEntity(await this.usersService.updateProfile(u.id, dto));
  }
}
