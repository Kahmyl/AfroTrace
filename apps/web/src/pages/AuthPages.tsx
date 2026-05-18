import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { api, type UserRole } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";

function dashboardPath(role: UserRole) {
  if (role === "buyer") return "/buyer/orders";
  return `/${role}`;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const intendedRole = (location.state as { intendedRole?: UserRole } | null)?.intendedRole;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await api.login(email, password);
      setSession(result.accessToken, result.user);
      navigate(dashboardPath(result.user.role));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame title={intendedRole === "buyer" ? "Sign in to buy artwork" : "Sign in to AfroTrace"} subtitle="Access is routed by role so buyer, artist, and admin tools stay separate.">
      <form onSubmit={onSubmit} className="space-y-4">
        <TextField label="Email" type="email" value={email} onChange={setEmail} />
        <TextField label="Password" type="password" value={password} onChange={setPassword} />
        {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        <button disabled={submitting} className="w-full rounded-md bg-zinc-950 px-4 py-3 text-sm font-medium text-white disabled:opacity-60">
          {submitting ? "Signing in" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-zinc-600">
        New to AfroTrace?{" "}
        <Link to="/register" className="font-medium text-zinc-950 underline">
          Register
        </Link>
      </p>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>("buyer");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await api.register({ firstName, lastName, email, password, role });
      navigate("/login", { state: { intendedRole: role } });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to register.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
      <AuthFrame title="Create an account" subtitle="Choose the account type that matches how you will use AfroTrace.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="First name" value={firstName} onChange={setFirstName} />
          <TextField label="Last name" value={lastName} onChange={setLastName} />
        </div>
        <TextField label="Email" type="email" value={email} onChange={setEmail} />
        <TextField label="Password" type="password" value={password} onChange={setPassword} />
        <label className="block text-sm">
          <span className="font-medium text-zinc-800">Role</span>
          <select value={role} onChange={(event) => setRole(event.target.value as UserRole)} className="mt-2 w-full rounded-md border border-zinc-200 px-3 py-2">
            <option value="buyer">Buyer</option>
            <option value="artist">Artist</option>
          </select>
        </label>
        {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        <button disabled={submitting} className="w-full rounded-md bg-zinc-950 px-4 py-3 text-sm font-medium text-white disabled:opacity-60">
          {submitting ? "Creating account" : "Create account"}
        </button>
      </form>
    </AuthFrame>
  );
}

function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-[calc(100vh-65px)] max-w-7xl place-items-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  );
}

function TextField({ label, type = "text", value, onChange }: { label: string; type?: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-zinc-800">{label}</span>
      <input
        required
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-800"
      />
    </label>
  );
}
