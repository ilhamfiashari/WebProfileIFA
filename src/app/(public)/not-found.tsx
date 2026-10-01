import NotFoundScreen from "@/components/error/NotFoundScreen";

// Deliberately the plain 404 — a hidden menu's page should look like a
// genuinely nonexistent URL, not a branded "feature disabled" screen. Covers
// every public route (both (root) and routes outside it, e.g.
// dashboard-mahasiswa) since none of them define their own not-found.tsx.
export default function NotFound() {
  return <NotFoundScreen />;
}
