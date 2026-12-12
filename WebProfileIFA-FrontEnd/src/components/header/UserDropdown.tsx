"use client";

import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { DropdownItem } from "@/components/ui/dropdown/DropdownItem";
import { useT } from "@/i18n/client";
import Image from "next/image";
import { useState } from "react";

export default function UserDropdown({ username }: { username: string }) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (!window.confirm(t("Sign out of the admin panel?"))) return;

    setLoggingOut(true);
    await fetch("/api/admin/logout", { method: "POST" });
    // A full page load, not router.replace + router.refresh: it renders the
    // destination once instead of twice, and it throws away this tab's whole
    // in-memory app — including the client router cache still holding admin
    // pages — so pressing Back can't redisplay admin data after signing out.
    // replace() also drops the admin page from session history.
    window.location.replace("/");
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="dropdown-toggle flex items-center gap-2 text-gray-700 dark:text-gray-400"
      >
        <Image
          src="/images/ilham.JPG"
          alt={username}
          width={36}
          height={36}
          className="h-9 w-9 rounded-full object-cover"
        />
        <span className="hidden text-sm font-medium sm:block">{username}</span>
        <svg
          className={`hidden sm:block transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M4.3125 8.65625L10 14.3437L15.6875 8.65625"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <Dropdown isOpen={isOpen} onClose={() => setIsOpen(false)} className="left-auto! right-4 w-48 p-2 sm:right-0!">
        <div className="border-b border-gray-100 px-3 py-2 dark:border-gray-800">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">{username}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("Signed in")}</p>
        </div>
        <ul className="flex flex-col gap-1 pt-2">
          <li>
            <DropdownItem
              tag="a"
              href="/admin-ifa/settings"
              onItemClick={() => setIsOpen(false)}
              baseClassName="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
            >
              {t("Settings")}
            </DropdownItem>
          </li>
          <li>
            <DropdownItem
              onClick={handleLogout}
              baseClassName="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
              className={loggingOut ? "pointer-events-none opacity-60" : ""}
            >
              {loggingOut ? t("Signing out…") : t("Sign out")}
            </DropdownItem>
          </li>
        </ul>
      </Dropdown>
    </div>
  );
}
