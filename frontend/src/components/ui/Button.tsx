import React from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: any[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "chocolate";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-semibold font-sans text-center transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer";

    const variants = {
      primary: "bg-brand-rose text-white hover:bg-brand-roseHover",
      secondary: "bg-brand-beige text-brand-chocolate hover:bg-brand-300",
      chocolate: "bg-brand-chocolate text-white hover:bg-brand-chocolateHover",
      outline: "border-2 border-brand-chocolate bg-transparent text-brand-chocolate hover:bg-brand-chocolate hover:text-white",
      ghost: "text-brand-chocolate hover:bg-brand-100",
      danger: "bg-red-700 text-white hover:bg-red-800",
    };

    const sizes = {
      sm: "min-h-[40px] px-4 py-1.5 text-sm rounded-md whitespace-nowrap",
      md: "min-h-[46px] px-5 py-2 text-sm rounded-md",
      lg: "min-h-[54px] px-7 py-2.5 text-base rounded-md",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && (
          <svg
            className="mr-2.5 h-4 w-4 animate-spin text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            ></path>
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
