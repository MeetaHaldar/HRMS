export const ROLES = ["SUPER_ADMIN", "HR", "MANAGER", "EMPLOYEE"] as const;
export type Role = (typeof ROLES)[number];

/** Role groups used by route definitions. */
export const ALL: Role[] = ["SUPER_ADMIN", "HR", "MANAGER", "EMPLOYEE"];
export const STAFF: Role[] = ["HR", "MANAGER", "EMPLOYEE"]; // everyone inside a company
export const ADMIN: Role[] = ["HR"]; // company administrators
export const ADMIN_MANAGER: Role[] = ["HR", "MANAGER"];
export const PLATFORM: Role[] = ["SUPER_ADMIN"];
