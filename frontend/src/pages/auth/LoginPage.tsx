import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Building2, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { useAuth } from '@/src/contexts/AuthContext';
import { isRemoteApiConfigured } from '@/src/services/api';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

const loginSchema = z.object({
  email: z.string().email('Enter a valid university email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  if (isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard'}
        replace
      />
    );
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const authenticatedUser = await login(values);
      toast.success(`Welcome back, ${authenticatedUser.fullName}`);
      navigate(
        authenticatedUser.role === 'admin'
          ? '/admin/dashboard'
          : '/student/dashboard',
        { replace: true }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.';
      setServerError(message);
      toast.error(message);
    }
  };

  const fillDemo = (role: 'student' | 'admin') => {
    setServerError(null);
    if (role === 'student') {
      setValue('email', 'aarav.sharma@university.edu', { shouldValidate: true });
      setValue('password', 'Student@123', { shouldValidate: true });
    } else {
      setValue('email', 'arthur.davies@university.edu', { shouldValidate: true });
      setValue('password', 'Admin@123', { shouldValidate: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      {/* Left Brand & Workflow Panel */}
      <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between bg-[#101828] p-12 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6] text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            ResolveIQ
          </span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-white">
            Structured hostel incident management from report to resolution.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Residents report maintenance, electrical, plumbing, and network issues in seconds. ResolveIQ analyses severity, recommends the right campus department, and tracks every stage transparently.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0" />
              <span>Automated category &amp; priority triage</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0" />
              <span>Department assignment &amp; technician routing</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#3B82F6] shrink-0" />
              <span>Verified lifecycle timeline for every resident</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          University Housing Operations Platform
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6 lg:col-span-7 lg:px-12">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#101828] text-white">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold text-[#101828]">
              ResolveIQ
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
              Sign in to ResolveIQ
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Access your resident complaint tracker or hostel operations console.
            </p>

            {serverError && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  University Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@university.edu"
                    className="pl-9"
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="pl-9 pr-10"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={isSubmitting}
                loadingText="Signing in..."
              >
                Sign In
              </Button>
            </form>

            {!isRemoteApiConfigured() && (
              <div className="mt-6 border-t border-slate-200/80 pt-5">
                <p className="text-xs font-medium text-slate-500 mb-2.5">
                  Demo workspace accounts (populates form for verification)
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo('student')}
                  >
                    Fill Student Demo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo('admin')}
                  >
                    Fill Admin Demo
                  </Button>
                </div>
              </div>
            )}

            <p className="mt-6 text-center text-sm text-slate-500">
              New resident or staff member?{' '}
              <Link
                to="/register"
                className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
