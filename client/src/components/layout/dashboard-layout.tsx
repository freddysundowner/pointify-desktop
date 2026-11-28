import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { NetworkStatusBar } from "@/components/network-status-bar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Menu, X, Home, ScanBarcode, Package, BarChart3, History, Settings, User, LogOut, Store, ChevronDown, ChevronRight, TrendingUp, Receipt, ShoppingCart, Users, Truck, DollarSign, UserCheck, FileText, Shield, Edit, Clock, MoreHorizontal, Bell, Lock, BedDouble, CalendarDays, Plus, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/features/auth/useAuth";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setCurrency } from "@/store/slices/defaultCurrencySlicce";
import { BrandLogo, BrandMark } from "@/components/brand/logo";
import { useAttendantAuth } from "@/contexts/AttendantAuthContext";
import { useToast } from "@/hooks/use-toast";
import { navItems, menuGroups, getMenuGroups } from "@/lib/navigation";
import { useNavigationRoute, goBack } from "@/lib/navigation-utils";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { usePrimaryShop } from "@/hooks/usePrimaryShop";
import { usePermissions } from "@/hooks/usePermissions";
import { formatDate, formatTime } from "@/utils";

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  isDashboard?: boolean;
}

const SIDEBAR_STATE_KEY = "reggypos-sidebar-groups";

// Pages that live inside a menu group without being one of its links.
const GROUP_EXTRA_PREFIXES: Record<string, string[]> = {
  transactions: ["/sales", "/receipt", "/returns", "/orders", "/pending-orders"],
};

/** True when `path` is one of the group's pages or nested under one of them. */
function groupOwnsRoute(group: { key: string; items: { href: string }[] }, path: string): boolean {
  const prefixes = [...group.items.map((i) => i.href), ...(GROUP_EXTRA_PREFIXES[group.key] || [])];
  return prefixes.some((href) => href && href !== "/" && (path === href || path.startsWith(href + "/")));
}

export default function DashboardLayout({ children, title, isDashboard = false }: DashboardLayoutProps) {
  const [location, setLocation] = useLocation();
  const { admin, logout } = useAuth();
  const { lockScreen } = useAttendantAuth();
  const { toast } = useToast();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>(() => {
    // Remembered open/closed groups (Sales & Orders open by default), plus
    // whichever group owns the current page.
    let initial: Record<string, boolean> = { transactions: true };
    try {
      initial = { ...initial, ...JSON.parse(localStorage.getItem(SIDEBAR_STATE_KEY) || "{}") };
    } catch { /* ignore */ }
    for (const group of getMenuGroups(false)) {
      if (groupOwnsRoute(group, window.location.pathname)) initial[group.key] = true;
    }
    return initial;
  });
  const { isExpired: isSubscriptionExpired } = useSubscriptionStatus();
  const [currentTime, setCurrentTime] = useState(new Date());
  const { shopData } = usePrimaryShop();
  // Keep prices in the selected shop's currency (after reloads and shop switches).
  const dispatchCurrency = useAppDispatch();
  const selectedShopCurrency = useAppSelector((state: any) => state.shop?.selectedShopData?.currency || (shopData as any)?.currency);
  useEffect(() => {
    if (selectedShopCurrency) dispatchCurrency(setCurrency(selectedShopCurrency));
  }, [selectedShopCurrency, dispatchCurrency]);
  const isRestaurantShop = !!shopData?.isRestaurant;
  const isGuestHouseShop = !!shopData?.isGuestHouse;

  // Once shop flags load, auto-expand any conditional group (e.g. Room
  // Bookings) that owns the current route — the first-render pass above
  // runs before shop data exists, so those groups are missed there.
  // Keep the group that owns the current page open (also for nested pages
  // such as a receipt or a sale edit inside Sales & Orders).
  useEffect(() => {
    for (const group of getMenuGroups(false, isRestaurantShop, isGuestHouseShop)) {
      if (groupOwnsRoute(group, location)) {
        setExpandedMenus(prev => (prev[group.key] ? prev : { ...prev, [group.key]: true }));
      }
    }
  }, [location, isRestaurantShop, isGuestHouseShop]);

  // Remember open/closed groups between pages.
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STATE_KEY, JSON.stringify(expandedMenus));
    } catch { /* ignore */ }
  }, [expandedMenus]);

  // Check if current route is an attendant route
  const isAttendantRoute = location.startsWith('/attendant/');

  const toggleMenu = (menuKey: string) => {
    setExpandedMenus(prev => ({
      ...prev,
      [menuKey]: !prev[menuKey]
    }));
  };

  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Using dynamic navigation based on user type
  const dashboardRoute = useNavigationRoute('dashboard');
  const posRoute = useNavigationRoute('pos');
  
  const mainNavItems = [
    { href: dashboardRoute, icon: Home, label: "Dashboard" },
    { href: posRoute, icon: ScanBarcode, label: "Point of Sale" },
  ];

  // Top-level routes where the bottom tab bar should be visible.
  // Form/detail/inner pages are excluded.
  const topLevelRoutes = new Set([
    dashboardRoute, posRoute,
    '/shops', '/attendants',
    '/sales', '/returns', '/orders',
    '/purchases', '/purchase-returns',
    '/customers', '/suppliers',
    '/stock/products', '/stock/categories', '/stock/summary', '/stock/count', '/stock/bad-stock', '/stock/transfer',
    '/expenses', '/cashflow', '/profit-loss', '/debtors',
    '/printer-config', '/sms-settings', '/subscription',
    '/settings', '/edit-profile', '/reports',
  ]);
  const isTopLevelRoute = topLevelRoutes.has(location);

  // Inner pages that have no back button of their own get a slim mobile
  // back header from the layout (rendered below): route → where "back" goes.
  const innerBackHeader: Record<string, { href: string; label: string }> = {
    '/income-reports':    { href: '/reports', label: 'Reports' },
    '/net-profit-report': { href: '/reports', label: 'Reports' },
    '/sales-report':      { href: '/reports', label: 'Reports' },
    '/expense-report':    { href: '/reports', label: 'Reports' },
    '/due-sales':         { href: '/reports', label: 'Reports' },
    '/purchases-report':  { href: '/reports', label: 'Reports' },
    '/analysis-report':   { href: '/reports', label: 'Reports' },
    '/profit-analysis':   { href: '/reports', label: 'Reports' },
    '/discount-reports':  { href: '/reports', label: 'Reports' },
    '/stock-report':      { href: '/reports', label: 'Reports' },
    '/product-sales':     { href: '/reports', label: 'Reports' },
    '/sales-returns':     { href: '/reports', label: 'Reports' },
    '/purchases-summary': { href: '/reports', label: 'Reports' },
    '/bookings/report':   { href: '/bookings', label: 'Bookings' },
  };
  const innerBack = innerBackHeader[location]
    || (location.startsWith('/reports/') ? { href: '/reports', label: 'Reports' } : undefined);

  const { hasAttendantPermission, isAdmin } = usePermissions();
  const isAdminUser = isAdmin || localStorage.getItem('userType') === 'admin';
  const canCreateBookings = isAdminUser || hasAttendantPermission('bookings', 'create_bookings');
  const canViewBookingsReport = isAdminUser || hasAttendantPermission('bookings', 'view_reports');

  // F2 opens the till from anywhere in the back office.
  useEffect(() => {
    if (isAttendantRoute || isSubscriptionExpired) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); setLocation(posRoute); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAttendantRoute, isSubscriptionExpired, posRoute]);

  const handleLogout = () => {
    logout();
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar - Hidden for attendant routes */}
      {!isAttendantRoute && (
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:z-40 bg-ink-950 text-white">
          <div className="px-5 pt-6 pb-4">
            <Link href="/dashboard">
              <div className="cursor-pointer">
                <BrandLogo tone="light" tagline={(shopData as any)?.name || "Business suite"} markClassName="h-10 w-10" />
              </div>
            </Link>
            {!isSubscriptionExpired && (
              <Link href={posRoute}>
                <div className="mt-6 flex cursor-pointer items-center justify-between rounded-xl bg-gradient-to-r from-purple-500 to-purple-700 px-4 py-3 shadow-lg shadow-purple-900/40 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center gap-3">
                    <ScanBarcode className="h-5 w-5" />
                    <span className="text-sm font-bold">Open POS</span>
                  </div>
                  <kbd className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/80">F2</kbd>
                </div>
              </Link>
            )}
          </div>

          <nav className="flex-1 h-0 overflow-y-auto overflow-x-hidden px-3 pb-4 scrollbar-hide">
            {isSubscriptionExpired ? (
              <div className="space-y-3 px-2">
                <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4">
                  <div className="mb-1 text-sm font-semibold text-red-300">Subscription expired</div>
                  <p className="text-xs leading-relaxed text-red-200/80">Renew to keep using ReggyPOS.</p>
                </div>
                <Link href="/subscription">
                  <div className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${location === '/subscription' ? "bg-white/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"}`}>
                    <Settings className="h-[18px] w-[18px]" />
                    Manage subscription
                  </div>
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-0.5">
                  {mainNavItems.filter((item) => item.href !== posRoute).map((item) => {
                    const isActive = location === item.href;
                    return (
                      <Link key={item.href} href={item.href}>
                        <div className={`relative flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-white/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"}`}>
                          {isActive && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-purple-400" />}
                          <item.icon className="h-[18px] w-[18px]" />
                          {item.label}
                        </div>
                      </Link>
                    );
                  })}
                </div>
                <div className="mt-5 mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-500">Manage</div>
                <div className="space-y-0.5">
                  {getMenuGroups(isAttendantRoute, isRestaurantShop, isGuestHouseShop).map((group) => {
                    const isGroupActive = group.items.some((item) => location === item.href);
                    const open = !!expandedMenus[group.key];
                    return (
                      <div key={group.key}>
                        <button
                          onClick={() => toggleMenu(group.key)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isGroupActive ? "text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"}`}
                        >
                          <group.icon className={`h-[18px] w-[18px] ${isGroupActive ? "text-purple-300" : ""}`} />
                          <span className="flex-1 text-left">{group.label}</span>
                          <ChevronDown className={`h-4 w-4 text-ink-500 transition-transform ${open ? "" : "-rotate-90"}`} />
                        </button>
                        {open && (
                          <div className="mb-1 ml-[21px] space-y-0.5 border-l border-white/10 pl-3">
                            {group.items.map((item) => {
                              const isActive = location === item.href;
                              return (
                                <Link key={item.href} href={item.href}>
                                  <div className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] transition-colors ${isActive ? "bg-purple-500/20 font-semibold text-white" : "text-ink-400 hover:bg-white/5 hover:text-white"}`}>
                                    {item.label}
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </nav>

          <div className="border-t border-white/10 p-3">
            <div className="flex items-center gap-3 rounded-xl px-2 py-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-purple-700 text-sm font-bold">
                {(admin?.username || admin?.email || "A")[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{admin?.username || "Admin"}</div>
                <div className="truncate text-xs text-ink-400">{admin?.email}</div>
              </div>
              <button onClick={handleLogout} className="rounded-lg p-2 text-ink-400 hover:bg-white/10 hover:text-white" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Mobile Menu Overlay - Hidden for attendant routes */}
      {!isAttendantRoute && isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black bg-opacity-50" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      {/* Mobile Menu - Hidden for attendant routes */}
      {!isAttendantRoute && (
        <div className={`lg:hidden fixed top-0 left-0 h-screen w-80 max-w-[90vw] sm:max-w-[85vw] bg-ink-950 z-50 transform transition-transform duration-300 shadow-2xl border-r border-purple-700/50 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}>
        <div className="flex flex-col h-full min-h-0">
          {/* Header - Fixed */}
          <div className="flex-shrink-0 p-4 border-b border-white/10">
            <div className="flex items-center justify-between">
              <Link href="/dashboard">
                <div className="flex items-center cursor-pointer group">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-400 to-purple-600 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shadow-lg">
                    <Store className="h-5 w-5 text-white" />
                  </div>
                  <div className="ml-3">
                    <h1 className="text-lg font-bold text-white tracking-tight">ReggyPOS</h1>
                    <p className="text-xs text-purple-300 font-medium">Business Suite</p>
                  </div>
                </div>
              </Link>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-white hover:bg-white/10 p-2"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Scrollable Navigation */}
          <div className="flex-1 min-h-0 overflow-y-scroll overflow-x-hidden p-4 scrollbar-thin smooth-scroll mobile-scroll">
            <nav className="space-y-1">
              {isSubscriptionExpired ? (
                // Show subscription expired message and link to subscription page
                <div className="space-y-3">
                  <div className="bg-red-500/20 border border-red-400/30 rounded-lg p-3">
                    <div className="flex items-center mb-2">
                      <div className="p-1.5 rounded-md mr-2 bg-red-500/20 text-red-300">
                        <Settings className="w-4 h-4" />
                      </div>
                      <span className="text-red-300 font-medium text-sm">Subscription Expired</span>
                    </div>
                    <p className="text-red-200/80 text-xs leading-relaxed">
                      Your subscription has expired. Please renew to continue using ReggyPOS features.
                    </p>
                  </div>
                  
                  <Link href="/subscription">
                    <div className={`group flex items-center px-3 py-2.5 rounded-lg transition-all duration-200 cursor-pointer ${
                      location === '/subscription'
                        ? "bg-gradient-to-r from-purple-500/20 to-purple-400/20 border border-purple-400/30 shadow-lg" 
                        : "hover:bg-purple-700/50 hover:translate-x-1"
                    }`} onClick={() => setIsMobileMenuOpen(false)}>
                      <div className={`p-1.5 rounded-md mr-3 transition-colors ${
                        location === '/subscription' ? "bg-purple-500/20 text-purple-300" : "text-purple-400 group-hover:bg-purple-600/50 group-hover:text-purple-200"
                      }`}>
                        <Settings className="w-4 h-4" />
                      </div>
                      <span className={`text-sm font-medium transition-colors ${
                        location === '/subscription' ? "text-white" : "text-purple-100 group-hover:text-white"
                      }`}>
                        Manage Subscription
                      </span>
                    </div>
                  </Link>
                </div>
              ) : (
                // Show normal navigation when subscription is active
                <>
                  {mainNavItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.href} href={item.href}>
                    <div className={`group flex items-center px-3 py-2.5 rounded-lg transition-all duration-200 cursor-pointer ${
                      isActive 
                        ? "bg-gradient-to-r from-purple-500/20 to-purple-400/20 border border-purple-400/30 shadow-lg" 
                        : "hover:bg-purple-700/50 hover:translate-x-1"
                    }`} onClick={() => setIsMobileMenuOpen(false)}>
                      <div className={`p-1.5 rounded-md mr-3 transition-colors ${
                        isActive ? "bg-purple-500/20 text-purple-300" : "text-purple-400 group-hover:bg-purple-600/50 group-hover:text-purple-200"
                      }`}>
                        <item.icon className="h-4 w-4" />
                      </div>
                      <span className={`text-sm font-medium ${
                        isActive ? "text-white" : "text-purple-300 group-hover:text-white"
                      }`}>
                        {item.label}
                      </span>
                    </div>
                  </Link>
                );
              })}

                  <div className="pt-3 space-y-1">
                    {getMenuGroups(isAttendantRoute, isRestaurantShop, isGuestHouseShop).map((group) => {
                      const isExpanded = expandedMenus[group.key];
                      return (
                        <div key={group.key}>
                          <div
                            className={`group flex items-center px-3 py-2.5 rounded-lg transition-all duration-200 cursor-pointer hover:bg-purple-700/50 hover:translate-x-1`}
                            onClick={() => toggleMenu(group.key)}
                          >
                            <div className="p-1.5 rounded-md mr-3 transition-colors text-purple-400 group-hover:bg-purple-600/50 group-hover:text-purple-200">
                              <group.icon className="h-4 w-4" />
                            </div>
                            <span className="text-sm font-medium text-purple-300 group-hover:text-white flex-1">
                              {group.label}
                            </span>
                            <div className="p-1 rounded-md transition-colors group-hover:bg-purple-600/50">
                              {isExpanded ? (
                                <ChevronDown className="w-3 h-3 text-purple-300" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-purple-300" />
                              )}
                            </div>
                          </div>
                          
                          {isExpanded && (
                            <div className="ml-3 pl-4 border-l-2 border-purple-600/50 space-y-1 mt-1">
                              {group.items.map((item) => {
                                const isActive = location === item.href;
                                return (
                                  <Link key={item.href} href={item.href}>
                                    <div className={`flex items-center px-3 py-2 rounded-md transition-all duration-200 cursor-pointer ${
                                      isActive 
                                        ? 'bg-purple-500/20 text-purple-200 shadow-md border border-purple-400/30' 
                                        : 'text-purple-400 hover:bg-purple-700/50 hover:text-purple-200 hover:translate-x-1'
                                    }`} onClick={() => setIsMobileMenuOpen(false)}>
                                      <div className="w-1.5 h-1.5 rounded-full bg-current mr-2 opacity-60"></div>
                                      <span className="text-xs font-medium">{item.label}</span>
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              
              {/* Bottom Spacing for Scrolling */}
              <div className="pb-8"></div>
            </nav>
          </div>


        </div>
        </div>
      )}

      {/* ── Mobile App Header (dashboard only) ─────────────────────────── */}
      {!isAttendantRoute && location === dashboardRoute && (
        <div className="lg:hidden fixed top-0 left-0 right-0 z-20 bg-white border-b border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-4 h-14">
            {/* Brand */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-xl flex items-center justify-center shadow-sm">
                <Store className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900 tracking-tight">ReggyPOS</span>
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full hover:bg-gray-100 transition-colors">
                    <div className="text-right hidden xs:block">
                      <p className="text-xs font-semibold text-gray-800 leading-none">{admin?.username || 'Admin'}</p>
                    </div>
                    <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-full flex items-center justify-center shadow-sm">
                      <span className="text-white text-xs font-bold">
                        {(admin?.username || admin?.email || 'A')[0].toUpperCase()}
                      </span>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <div className="px-3 py-2 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900">{admin?.username || 'Admin'}</p>
                    <p className="text-xs text-gray-500 truncate">{admin?.email}</p>
                  </div>
                  <DropdownMenuItem onClick={() => setLocation('/edit-profile')}>
                    <Edit className="w-4 h-4 mr-2" /> Edit Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLocation('/settings')}>
                    <Settings className="w-4 h-4 mr-2" /> Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Content + Desktop Header (column layout) ───────────────────── */}
      <div className={`w-full ${!isAttendantRoute ? 'lg:pl-64' : ''}`}>

        {/* Desktop Header — only shown on dashboard, so non-dashboard pages don't get two headers */}
        {!isAttendantRoute && (isDashboard || location === "/" || location === dashboardRoute) && (
          <div className="hidden lg:block sticky top-[var(--titlebar-h)] z-20 bg-white shadow-sm border-b">
            <div className="flex items-center justify-between px-4 h-16">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <Store className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Welcome {admin?.username}</h1>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>{formatDate(currentTime)}</span>
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span className="font-medium">{formatTime(currentTime)}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-br from-purple-400 to-purple-600 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{admin?.email?.split('@')[0] || 'Admin User'}</p>
                    <p className="text-xs text-gray-500">{admin?.email || 'admin@example.com'}</p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900 hover:bg-gray-100">
                      <User className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => setLocation('/edit-profile')}>
                      <Edit className="w-4 h-4 mr-2" /> Edit Profile
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setLocation('/settings')}>
                      <Settings className="w-4 h-4 mr-2" /> Settings
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout}>
                      <LogOut className="w-4 h-4 mr-2" /> Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        )}

        {/* Attendant route mobile header */}
        {isAttendantRoute && (
          <div className="lg:hidden fixed top-0 left-0 right-0 z-20 bg-white border-b border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-4 h-14">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-xl flex items-center justify-center">
                  <Store className="h-4 w-4 text-white" />
                </div>
                <span className="text-lg font-bold text-gray-900">ReggyPOS</span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-700 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">
                      {(admin?.username || 'A')[0].toUpperCase()}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {isRestaurantShop && (
                    <>
                      <DropdownMenuItem onClick={lockScreen}>
                        <Lock className="w-4 h-4 mr-2" /> Lock Screen
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        )}

        {/* Network / offline status banner */}
        <NetworkStatusBar />

        {/* Mobile back header for inner pages that have no back button of their own */}
        {innerBack && (
          <div className="lg:hidden sticky top-[var(--titlebar-h)] z-20 bg-white border-b border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 px-2 h-12">
              <button
                onClick={() => goBack(setLocation, innerBack.href)}
                className="h-9 w-9 flex items-center justify-center rounded-lg text-gray-600 active:bg-gray-100"
                aria-label={`Back to ${innerBack.label}`}
                data-testid="button-back-inner"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <span className="text-sm font-semibold text-gray-900">{innerBack.label}</span>
            </div>
          </div>
        )}

        {/* Page content — pt-14 on mobile only on dashboard (offsets the fixed global header) */}
        <div className={`${location === dashboardRoute ? 'pt-14' : 'pt-0'} lg:pt-0 ${isTopLevelRoute ? 'pb-24' : 'pb-6'} lg:pb-6 px-3 lg:px-6 w-full max-w-none`}>
          {children}
        </div>

      </div>

      {/* ── Mobile Bottom Tab Bar (top-level pages only) ─────────────────── */}
      {!isAttendantRoute && isTopLevelRoute && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 shadow-[0_-2px_12px_rgba(0,0,0,0.08)]"
             style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="flex items-stretch">
            {[
              { href: dashboardRoute, icon: Home,   label: "Home" },
              { href: "/shops",       icon: Store,  label: "Shops" },
              { href: "/attendants",  icon: Users,  label: "Staff" },
            ].map(({ href, icon: Icon, label }) => {
              const active = location === href || location.startsWith(href + '/');
              return (
                <Link key={href} href={href}>
                  <div className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-w-0 flex-1 w-[calc(100vw/4)] cursor-pointer transition-colors ${
                    active ? 'text-purple-600' : 'text-gray-400 active:text-gray-600'
                  }`}>
                    <div className={`p-1 rounded-xl transition-all ${active ? 'bg-purple-50' : ''}`}>
                      <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5px]' : 'stroke-[1.8px]'}`} />
                    </div>
                    <span className={`text-[10px] leading-none font-medium ${active ? 'text-purple-600' : 'text-gray-400'}`}>
                      {label}
                    </span>
                  </div>
                </Link>
              );
            })}

            {/* More tab → opens full slide-out menu */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 flex-1 w-[calc(100vw/4)] transition-colors ${
                isMobileMenuOpen ? 'text-purple-600' : 'text-gray-400 active:text-gray-600'
              }`}
            >
              <div className={`p-1 rounded-xl transition-all ${isMobileMenuOpen ? 'bg-purple-50' : ''}`}>
                <MoreHorizontal className={`h-5 w-5 ${isMobileMenuOpen ? 'stroke-[2.5px]' : 'stroke-[1.8px]'}`} />
              </div>
              <span className={`text-[10px] leading-none font-medium ${isMobileMenuOpen ? 'text-purple-600' : 'text-gray-400'}`}>
                More
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}