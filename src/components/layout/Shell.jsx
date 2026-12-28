import { BottomNav, Sidebar } from './Navigation.jsx';

export default function Shell({ children }) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <main className="md:pl-60">
        <div className="mx-auto w-full max-w-2xl px-4 md:px-8 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:pl-8 md:pr-8">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
