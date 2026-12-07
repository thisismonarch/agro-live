import AppShell from "@/components/shell/AppShell";

/** Every signed-in page shares the top bar, commodity controls, overlays and timers. */
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
