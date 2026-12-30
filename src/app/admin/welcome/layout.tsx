/** This screen keeps Occupi's own form styles inside the new shell. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="oc-theme oc-app min-h-full p-4 sm:p-6">{children}</div>;
}
