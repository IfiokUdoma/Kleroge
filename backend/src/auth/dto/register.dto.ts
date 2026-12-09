import { IsEmail, IsIn, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';
import { UserRole } from '../../users/entities/user-enums';

const PWD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{10,}$/;

export class RegisterDto {
  @IsString() @MinLength(2) @MaxLength(120) fullName: string;
  @IsString() @Matches(/^\+[1-9]\d{7,14}$/, { message: 'Enter a phone number with its international country code.' }) phone: string;
  @IsEmail() @MaxLength(255) email: string;
  @IsString() @MaxLength(72) @Matches(PWD, { message: 'Password needs 10+ chars, uppercase, lowercase, number, symbol.' }) password: string;
  @IsString() @Length(2, 2) country: string;
  @IsIn([UserRole.BUYER, UserRole.SELLER], { message: 'role must be buyer or seller' }) role: UserRole.BUYER | UserRole.SELLER;
}
