import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImagePlus, Paperclip, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ThrowAndCatchSubmit } from '@/src/components/animations/ThrowAndCatchSubmit';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCreateComplaint } from '@/src/hooks/usePortalData';
import { Complaint, ComplaintCategory, EvidenceAttachment } from '@/src/types';
import { formatBytes } from '@/src/utils/formatters';

const MAX_DESCRIPTION_CHARS = 1000;

const submitComplaintSchema = z.object({
  title: z
    .string()
    .min(6, 'Provide a concise title (at least 6 characters)')
    .max(120, 'Title must be 120 characters or fewer'),
  description: z
    .string()
    .min(20, 'Describe the issue in at least 20 characters so technicians can prepare')
    .max(MAX_DESCRIPTION_CHARS, `Description cannot exceed ${MAX_DESCRIPTION_CHARS} characters`),
  hostelBlock: z.string().min(1, 'Select your hostel block'),
  roomNumber: z.string().min(1, 'Enter your room or corridor location'),
  manualCategory: z.string().optional(),
});

type SubmitComplaintValues = z.infer<typeof submitComplaintSchema>;

const HOSTEL_BLOCKS = [
  'Hostel Block A',
  'Hostel Block B',
  'Hostel Block C',
  'Hostel Block D',
  'Graduate Residence East',
];

const CATEGORIES: ComplaintCategory[] = [
  'Plumbing',
  'Electrical',
  'Furniture',
  'Network & Wi-Fi',
  'Housekeeping',
  'Maintenance',
  'Security',
];

export function SubmitComplaintPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createComplaint = useCreateComplaint();

  const [evidence, setEvidence] = useState<EvidenceAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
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
    formState: { errors },
  } = useForm<SubmitComplaintValues>({
    resolver: zodResolver(submitComplaintSchema),
    defaultValues: {
      title: '',
      description: '',
      hostelBlock: user?.hostelBlock || 'Hostel Block B',
      roomNumber: user?.roomNumber || '',
      manualCategory: '',
    },
  });

  const descriptionValue = watch('description') || '';

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name} exceeds the 5 MB attachment limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setEvidence((prev) => [
            ...prev.slice(0, 3),
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              url: reader.result as string,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    processFiles(e.dataTransfer.files);
  };

  const onSubmit = async (values: SubmitComplaintValues) => {
    setDraftSnapshot({
      title: values.title,
      location: `${values.hostelBlock} · Room ${values.roomNumber}`,
    });
    setConfirmedComplaint(null);
    setSubmitError(null);
    setSubmissionActive(true);

    try {
      const result = await createComplaint.mutateAsync({
        title: values.title,
        description: values.description,
        hostelBlock: values.hostelBlock,
        roomNumber: values.roomNumber,
        manualCategory: values.manualCategory
          ? (values.manualCategory as ComplaintCategory)
          : undefined,
        evidence,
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
          Submit a Hostel Complaint
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Describe the issue clearly and attach photos if helpful. ResolveIQ will classify the request and route it to operations.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-200/80"
        noValidate
      >
        {/* Section 1: Issue Summary */}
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
              placeholder="e.g., Water leakage under bathroom washbasin pipe"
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
              placeholder="Explain what is happening, when it started, and whether it affects safety, water supply, or power..."
              className="min-h-[130px]"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>
        </div>

        {/* Section 2: Location & Category */}
        <div className="p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            2. Location &amp; Classification
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="complaint-block"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Hostel / Block
              </label>
              <select
                id="complaint-block"
                {...register('hostelBlock')}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {HOSTEL_BLOCKS.map((block) => (
                  <option key={block} value={block}>
                    {block}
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
                htmlFor="complaint-room"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Room / Area
              </label>
              <Input
                id="complaint-room"
                placeholder="e.g., 204 or Corridor 2F"
                {...register('roomNumber')}
              />
              {errors.roomNumber && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.roomNumber.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="complaint-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category (optional)
              </label>
              <select
                id="complaint-category"
                {...register('manualCategory')}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Auto-detect via AI triage</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Evidence Attachment */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#101828]">
              3. Evidence Attachment (optional)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload up to 4 photos or inspection documents (max 5 MB each).
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/60'
                : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              multiple
              className="hidden"
              onChange={(e) => processFiles(e.target.files)}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#101828]">
              Click to upload or drag and drop
            </p>
            <p className="mt-1 text-xs text-slate-500">
              JPG, PNG, WEBP, or PDF up to 5 MB
            </p>
          </div>

          {evidence.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {evidence.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5"
                >
                  {file.mimeType.startsWith('image/') ? (
                    <img
                      src={file.url}
                      alt={file.name}
                      className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-md bg-white border border-slate-200 text-slate-500 shrink-0">
                      <Paperclip className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#101828]">
                      {file.name}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500">
                      {formatBytes(file.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setEvidence((prev) => prev.filter((item) => item.id !== file.id))
                    }
                    className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Submit */}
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
