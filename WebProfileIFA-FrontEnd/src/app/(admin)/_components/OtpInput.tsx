"use client";

import { useEffect, useRef } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from "react";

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
 * A 6-box one-time-code input. Each box lights up in the active theme's
 * brand color as soon as it holds a digit, so the whole code visibly fills
 * in as the user types instead of sitting in one flat text field.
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
    // Typing into a box, or a paste landing in one box: merge it in and
    // move focus to right after what was just filled.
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
            className={[
              "h-12 w-10 rounded-lg border text-center text-lg font-semibold shadow-theme-xs transition-colors duration-150 sm:h-14 sm:w-12",
              "focus:outline-hidden focus:ring-3",
              disabled
                ? "cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-500"
                : error
                  ? "border-error-500 bg-error-50 text-error-600 focus:border-error-500 focus:ring-error-500/10 dark:border-error-500 dark:bg-error-500/10 dark:text-error-400"
                  : filled
                    ? "border-brand-500 bg-brand-50 text-brand-700 focus:border-brand-500 focus:ring-brand-500/10 dark:border-brand-400 dark:bg-brand-500/10 dark:text-brand-300"
                    : "border-gray-300 bg-transparent text-gray-800 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800",
            ].join(" ")}
          />
        );
      })}
    </div>
  );
}
