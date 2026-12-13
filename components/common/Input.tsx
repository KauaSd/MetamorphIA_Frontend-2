"use client";

import { useState } from "react";
import { Eye, EyeOff, Search } from "lucide-react";
import { twMerge } from "tailwind-merge";

type InputProps = {
  type?: string;
  placeholder?: string;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  className?: string;
  disabled?: boolean;
  autoComplete?: string;
  inputRef?: React.Ref<HTMLInputElement>;
};

export default function Input({
  type = "text",
  placeholder,
  value,
  onChange,
  className = "",
  disabled = false,
  autoComplete,
  inputRef,
}: InputProps) {
  const [visivel, setVisivel] = useState(false);
  const isPassword = type === "password";
  const isSearch = type === "search";

  return (
    <div className="relative flex items-center w-full">
      {isSearch ? (
        <Search className="absolute left-3.5 w-5 h-5 text-secondary pointer-events-none" />
      ) : null}
      <input
        ref={inputRef}
        type={isPassword && visivel ? "text" : type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={twMerge(
          "w-full rounded-[70px] py-[0.55rem] text-sm text-secondary outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed",
          isSearch ? "bg-surface-base pl-12 pr-[0.7rem]" : "bg-sunken px-[0.7rem]",
          className,
          "focus-visible:ring-2 focus-visible:ring-primary",
          isPassword && "pr-12 [&::-ms-reveal]:hidden",
        )}
      />
      {isPassword && (
        <button
          type="button"
          aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-full text-secondary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setVisivel((atual) => !atual)}
        >
          {visivel ? <EyeOff aria-hidden size={19} /> : <Eye aria-hidden size={19} />}
        </button>
      )}
    </div>
  );
}