"use client";

import { ReactNode, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Column, Flex, Icon, IconButton, Line, Row, SmartLink, Text } from "@once-ui-system/core";

const NAV_ITEMS = [
  { href: "/admin-ifa", label: "Dashboard", icon: "home" as const, exact: true },
  { href: "/admin-ifa/posts", label: "Posts", icon: "book" as const },
  { href: "/admin-ifa/projects", label: "Projects", icon: "grid" as const },
  { href: "/admin-ifa/messages", label: "Messages", icon: "chat" as const },
  { href: "/admin-ifa/settings", label: "Settings", icon: "person" as const },
];

export function AdminShell({ username, children }: { username: string; children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/login-admin-ifa");
    router.refresh();
  };

  return (
    <Row fillWidth style={{ minHeight: "100vh" }}>
      <Column
        width={16}
        s={{ hide: true }}
        fillHeight
        padding="16"
        gap="4"
        border="neutral-alpha-weak"
        background="surface"
        style={{ position: "sticky", top: 0, height: "100vh" }}
      >
        <Column paddingX="8" paddingY="12" gap="2">
          <Text variant="label-strong-m">Admin panel</Text>
          <Text variant="body-default-xs" onBackground="neutral-weak">
            {username}
          </Text>
        </Column>
        <Line marginY="8" />
        <Column gap="2" flex={1}>
          {NAV_ITEMS.map((item) => {
            const selected = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <SmartLink key={item.href} href={item.href} unstyled>
                <Row
                  fillWidth
                  paddingX="12"
                  paddingY="8"
                  radius="m"
                  gap="8"
                  vertical="center"
                  background={selected ? "neutral-alpha-weak" : undefined}
                  style={{ cursor: "pointer" }}
                >
                  <Icon
                    name={item.icon}
                    size="xs"
                    onBackground={selected ? "neutral-strong" : "neutral-weak"}
                  />
                  <Text variant={selected ? "label-strong-s" : "label-default-s"}>
                    {item.label}
                  </Text>
                </Row>
              </SmartLink>
            );
          })}
        </Column>
        <Line marginY="8" />
        <Row fillWidth horizontal="between" vertical="center" paddingX="8">
          <SmartLink href="/" unstyled>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              View site
            </Text>
          </SmartLink>
          <IconButton
            icon="logout"
            tooltip="Sign out"
            variant="tertiary"
            size="s"
            onClick={handleLogout}
            disabled={loggingOut}
          />
        </Row>
      </Column>
      <Column flex={1} fillWidth>
        <Flex
          s={{ show: true }}
          hide
          fillWidth
          paddingX="16"
          paddingY="12"
          horizontal="between"
          vertical="center"
          border="neutral-alpha-weak"
          background="surface"
        >
          <Text variant="label-strong-m">Admin panel</Text>
          <IconButton
            icon="logout"
            tooltip="Sign out"
            variant="tertiary"
            size="s"
            onClick={handleLogout}
            disabled={loggingOut}
          />
        </Flex>
        <Column fillWidth padding="32" gap="24" style={{ maxWidth: 960 }}>
          {children}
        </Column>
      </Column>
    </Row>
  );
}
