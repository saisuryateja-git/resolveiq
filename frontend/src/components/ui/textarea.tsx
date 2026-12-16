import * as React from 'react';
import { cn } from '@/src/utils/cn';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[110px] w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
