import {
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  ExecutionContext,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * Global Exception Filter
 * Chuẩn hóa response lỗi cho tất cả HTTP exceptions theo contract Swagger
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ExecutionContext) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'Có lỗi xảy ra trên hệ thống';
    let details: any = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resObj = exception.getResponse() as any;

      if (typeof resObj === 'string') {
        message = resObj;
      } else if (resObj && typeof resObj === 'object') {
        code = resObj.code || resObj.error || 'BAD_REQUEST';
        message = resObj.message || 'Yêu cầu không hợp lệ';
        details = resObj.details || null;

        // Xử lý lỗi validation từ ValidationPipe
        if (Array.isArray(resObj.message)) {
          code = 'VALIDATION_ERROR';
          message = 'Dữ liệu đầu vào không hợp lệ';
          details = resObj.message.map((msg: any) => {
            let field = 'unknown';
            let constraint = 'validation';
            if (typeof msg === 'string') {
              const firstWord = msg.split(' ')[0];
              field = firstWord.replace(/[^a-zA-Z]/g, '') || 'field';
              constraint = msg.includes('email') ? 'isEmail' : 'validation';
            }
            return {
              field,
              constraint,
              message: msg,
            };
          });
        }
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Ghi đè mã lỗi mặc định nếu chưa được set chi tiết
    if (status === HttpStatus.UNAUTHORIZED) {
      if (code === 'INTERNAL_SERVER_ERROR' || code === 'BAD_REQUEST') {
        code = 'UNAUTHORIZED';
      }
    } else if (status === HttpStatus.FORBIDDEN && code === 'INTERNAL_SERVER_ERROR') {
      code = 'FORBIDDEN';
      message = 'Bạn không có quyền thực hiện thao tác này';
    } else if (status === HttpStatus.NOT_FOUND && code === 'INTERNAL_SERVER_ERROR') {
      code = 'NOT_FOUND';
      message = 'Không tìm thấy tài nguyên yêu cầu';
    }

    const errors = Array.isArray(details)
      ? details.map((d: any) => ({
          field: d.field || 'unknown',
          reason: d.message || 'Lỗi dữ liệu',
        }))
      : [];

    const errorResponse = {
      statusCode: status,
      message,
      errors,
    };

    response.status(status).json(errorResponse);
  }
}
