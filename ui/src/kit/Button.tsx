import type { ButtonHTMLAttributes, Ref } from 'react';

type Variant = 'default' | 'primary' | 'selected' | 'danger';

export function Button({
  variant = 'default',
  className,
  ref,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  const modifier = variant === 'default' ? '' : ` ov-button--${variant}`;
  return <button type="button" ref={ref} {...props} className={`ov-button${modifier} ${className ?? ''}`} />;
}
