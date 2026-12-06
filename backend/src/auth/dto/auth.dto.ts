import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { UserResponseDto } from '../../users/dto/user-response.dto';

export class LoginDto {
  @IsEmail() @MaxLength(255) email: string;
  @IsString() @MinLength(1) password: string;
}

export class RefreshTokenDto {
  @IsString() @MinLength(10) refreshToken: string;
}

export class AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthResponseDto {
  user: UserResponseDto;
  tokens: AuthTokensDto;
}
