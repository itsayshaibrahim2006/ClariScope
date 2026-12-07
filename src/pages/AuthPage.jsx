import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2, LockKeyhole } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ErrorState } from '../components/ui/States';
import Logo from '../components/ui/Logo';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, loading: checkingSession, error: sessionError, login, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requestError, setRequestError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  if (checkingSession) return <div className="p-8 text-center">Checking your session…</div>;
  if (user) return <Navigate to="/" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setRequestError(null);
    setSubmitting(true);
    try {
      await (isRegister ? register(email, password) : login(email, password));
      navigate('/', { replace: true });
    } catch (error) {
      setRequestError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-sky-50 px-4 py-10">
      <section className="card w-full max-w-md p-6 sm:p-8">
        <Link to="/" className="mb-6 inline-block" aria-label="ClariScope home"><Logo /></Link>
        <div className="mb-6 flex items-start gap-3">
          <span className="rounded-xl bg-sky-100 p-3 text-sky-700"><LockKeyhole className="h-5 w-5" /></span>
          <div>
            <h1 className="text-xl font-bold">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-1 text-sm text-navy-500">Your projects and analyses are private to your account.</p>
          </div>
        </div>

        {sessionError && <div className="mb-4"><ErrorState error={sessionError} title="Could not check your session" /></div>}
        {requestError && <div className="mb-4"><ErrorState error={requestError} title={isRegister ? 'Account could not be created' : 'Could not sign in'} /></div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="email" className="text-sm font-semibold">Email</label>
            <input id="email" className="input mt-1.5" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-semibold">Password</label>
            <input id="password" className="input mt-1.5" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 12 : 1} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} />
            {isRegister && <p className="mt-1 text-xs text-navy-500">Use at least 12 characters.</p>}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-navy-500">
          {isRegister ? 'Already have an account?' : 'New to ClariScope?'}{' '}
          <Link className="font-semibold text-sky-700 hover:underline" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  );
}
