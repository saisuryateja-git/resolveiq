import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Cpu, MapPin, Send } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ThrowAndCatchSubmit } from '@/src/components/animations/ThrowAndCatchSubmit';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { useCreateComplaint } from '@/src/hooks/usePortalData';
import { Complaint } from '@/src/types';

const MAX_TITLE_CHARS = 150;
const MAX_DESCRIPTION_CHARS = 5000;
const MAX_LOCATION_CHARS = 200;

const submitComplaintSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Provide a concise title')
    .max(MAX_TITLE_CHARS, `Title must be ${MAX_TITLE_CHARS} characters or fewer`),
  description: z
    .string()
    .trim()
    .min(1, 'Describe the issue so AI triage and technicians can act')
    .max(
      MAX_DESCRIPTION_CHARS,
      `Description cannot exceed ${MAX_DESCRIPTION_CHARS} characters`
    ),
  location: z
    .string()
    .trim()
    .min(1, 'Enter the campus or hostel location')
    .max(
      MAX_LOCATION_CHARS,
      `Location must be ${MAX_LOCATION_CHARS} characters or fewer`
    ),
});

type SubmitComplaintValues = z.infer<typeof submitComplaintSchema>;

const QUICK_LOCATIONS = [
  'Hostel Block A',
  'Hostel Block B',
  'Hostel Block C',
  'Academic Block 1',
  'Central Library',
];

export function SubmitComplaintPage() {
  const navigate = useNavigate();
  const createComplaint = useCreateComplaint();

  const [submissionActive, setSubmissionActive] = useState(false);
  const [confirmedComplaint, setConfirmedComplaint] = useState<Complaint | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draftSnapshot, setDraftSnapshot] = useState({
    title: '',
    location: '',
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SubmitComplaintValues>({
    resolver: zodResolver(submitComplaintSchema),
    defaultValues: {
      title: '',
      description: '',
      location: '',
    },
  });

  const descriptionValue = watch('description') || '';

  const onSubmit = async (values: SubmitComplaintValues) => {
    setDraftSnapshot({
      title: values.title,
      location: values.location,
    });
    setConfirmedComplaint(null);
    setSubmitError(null);
    setSubmissionActive(true);

    try {
      const result = await createComplaint.mutateAsync({
        title: values.title,
        description: values.description,
        location: values.location,
      });
      setConfirmedComplaint(result);
      toast.success(`Complaint ${result.referenceCode} logged`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to submit complaint. Please try again.';
      setSubmitError(message);
      toast.error(message);
    }
  };

  if (submissionActive) {
    return (
      <AnimatedPage className="py-4">
        <ThrowAndCatchSubmit
          draftTitle={draftSnapshot.title}
          draftLocation={draftSnapshot.location}
          isSubmitting={createComplaint.isPending}
          confirmedComplaint={confirmedComplaint}
          errorMessage={submitError}
          onTrackComplaint={(id) => navigate(`/student/complaints/${id}`)}
          onBackToDashboard={() => navigate('/student/dashboard')}
          onRetry={() => {
            setSubmissionActive(false);
            setSubmitError(null);
          }}
        />
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Submit a Campus Complaint
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Describe the issue and location. ResolveIQ automatically classifies category, severity, and routing via AI triage.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-200/80"
        noValidate
      >
        <div className="p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            1. Issue Summary
          </h2>

          <div>
            <label
              htmlFor="complaint-title"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Complaint Title
            </label>
            <Input
              id="complaint-title"
              placeholder="e.g., No water supply in Hostel Block B"
              {...register('title')}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="complaint-description"
                className="block text-xs font-medium text-slate-700"
              >
                Detailed Description
              </label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  descriptionValue.length > MAX_DESCRIPTION_CHARS * 0.9
                    ? 'text-amber-600'
                    : 'text-slate-400'
                }`}
              >
                {descriptionValue.length} / {MAX_DESCRIPTION_CHARS}
              </span>
            </div>
            <Textarea
              id="complaint-description"
              placeholder="Explain what is happening, how many residents are affected, and when it started..."
              className="min-h-[140px]"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>
        </div>

        <div className="p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            2. Location &amp; Automated AI Triage
          </h2>

          <div>
            <label
              htmlFor="complaint-location"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Location (Hostel / Room / Campus Area)
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="complaint-location"
                placeholder="e.g., Hostel Block B, 2nd Floor Washroom"
                className="pl-9"
                {...register('location')}
              />
            </div>
            {errors.location && (
              <p className="mt-1 text-xs text-red-600">{errors.location.message}</p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Quick select:</span>
              {QUICK_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setValue('location', loc, { shouldValidate: true })}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-[#101828] cursor-pointer"
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/50 px-3.5 py-3 text-xs text-blue-900">
            <Cpu className="mt-0.5 h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span>
              Category, priority, and responsible department are automatically classified on submission with guardrailed autonomy.
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 bg-slate-50/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between rounded-b-xl">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/student/dashboard')}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="lg">
            <Send className="h-4 w-4" aria-hidden="true" />
            Submit Complaint
          </Button>
        </div>
      </form>
    </AnimatedPage>
  );
}
