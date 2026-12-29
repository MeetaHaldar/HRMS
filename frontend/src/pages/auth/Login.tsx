import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button, Field, Input } from "../../design-system";
import { useAuth } from "../../lib/auth";
import { errorMessage } from "../../lib/hooks";
import { AuthLayout, FormAlert } from "./AuthLayout";
import { DemoLogin } from "./DemoLogin";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    return signIn(email, password);
  };

  const signIn = async (emailValue: string, passwordValue: string) => {
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(emailValue)) next.email = "Enter a valid email address";
    if (!passwordValue) next.password = "Enter your password";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      await login(emailValue.trim(), passwordValue);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from.startsWith("/app") ? from : "/app/dashboard", { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Use your work email to access your HR workspace.">
      {formError && <FormAlert>{formError}</FormAlert>}
      <form onSubmit={submit} noValidate className="space-y-5">
        <Field label="Email" error={errors.email} required>
          <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" error={errors.password} required>
          <Input
            type={show ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            trailing={
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                className="rounded p-2 text-fg-muted hover:text-fg focus-ring"
              >
                {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            }
          />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="rounded text-sm font-medium text-primary hover:underline focus-ring">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={pending}>
          Sign in
        </Button>
      </form>
      <DemoLogin
        disabled={pending}
        onPick={(demoEmail, demoPassword) => {
          setEmail(demoEmail);
          setPassword(demoPassword);
          void signIn(demoEmail, demoPassword);
        }}
      />
    </AuthLayout>
  );
}
