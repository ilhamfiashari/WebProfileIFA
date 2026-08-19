"use client";

import { useState } from "react";
import Input from "./InputField";
import { EyeIcon, EyeCloseIcon } from "@/icons";

interface PasswordFieldProps {
  id: string;
  name?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  required?: boolean;
  hint?: string;
}

export function PasswordField({
  id,
  name,
  value,
  onChange,
  autoComplete,
  required,
  hint,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400"
          tabIndex={-1}
        >
          {visible ? <EyeIcon className="size-5" /> : <EyeCloseIcon className="size-5" />}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  );
}
