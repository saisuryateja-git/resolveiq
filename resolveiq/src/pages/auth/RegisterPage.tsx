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

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid university email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    role: z.enum(['student', 'admin']),
    hostelBlock: z.string().optional(),
    roomNumber: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'student') {
      if (!data.hostelBlock?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Select your hostel block',
          path: ['hostelBlock'],
        });
      }
      if (!data.roomNumber?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Enter your room number',
          path: ['roomNumber'],
        });
      }
    }
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

const HOSTEL_BLOCKS = [
  'Hostel Block A',
  'Hostel Block B',
  'Hostel Block C',
  'Hostel Block D',
  'Graduate Residence East',
];

export function RegisterPage() {
  const { register: registerAccount, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      role: 'student',
      hostelBlock: 'Hostel Block B',
      roomNumber: '',
    },
  });

  const selectedRole = watch('role');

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
            Create your university housing account.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Register as a hostel resident to submit and track maintenance requests, or sign up as an administrator to manage campus incidents and departmental assignments.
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
              Create account
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Select your role and enter your university details.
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
              {/* Role Segmented Switch */}
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Account Role
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setValue('role', 'student')}
                    className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                      selectedRole === 'student'
                        ? 'bg-white text-[#101828] shadow-xs'
                        : 'text-slate-600 hover:text-[#101828]'
                    }`}
                  >
                    Student Resident
                  </button>
                  <button
                    type="button"
                    onClick={() => setValue('role', 'admin')}
                    className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                      selectedRole === 'admin'
                        ? 'bg-white text-[#101828] shadow-xs'
                        : 'text-slate-600 hover:text-[#101828]'
                    }`}
                  >
                    Hostel Administrator
                  </button>
                </div>
              </div>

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
                    placeholder="e.g., Rohan Deshmukh"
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
                    placeholder="name@university.edu"
                    className="pl-9"
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              {selectedRole === 'student' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-block"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Hostel Block
                    </label>
                    <select
                      id="reg-block"
                      {...register('hostelBlock')}
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      {HOSTEL_BLOCKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    {errors.hostelBlock && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.hostelBlock.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="reg-room"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Room Number
                    </label>
                    <Input
                      id="reg-room"
                      placeholder="e.g., 204"
                      {...register('roomNumber')}
                    />
                    {errors.roomNumber && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.roomNumber.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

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
                    placeholder="Minimum 6 characters"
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
