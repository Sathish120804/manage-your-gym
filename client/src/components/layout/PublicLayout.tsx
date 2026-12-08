import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ChevronDown, Dumbbell, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { OFFICIAL_CONTACT } from '@/components/public/ContactSection';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/format';

const PUBLIC_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/#customization', label: 'Customization' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout() {
  const { user, gym, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Logo + Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center shadow-sm">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="text-base font-bold tracking-tight text-navy-900 block">
                Manage Your Gym
              </span>
              <span className="text-[10px] font-medium text-slate-500 hidden sm:block">
                Gym Management SaaS
              </span>
            </div>
          </Link>

          {/* Center: Links */}
          <nav className="hidden md:flex items-center gap-1">
            {PUBLIC_LINKS.map((link) =>
              link.to.startsWith('/#') ? (
                <a
                  key={link.to}
                  href={link.to}
                  className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                >
                  {link.label}
                </a>
              ) : (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'px-3.5 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'text-brand-600 bg-brand-50/70'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    )
                  }
                >
                  {link.label}
                </NavLink>
              )
            )}
          </nav>

          {/* Right: Auth / Dashboard Controls */}
          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2">
                <Link to="/dashboard">
                  <Button size="sm">
                    <LayoutDashboard className="h-3.5 w-3.5" /> Go to Dashboard
                  </Button>
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <span className="h-5 w-5 rounded-full bg-navy-900 text-white text-[10px] font-bold flex items-center justify-center">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="max-w-[110px] truncate">{user.name}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-50">
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">{gym?.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      </div>
                      <Link
                        to="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Admin Dashboard
                      </Link>
                      <Link
                        to="/dashboard/subscription"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Subscription & Billing
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-1.5"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/signup?trial=14">
                  <Button size="sm">Start Free Trial</Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {PUBLIC_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block px-3 py-2 rounded-lg text-sm font-medium',
                    isActive ? 'bg-brand-50 text-brand-600' : 'text-slate-700 hover:bg-slate-50'
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">Go to Dashboard</Button>
                  </Link>
                  <Button variant="outline" className="w-full" onClick={handleLogout}>
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full">
                      Sign In
                    </Button>
                  </Link>
                  <Link to="/signup?trial=14" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">Start Free Trial</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-navy-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold">
                M
              </div>
              <span className="text-base font-bold text-white">Manage Your Gym</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Everything your gym needs to run smarter.
            </p>
            <p className="text-[11px] text-slate-500">
              Built for independent gyms, fitness studios, personal training centers, and multi-branch clubs.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Navigation
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/" className="hover:text-white">Home</Link></li>
              <li><Link to="/features" className="hover:text-white">Features</Link></li>
              <li><Link to="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link to="/about" className="hover:text-white">About</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
              <li><Link to="/login" className="hover:text-white">Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Platform Modules
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/features#members" className="hover:text-white">Member Management</Link></li>
              <li><Link to="/features#attendance" className="hover:text-white">Attendance</Link></li>
              <li><Link to="/features#payments" className="hover:text-white">Payments</Link></li>
              <li><Link to="/features#memberships" className="hover:text-white">Memberships</Link></li>
              <li><Link to="/features#reports" className="hover:text-white">Reports</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Support & Legal
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>Contact: <strong className="text-slate-200">{OFFICIAL_CONTACT.person}</strong></li>
              <li>
                Email:{' '}
                <a href={OFFICIAL_CONTACT.emailHref} className="hover:text-white underline">
                  {OFFICIAL_CONTACT.email}
                </a>
              </li>
              <li>
                Phone:{' '}
                <a href={OFFICIAL_CONTACT.phoneHref} className="hover:text-white underline">
                  {OFFICIAL_CONTACT.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_CONTACT.whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:text-emerald-300 underline"
                >
                  Chat on WhatsApp
                </a>
              </li>
              <li className="pt-2"><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms and Conditions</Link></li>
              <li><Link to="/refund-policy" className="hover:text-white">Refund Policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 px-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Manage Your Gym. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
