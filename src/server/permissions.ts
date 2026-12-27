/**
 * The one place that says who can do what. Add a permission here before using it.
 * Administrators run the platform. They do NOT get clinical records.
 */
export const ROLES = {
  SUPER_ADMIN: "Super Administrator",
  PLATFORM_ADMIN: "Platform Administrator",
  CLINICAL_ADMIN: "Clinical Administrator",
  DOCTOR: "Doctor",
  RADIOLOGIST: "Radiologist",
  SPECIALIST_NURSE: "Specialist Nurse",
  COORDINATOR: "Patient Coordinator",
  SUPPORT: "Support Personnel",
  PATIENT: "Patient",
} as const;
export type Role = keyof typeof ROLES;
export const STAFF_ROLES = (Object.keys(ROLES) as Role[]).filter((r) => r !== "PATIENT");

export const PERMISSIONS = {
  "staff.view": "See staff accounts",
  "staff.manage": "Invite, suspend and change staff",
  "roles.assign_admin": "Give someone an administrator role",
  "practitioners.verify": "Confirm professional registration",
  "patients.list": "See patient names and account status",
  "records.view_assigned": "Open records of patients assigned to them",
  "records.write_assigned": "Add to records of patients assigned to them",
  "care.assign": "Assign clinicians to patients",
  "content.review": "Approve medical content and sources",
  "content.edit": "Edit website content",
  "messages.handle": "Answer contact messages",
  "audit.view": "Read the activity log",
  "insights.view": "See totals and trends",
} as const;
export type Permission = keyof typeof PERMISSIONS;

const CLINICIAN: Permission[] = ["records.view_assigned", "records.write_assigned"];
const GRANTS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ["staff.view", "staff.manage", "roles.assign_admin", "patients.list", "content.edit", "messages.handle", "audit.view", "insights.view"],
  PLATFORM_ADMIN: ["staff.view", "staff.manage", "patients.list", "content.edit", "messages.handle", "insights.view"],
  CLINICAL_ADMIN: ["staff.view", "practitioners.verify", "patients.list", "care.assign", "content.edit", "content.review", "audit.view", "insights.view"],
  DOCTOR: CLINICIAN,
  RADIOLOGIST: CLINICIAN,
  SPECIALIST_NURSE: CLINICIAN,
  COORDINATOR: ["patients.list", "care.assign", "messages.handle"],
  SUPPORT: ["messages.handle"],
  PATIENT: [],
};

export const permissionsOf = (role: Role): Permission[] => GRANTS[role];
export const can = (role: Role, permission: Permission) => GRANTS[role].includes(permission);
export const isClinician = (role: Role) => can(role, "records.view_assigned");
export const isStaff = (role: Role) => role !== "PATIENT";

const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "PLATFORM_ADMIN", "CLINICAL_ADMIN"];
/** Which roles `actor` may hand out or manage. Stops people raising their own access. */
export function manageableRoles(actor: Role): Role[] {
  if (!can(actor, "staff.manage")) return [];
  return can(actor, "roles.assign_admin") ? STAFF_ROLES : STAFF_ROLES.filter((r) => !ADMIN_ROLES.includes(r));
}
