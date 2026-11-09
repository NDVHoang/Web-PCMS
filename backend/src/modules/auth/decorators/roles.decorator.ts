import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../users/schemas/user.schema';

export const ROLES_KEY = 'roles';
// Decorator cho phép truyền vào một mảng các UserRole hợp lệ
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
