"use client";

import { useEffect, useRef } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from "react";
import { cn } from "../../_lib/utils";

type Props = {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Bump to move focus back to the first box, e.g. after a rejected code. */
  focusKey?: number;
  id?: string;
  "aria-label": string;
};

/**
 * A 6-box one-time-code input. Each box picks up the site's primary color
 * the moment it holds a digit, so the code visibly fills in as the user
 * types instead of sitting in one flat text field.
 */
export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  error = false,
  disabled = false,
  autoFocus = false,
  focusKey = 0,
  id = "otp",
  "aria-label": ariaLabel,
}: Props) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  useEffect(() => {
    if (autoFocus || focusKey > 0) inputsRef.current[0]?.focus();
  }, [autoFocus, focusKey]);

  const commit = (next: string) => {
    const clipped = next.replace(/\D/g, "").slice(0, length);
    onChange(clipped);
    if (clipped.length === length) onComplete?.(clipped);
  };

  const handleChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value.replace(/\D/g, "");
    if (!raw) {
      commit(value.slice(0, index) + value.slice(index + 1));
      return;
    }
    const merged = (value.slice(0, index) + raw + value.slice(index + 1)).slice(0, length);
    commit(merged);
    const nextIndex = Math.min(index + raw.length, length - 1);
    inputsRef.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
      commit(value.slice(0, index - 1) + value.slice(index));
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputsRef.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    commit(event.clipboardData.getData("text"));
    inputsRef.current[Math.min(value.length, length - 1)]?.focus();
  };

  return (
    <div
      className="flex justify-center gap-2 sm:gap-3"
      role="group"
      aria-label={ariaLabel}
      onPaste={handlePaste}
    >
      {digits.map((digit, index) => {
        const filled = digit !== "";
        return (
          <input
            key={index}
            ref={(node) => {
              inputsRef.current[index] = node;
            }}
            id={index === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]*"
            maxLength={1}
            value={digit}
            disabled={disabled}
            onChange={handleChange(index)}
            onKeyDown={handleKeyDown(index)}
            aria-label={`${ariaLabel} ${index + 1}`}
            className={cn(
              "h-12 w-10 rounded-md border text-center text-lg font-semibold ring-offset-background transition-colors duration-150 sm:h-14 sm:w-12",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              disabled && "cursor-not-allowed border-input bg-muted text-muted-foreground",
              !disabled &&
                error &&
                "border-destructive bg-destructive/10 text-destructive focus-visible:ring-destructive",
              !disabled &&
                !error &&
                filled &&
                "border-primary bg-primary/10 text-primary",
              !disabled &&
                !error &&
                !filled &&
                "border-input bg-background text-foreground",
            )}
          />
        );
      })}
    </div>
  );
}
