import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Building2, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { useAuth } from '@/src/contexts/AuthContext';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Enter your full name')
    .max(120, 'Name must be 120 characters or fewer'),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be 72 characters or fewer'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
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

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const createdUser = await registerAccount(values);
      toast.success('Account created successfully');
      navigate(
        createdUser.role === 'admin' ? '/admin/dashboard' : '/student/dashboard',
        { replace: true }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to register account.';
      setServerError(message);
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between bg-[#101828] p-12 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6] text-white">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            ResolveIQ
          </span>
        </div>

        <div className="max-w-md space-y-5">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-white">
            Create your campus resident account.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Register as a student resident to submit and track hostel or campus complaints with automated AI triage and transparent incident updates.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          University Housing Operations Platform
        </p>
      </div>

      <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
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
              Create student account
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Self-registration creates a student resident account. Administrator accounts are provisioned by campus operations.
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
                  htmlFor="reg-fullname"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="reg-fullname"
                    placeholder="e.g., Asha Rao"
                    className="pl-9"
                    {...register('fullName')}
                  />
                </div>
                {errors.fullName && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-email"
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
                    id="reg-email"
                    type="email"
                    placeholder="student@resolveiq.com"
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
                  htmlFor="reg-password"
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
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimum 8 characters"
                    className="pl-9 pr-10"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={isSubmitting}
                loadingText="Creating account..."
              >
                Create Account
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
