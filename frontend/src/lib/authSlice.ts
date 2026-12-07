// Tệp này được tạo lại để giữ hàm can() dùng cho việc phân quyền trong các Component cũ (RolesList, UsersList)
export const can = (permissions: any, permissionKey: string): boolean => {
  if (!permissions) return false;
  if (Array.isArray(permissions)) {
    return permissions.some(
      (p: any) => p === permissionKey || p?.key === permissionKey
    );
  }
  return false;
};
