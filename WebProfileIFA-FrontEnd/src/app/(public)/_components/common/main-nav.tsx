"use client";

import { motion } from "framer-motion";
import { Norican } from "next/font/google";
import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import * as React from "react";

import { siteConfig } from "../../_config/site";
import { cn } from "../../_lib/utils";
import { Icons } from "./icons";
import { MobileNav } from "./mobile-nav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useT } from "@/i18n/client";

const norican = Norican({
  weight: ["400"],
  style: ["normal"],
  subsets: ["latin"],
  display: "swap",
});

interface NavItem {
  title: string;
  href: string;
  disabled?: boolean;
  external?: boolean;
}

interface MainNavProps {
  items?: NavItem[];
  moreItems?: NavItem[];
}

// External items (e.g. Portal Research) leave this site, so they get a plain
// anchor in a new tab instead of a client-side <Link>.
function NavLink({
  item,
  className,
  children,
}: {
  item: NavItem;
  className?: string;
  children: React.ReactNode;
}) {
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={item.disabled ? "#" : item.href} className={className}>
      {children}
    </Link>
  );
}

const navItemVariants = {
  hidden: { opacity: 0, y: -20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.1 * i,
      duration: 0.5,
      ease: "easeOut" as const,
    },
  }),
};

// The desktop bar has room for this many links before it collides with the
// account buttons; anything beyond that folds into the "More" menu.
const MAX_VISIBLE_ITEMS = 4;

export function MainNav({ items, moreItems }: MainNavProps) {
  const t = useT();
  const segment = useSelectedLayoutSegment();
  const [showMobileMenu, setShowMobileMenu] = React.useState<boolean>(false);
  const pathname = usePathname();

  React.useEffect(() => {
    setShowMobileMenu(false);
  }, [pathname]);

  const allItems = [...(items ?? []), ...(moreItems ?? [])];
  const barItems = allItems.slice(0, MAX_VISIBLE_ITEMS);
  const overflowItems = allItems.slice(MAX_VISIBLE_ITEMS);
  const isMoreActive = overflowItems.some((item) => !item.external && item.href.startsWith(`/${segment}`));

  return (
    <div className="flex gap-6 lg:gap-10">
      <motion.div
        className="hidden lg:block"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Link href="/" className="flex items-center space-x-2">
          <span className={cn(norican.className, "whitespace-nowrap text-2xl")}>
            {siteConfig.authorName}
          </span>
        </Link>
      </motion.div>
      {barItems.length ? (
        <nav className="hidden gap-6 lg:flex items-center">
          {barItems.map((item, index) => (
            <motion.div
              key={index}
              custom={index}
              initial="hidden"
              animate="visible"
              variants={navItemVariants}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <NavLink
                item={item}
                className={cn(
                  "flex items-center whitespace-nowrap text-lg font-medium transition-colors hover:text-foreground/80 sm:text-sm",
                  !item.external && item.href.startsWith(`/${segment}`) ? "text-foreground" : "text-foreground/60",
                  item.disabled && "cursor-not-allowed opacity-80",
                )}
              >
                {t(item.title)}
              </NavLink>
            </motion.div>
          ))}
          {overflowItems.length ? (
            <motion.div
              custom={barItems.length}
              initial="hidden"
              animate="visible"
              variants={navItemVariants}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "flex items-center gap-1 text-lg font-medium transition-colors hover:text-foreground/80 sm:text-sm",
                      isMoreActive ? "text-foreground" : "text-foreground/60",
                    )}
                  >
                    {t("More")}
                    <Icons.chevronDown className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {overflowItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <NavLink item={item}>{t(item.title)}</NavLink>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </motion.div>
          ) : null}
        </nav>
      ) : null}
      <motion.button
        type="button"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-foreground/80 transition-colors hover:bg-accent hover:text-foreground lg:hidden"
        onClick={() => setShowMobileMenu(!showMobileMenu)}
        aria-label={t(showMobileMenu ? "Close menu" : "Open menu")}
        aria-expanded={showMobileMenu}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {showMobileMenu ? (
          <Icons.close className="h-5 w-5" />
        ) : (
          <Icons.menu className="h-5 w-5" />
        )}
      </motion.button>
      {showMobileMenu && allItems.length > 0 && (
        <MobileNav items={allItems} onClose={() => setShowMobileMenu(false)} />
      )}
    </div>
  );
}
