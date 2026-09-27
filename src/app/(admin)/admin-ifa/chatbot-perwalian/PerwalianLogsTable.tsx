import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { TFunction } from "@/i18n/translate";
import type { AdminPerwalianChatLog } from "@/lib/adminApi";

export function PerwalianLogsTable({ logs, t }: { logs: AdminPerwalianChatLog[]; t: TFunction }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader className="border-b border-gray-100 dark:border-gray-800">
          <TableRow>
            {[t("Waktu"), t("Mahasiswa"), t("Pertanyaan"), t("Mode")].map((label) => (
              <TableCell
                key={label}
                isHeader
                className="px-4 py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {label}
              </TableCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
          {logs.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400"
              >
                {t("Belum ada pertanyaan.")}
              </TableCell>
            </TableRow>
          ) : (
            logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="px-4 py-3 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
                  {new Date(log.createdAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                  {log.studentEmail}
                </TableCell>
                <TableCell className="max-w-xs truncate px-4 py-3 text-sm text-gray-800 dark:text-white/90">
                  {log.question}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <Badge size="sm" color={log.mode === "llm" ? "success" : "info"}>
                    {log.mode === "llm" ? t("AI") : t("Kutipan")}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
