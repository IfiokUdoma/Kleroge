'use client';
import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { clsx } from 'clsx';
interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> { label: string; error?: string; hint?: string; }
export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(({ label, error, hint, id, className, type, ...props }, ref) => {
  const [visible, setVisible] = React.useState(false);
  const isPassword = type === 'password';
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1">
      <label className="label" htmlFor={inputId}>{label}{props.required && <span className="text-red-500 ml-0.5">*</span>}</label>
      <div className="relative">
        <input {...props} id={inputId} ref={ref} type={isPassword && visible ? 'text' : type}
          className={clsx('input-field', isPassword && 'pr-12', error && 'input-error', className)} />
        {isPassword && (
          <button type="button" className="absolute inset-y-0 right-0 px-3 text-stone-600"
            aria-label={visible ? 'Hide password' : 'Show password'} aria-controls={inputId}
            onClick={() => setVisible(value => !value)}>
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
      {hint && !error && <p className="text-xs text-stone-400 mt-0.5">{hint}</p>}
      {error && <p className="text-xs text-red-600 mt-0.5">{error}</p>}
    </div>
  );
});
FormField.displayName = 'FormField';
