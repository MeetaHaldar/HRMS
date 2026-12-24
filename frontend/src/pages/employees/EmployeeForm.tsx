import { useState } from "react";
import { Button, Checkbox, Field, Input, Modal, Select, Textarea, useToast } from "../../design-system";
import { api, type Employee, type EmployeeInput } from "../../lib/api";
import { fullName, toDateInput } from "../../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../../lib/hooks";
import { PASSWORD_HINT, passwordProblem } from "../auth/ResetPassword";

type FormState = Record<
  "code" | "firstName" | "lastName" | "email" | "phone" | "gender" | "dateOfBirth" | "joinDate" | "address" | "departmentId" | "designationId" | "managerId" | "salaryTemplateId" | "status" | "password" | "role",
  string
>;

const fromEmployee = (e?: Employee): FormState => ({
  code: e?.code ?? "",
  firstName: e?.firstName ?? "",
  lastName: e?.lastName ?? "",
  email: e?.email ?? "",
  phone: e?.phone ?? "",
  gender: e?.gender ?? "",
  dateOfBirth: toDateInput(e?.dateOfBirth),
  joinDate: toDateInput(e?.joinDate),
  address: e?.address ?? "",
  departmentId: e?.departmentId?.id ?? "",
  designationId: e?.designationId?.id ?? "",
  managerId: e?.managerId?.id ?? "",
  salaryTemplateId: e?.salaryTemplateId?.id ?? "",
  status: e?.status ?? "ACTIVE",
  password: "",
  role: "EMPLOYEE",
});

/** Create or edit an employee (HR only). */
export function EmployeeFormModal({ open, onClose, employee, onSaved }: { open: boolean; onClose: () => void; employee?: Employee; onSaved: (e: Employee) => void }) {
  const toast = useToast();
  const [f, setF] = useState<FormState>(() => fromEmployee(employee));
  const [createLogin, setCreateLogin] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const refs = useAsync(
    () =>
      Promise.all([
        api.departments.list({ pageSize: 100, sortBy: "name", sortOrder: "asc" }),
        api.designations.list({ pageSize: 100, sortBy: "name", sortOrder: "asc" }),
        api.employees.list({ pageSize: 100, sortBy: "firstName", sortOrder: "asc", status: "ACTIVE" }),
        api.salary.templates({ pageSize: 100, sortBy: "name", sortOrder: "asc" }),
      ]),
    [open],
  );
  const [deps, desigs, emps, templates] = refs.data ?? [];

  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const validate = () => {
    const e: Record<string, string> = {};
    if (!f.code.trim()) e.code = "Employee code is required";
    if (!f.firstName.trim()) e.firstName = "First name is required";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    if (!f.joinDate) e.joinDate = "Join date is required";
    if (f.phone && !/^\+?[\d\s-]{7,20}$/.test(f.phone)) e.phone = "Enter a valid phone number";
    if (!employee && createLogin) {
      const p = passwordProblem(f.password);
      if (p) e.password = p;
    }
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const nul = (v: string) => (v ? v : null);
    const body: EmployeeInput = {
      code: f.code.trim(),
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      email: f.email.trim(),
      phone: nul(f.phone.trim()),
      gender: (nul(f.gender) as EmployeeInput["gender"]) ?? null,
      dateOfBirth: nul(f.dateOfBirth),
      joinDate: f.joinDate,
      address: nul(f.address.trim()),
      departmentId: nul(f.departmentId),
      designationId: nul(f.designationId),
      managerId: nul(f.managerId),
      salaryTemplateId: nul(f.salaryTemplateId),
      status: f.status as "ACTIVE" | "INACTIVE",
    };
    if (!employee && createLogin) body.account = { password: f.password, role: f.role as "EMPLOYEE" | "MANAGER" | "HR" };
    setPending(true);
    try {
      const saved = employee ? await api.employees.update(employee.id, body) : await api.employees.create(body);
      toast.success(employee ? "Employee updated" : "Employee created");
      onSaved(saved);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const opt = <T extends { id: string; name: string }>(xs?: T[]) => (xs ?? []).map((x) => ({ value: x.id, label: x.name }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={employee ? `Edit ${fullName(employee)}` : "Add employee"}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            {employee ? "Save changes" : "Create employee"}
          </Button>
        </>
      }
    >
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-fg">Personal details</legend>
        <Field label="Employee code" error={errors.code} required>
          <Input value={f.code} onChange={set("code")} autoComplete="off" />
        </Field>
        <Field label="Work email" error={errors.email} required>
          <Input type="email" value={f.email} onChange={set("email")} autoComplete="off" />
        </Field>
        <Field label="First name" error={errors.firstName} required>
          <Input value={f.firstName} onChange={set("firstName")} autoComplete="off" />
        </Field>
        <Field label="Last name" error={errors.lastName}>
          <Input value={f.lastName} onChange={set("lastName")} autoComplete="off" />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <Input type="tel" value={f.phone} onChange={set("phone")} autoComplete="off" />
        </Field>
        <Field label="Gender" error={errors.gender}>
          <Select value={f.gender} onChange={set("gender")} placeholder="Prefer not to say" options={[{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }, { value: "OTHER", label: "Other" }]} />
        </Field>
        <Field label="Date of birth" error={errors.dateOfBirth}>
          <Input type="date" value={f.dateOfBirth} onChange={set("dateOfBirth")} />
        </Field>
        <Field label="Join date" error={errors.joinDate} required>
          <Input type="date" value={f.joinDate} onChange={set("joinDate")} />
        </Field>
        <Field label="Address" error={errors.address} className="sm:col-span-2">
          <Textarea value={f.address} onChange={set("address")} rows={2} />
        </Field>
      </fieldset>

      <fieldset className="mt-6 grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-fg">Job</legend>
        <Field label="Department" error={errors.departmentId}>
          <Select value={f.departmentId} onChange={set("departmentId")} placeholder="None" options={opt(deps?.data)} />
        </Field>
        <Field label="Designation" error={errors.designationId}>
          <Select value={f.designationId} onChange={set("designationId")} placeholder="None" options={opt(desigs?.data)} />
        </Field>
        <Field label="Reports to" error={errors.managerId}>
          <Select
            value={f.managerId}
            onChange={set("managerId")}
            placeholder="No manager"
            options={(emps?.data ?? []).filter((x) => x.id !== employee?.id).map((x) => ({ value: x.id, label: `${fullName(x)} (${x.code})` }))}
          />
        </Field>
        <Field label="Salary template" error={errors.salaryTemplateId}>
          <Select value={f.salaryTemplateId} onChange={set("salaryTemplateId")} placeholder="Not assigned" options={opt(templates?.data)} />
        </Field>
        <Field label="Status" error={errors.status}>
          <Select value={f.status} onChange={set("status")} options={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }]} />
        </Field>
      </fieldset>

      {!employee && (
        <fieldset className="mt-6 space-y-4">
          <legend className="mb-2 text-sm font-semibold text-fg">Sign-in account</legend>
          <Checkbox label="Create a sign-in account for this employee" checked={createLogin} onChange={(e) => setCreateLogin(e.target.checked)} />
          {createLogin && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Temporary password" hint={PASSWORD_HINT} error={errors.password} required>
                <Input type="password" value={f.password} onChange={set("password")} autoComplete="new-password" />
              </Field>
              <Field label="Access role">
                <Select value={f.role} onChange={set("role")} options={[{ value: "EMPLOYEE", label: "Employee" }, { value: "MANAGER", label: "Manager" }, { value: "HR", label: "HR admin" }]} />
              </Field>
            </div>
          )}
        </fieldset>
      )}
    </Modal>
  );
}
