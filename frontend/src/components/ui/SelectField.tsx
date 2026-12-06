import React from 'react';
import { clsx } from 'clsx';
interface Option { value: string; label: string; }
interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> { label: string; options: Option[]; error?: string; placeholder?: string; }
export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(({ label, options, error, placeholder, id, className, ...props }, ref) => {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1">
      <label className="label" htmlFor={inputId}>{label}{props.required && <span className="text-red-500 ml-0.5">*</span>}</label>
      <select id={inputId} ref={ref} className={clsx('input-field appearance-none bg-white', error && 'input-error', className)} {...props}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="text-xs text-red-600 mt-0.5">{error}</p>}
    </div>
  );
});
SelectField.displayName = 'SelectField';
