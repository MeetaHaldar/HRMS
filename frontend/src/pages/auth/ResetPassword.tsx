import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Field, Input } from "../../design-system";
import { api } from "../../lib/api";
import { errorMessage } from "../../lib/hooks";
import { useToast } from "../../design-system";
import { AuthLayout, FormAlert } from "./AuthLayout";

export const PASSWORD_HINT = "At least 8 characters, including a letter and a number.";
export const passwordProblem = (p: string) =>
  p.length < 8 ? "Password must be at least 8 characters" : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? "Password must contain a letter and a number" : "";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[a-f\d]{64}$/i.test(token.trim())) next.token = "Paste the reset code from your email";
    const p = passwordProblem(password);
    if (p) next.password = p;
    if (confirm !== password) next.confirm = "Passwords do not match";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      await api.auth.resetPassword(token.trim(), password);
      toast.success("Password updated. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout title="Choose a new password">
      {formError && <FormAlert>{formError}</FormAlert>}
      <form onSubmit={submit} noValidate className="space-y-5">
        {!params.get("token") && (
          <Field label="Reset code" error={errors.token} required>
            <Input value={token} onChange={(e) => setToken(e.target.value)} autoComplete="one-time-code" spellCheck={false} />
          </Field>
        )}
        <Field label="New password" hint={PASSWORD_HINT} error={errors.password} required>
          <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Confirm new password" error={errors.confirm} required>
          <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" loading={pending}>
          Update password
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium text-primary hover:underline focus-ring">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
