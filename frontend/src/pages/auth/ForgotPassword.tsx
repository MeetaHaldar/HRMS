import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, Field, Input } from "../../design-system";
import { api } from "../../lib/api";
import { errorMessage } from "../../lib/hooks";
import { AuthLayout, FormAlert } from "./AuthLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address");
    setError("");
    setPending(true);
    try {
      setDone((await api.auth.forgotPassword(email.trim())).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="We will send a reset link to your work email.">
      {done ? (
        <>
          <FormAlert tone="success">{done}</FormAlert>
          <p className="text-sm text-fg-muted">
            Have a reset code?{" "}
            <Link to="/reset-password" className="font-medium text-primary hover:underline focus-ring">
              Set a new password
            </Link>
          </p>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <Field label="Email" error={error} required>
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" loading={pending}>
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium text-primary hover:underline focus-ring">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
