// Local copies of the adminApi.ts shapes — that module starts with
// `import "server-only"`, which breaks the client bundle even for a
// type-only import (same reason other tab files in this admin panel, e.g.
// BimbinganTabs.tsx, redefine their shapes locally instead of importing).
export type RoleSummary = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  isSystem: boolean;
  isActive: boolean;
  memberCount: number;
  moduleCount: number;
  uploadRuleCount: number;
  createdAt: string;
  updatedAt: string;
};

export type RoleModulePermission = {
  id: string;
  roleId: string;
  moduleKey: string;
  canView: boolean;
  canEdit: boolean;
};

export type RoleMember = {
  id: string;
  username: string;
  createdAt: string;
};

export type RoleDetail = RoleSummary & {
  modulePermissions: RoleModulePermission[];
  users: RoleMember[];
};

export type AdminUserSummary = {
  id: string;
  username: string;
  roleId: string | null;
  role: { id: string; name: string } | null;
  createdAt: string;
};

export type UploadRule = {
  endpointKey: string;
  name: string;
  description: string;
  method: string;
  path: string;
  moduleKey: string;
  allowedExtensions: string[];
  maxSizeKb: number;
  maxFiles: number;
  isActive: boolean;
  roles: { id: string; name: string }[];
};
