import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Button, Card, CardBody, CardHeader, ErrorState, Field, Input, PageHeader, SkeletonBlock, StatusBadge, Textarea, useToast } from "../design-system";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate, fullName } from "../lib/format";
import { errorMessage, fieldErrors, useAsync } from "../lib/hooks";
import { Detail } from "./employees/EmployeeProfile";

export default function Profile() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const me = useAsync(() => api.employees.me(), []);
  const [f, setF] = useState({ phone: "", address: "", photoUrl: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (me.data) setF({ phone: me.data.phone ?? "", address: me.data.address ?? "", photoUrl: me.data.photoUrl ?? "" });
  }, [me.data]);

  if (me.error) return <ErrorState error={me.error} onRetry={me.reload} />;
  const e = me.data;
  if (!e) return <SkeletonBlock lines={6} label="Loading profile" />;

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const er: Record<string, string> = {};
    if (f.phone && !/^\+?[\d\s-]{7,20}$/.test(f.phone)) er.phone = "Enter a valid phone number";
    if (f.photoUrl && !/^https?:\/\/\S+$/i.test(f.photoUrl)) er.photoUrl = "Enter a link starting with http:// or https://";
    setErrors(er);
    if (Object.keys(er).length) return;
    setPending(true);
    try {
      me.setData(await api.employees.updateMe({ phone: f.phone.trim() || null, address: f.address.trim() || null, photoUrl: f.photoUrl.trim() || null }));
      await refreshUser();
      toast.success("Profile updated");
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="about">
          <CardHeader id="about" title="About me" description="Contact HR to change your job details." />
          <CardBody>
            <div className="mb-6 flex items-center gap-4">
              <Avatar name={fullName(e)} src={e.photoUrl} size="lg" />
              <div>
                <p className="text-lg font-semibold text-fg">{fullName(e)}</p>
                <p className="text-sm text-fg-muted">
                  {e.designationId?.name ?? "—"} · {e.departmentId?.name ?? "—"}
                </p>
                <StatusBadge status={e.status} />
              </div>
            </div>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Detail label="Employee code">{e.code}</Detail>
              <Detail label="Email">{e.email}</Detail>
              <Detail label="Join date">{formatDate(e.joinDate)}</Detail>
              <Detail label="Date of birth">{e.dateOfBirth && formatDate(e.dateOfBirth, { day: "numeric", month: "long" })}</Detail>
              <Detail label="Reports to">
                {e.managerId && (
                  <Link to={`/app/employees/${e.managerId.id}`} className="rounded text-primary hover:underline focus-ring">
                    {fullName(e.managerId)}
                  </Link>
                )}
              </Detail>
            </dl>
          </CardBody>
        </Card>
        <Card aria-labelledby="contact">
          <CardHeader id="contact" title="Contact details" />
          <CardBody>
            <form onSubmit={save} noValidate className="space-y-4">
              <Field label="Phone" error={errors.phone}>
                <Input type="tel" autoComplete="tel" value={f.phone} onChange={(ev) => setF({ ...f, phone: ev.target.value })} />
              </Field>
              <Field label="Address" error={errors.address}>
                <Textarea autoComplete="street-address" value={f.address} onChange={(ev) => setF({ ...f, address: ev.target.value })} />
              </Field>
              <Field label="Photo link" hint="Link to a square image" error={errors.photoUrl}>
                <Input type="url" value={f.photoUrl} onChange={(ev) => setF({ ...f, photoUrl: ev.target.value })} />
              </Field>
              <Button type="submit" loading={pending}>
                Save
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
