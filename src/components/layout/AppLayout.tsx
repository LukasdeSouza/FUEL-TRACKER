import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { MobileNav } from './MobileNav';

export const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 pb-24 sm:pb-10">
        <Outlet />
      </main>
      <MobileNav />
    </div>
  );
};
