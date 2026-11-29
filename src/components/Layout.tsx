import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

const CURRENT_YEAR = new Date().getFullYear();

export function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="print:hidden border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        © {CURRENT_YEAR} DocQueue — Smart Clinic Queue &amp; Digital Care
      </footer>
    </div>
  );
}
