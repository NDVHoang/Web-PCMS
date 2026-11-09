import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditLogsService } from '../../modules/audit-logs/audit-logs.service';
import { AUDIT_LOG_KEY, AuditLogOptions } from '../decorators/audit-log.decorator';

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest();
    const user = request.user;

    const auditOptions = this.reflector.get<AuditLogOptions>(AUDIT_LOG_KEY, context.getHandler());

    if (!auditOptions) {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        next: async data => {
          if (!user) return;
          const ip = request.ip || request.socket.remoteAddress;
          const ua = request.headers['user-agent'];

          let targetUserId: string | undefined;
          if (auditOptions.getTargetId) {
            try {
              targetUserId = auditOptions.getTargetId(request);
            } catch (err) {
              // Ignore target extraction error
            }
          }

          // Safe extract response data for details
          const responseBody = data?.data || data || {};

          await this.auditLogsService.createLog({
            performedBy: {
              id: user.userId,
              email: user.email,
              fullName: user.fullName || 'Unknown',
            },
            action: auditOptions.action,
            targetUserId,
            result: 'SUCCESS',
            ipAddress: ip,
            userAgent: ua,
            newValue: responseBody,
            timestamp: new Date(),
          });
        },
        error: async err => {
          if (!user) return;
          const ip = request.ip || request.socket.remoteAddress;
          const ua = request.headers['user-agent'];

          let targetUserId: string | undefined;
          if (auditOptions.getTargetId) {
            try {
              targetUserId = auditOptions.getTargetId(request);
            } catch (e) {
              // Ignore
            }
          }

          await this.auditLogsService.createLog({
            performedBy: {
              id: user.userId,
              email: user.email,
              fullName: user.fullName || 'Unknown',
            },
            action: auditOptions.action,
            targetUserId,
            result: 'FAILED',
            reason: err.message || 'Operation failed',
            ipAddress: ip,
            userAgent: ua,
            timestamp: new Date(),
          });
        },
      }),
    );
  }
}
