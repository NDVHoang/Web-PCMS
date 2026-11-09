import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const isValid = Types.ObjectId.isValid(value) && /^[0-9a-fA-F]{24}$/.test(value);
    if (!isValid) {
      throw new BadRequestException('Mã định danh không đúng định dạng ObjectId (24 ký tự hex)');
    }
    return value;
  }
}
