"use client";

import { useEffect, useState } from "react";

import { Icons } from "./icons";
import { useTheme } from "./theme-provider";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useT } from "@/i18n/client";

const THEME_ICON = {
  light: Icons.sun,
  dark: Icons.moon,
  retro: Icons.retro,
  cyberpunk: Icons.cyberpunk,
  paper: Icons.paper,
  aurora: Icons.aurora,
  synthwave: Icons.synthwave,
} as const;

export function ModeToggle() {
  const t = useT();
  const { setTheme, theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const ActiveIcon = mounted
    ? (THEME_ICON[theme as keyof typeof THEME_ICON] ?? Icons.laptop)
    : Icons.laptop;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 px-0">
          <ActiveIcon className="h-[1.2rem] w-[1.2rem]" />
          <span className="sr-only">{t("Toggle theme")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Icons.sun className="mr-2 h-4 w-4" />
          <span>{t("Light")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Icons.moon className="mr-2 h-4 w-4" />
          <span>{t("Dark")}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme("retro")}>
          <Icons.retro className="mr-2 h-4 w-4" />
          <span>{t("Retro")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("cyberpunk")}>
          <Icons.cyberpunk className="mr-2 h-4 w-4" />
          <span>{t("Cyberpunk")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("paper")}>
          <Icons.paper className="mr-2 h-4 w-4" />
          <span>{t("Paper")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("aurora")}>
          <Icons.aurora className="mr-2 h-4 w-4" />
          <span>{t("Aurora")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("synthwave")}>
          <Icons.synthwave className="mr-2 h-4 w-4" />
          <span>{t("Synthwave")}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Icons.laptop className="mr-2 h-4 w-4" />
          <span>{t("System")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
