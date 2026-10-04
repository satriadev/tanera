export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-surface-muted px-3 py-6 selection:bg-primary/20 sm:px-6 sm:py-10 md:p-12">
      <div className="flex w-full flex-col items-center">{children}</div>
    </div>
  );
}
