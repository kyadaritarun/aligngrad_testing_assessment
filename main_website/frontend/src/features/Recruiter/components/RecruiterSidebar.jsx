import {
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  PlusCircle,
  Users,
  X,
  Zap,
} from 'lucide-react';

// Map legacy icon keys from RecruiterLayout navItems to Student-style outline Lucide icons.
const NAV_ICONS = {
  'table-columns': LayoutDashboard,
  briefcase: Briefcase,
  users: Users,
  plus: PlusCircle,
  bolt: Zap,
  building: Building2,
  'file-invoice': CreditCard,
  'circle-question': LifeBuoy,
};

// Below md the sidebar is a slide-in drawer and always shows labels; `collapsed`
// only changes the desktop rail (256px ↔ 80px), so these classes are md: only.
const whenCollapsed = (collapsed, classes) => (collapsed ? classes : '');

function NavButton({ item, active, collapsed, onClick }) {
  const Icon = NAV_ICONS[item.icon] || LayoutDashboard;
  const hasSubItems = Array.isArray(item.subItems) && item.subItems.length > 0;
  const lockedHint = `${item.label} unlocks after your company is approved`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-disabled={item.locked ? true : undefined}
      aria-label={item.locked ? `${item.label} (locked)` : item.label}
      title={item.locked ? lockedHint : collapsed ? item.label : undefined}
      className={`group relative flex w-full cursor-pointer items-center justify-between rounded-none px-3.5 py-2.5 text-left font-headline text-xs sm:text-sm transition-all duration-150 ${whenCollapsed(collapsed, 'md:justify-center md:px-0')} ${
        active && !hasSubItems
          ? 'bg-[#0F7A55] font-bold text-white shadow-xs'
          : active && hasSubItems
            ? 'border-l-2 border-[#0F7A55] bg-[#E3F1EE] font-bold text-[#0F7A55]'
            : 'font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900'
      } ${item.locked ? 'cursor-not-allowed opacity-40 hover:bg-transparent' : ''}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Icon className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${active ? '' : 'group-hover:scale-110'}`} />
        <span className={`truncate text-left ${whenCollapsed(collapsed, 'md:hidden')}`}>{item.label}</span>
      </div>

      <div className={`ml-auto flex shrink-0 items-center gap-1.5 ${whenCollapsed(collapsed, 'md:hidden')}`}>
        {item.dot && (
          <span
            role="img"
            aria-label={item.dot}
            title={item.dot}
            className={`size-2 shrink-0 rounded-full ${active ? 'bg-amber-300' : 'bg-[#D97706]'}`}
          />
        )}
        {item.locked && <Lock className="h-3.5 w-3.5 opacity-60" />}
        {!item.locked && hasSubItems && (
          <span className="p-0.5 text-slate-500 transition-colors group-hover:text-[#0F7A55]">
            {active ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        )}
      </div>

      {collapsed && item.dot && (
        <span
          role="img"
          aria-label={item.dot}
          title={item.dot}
          className={`hidden size-2 rounded-full md:absolute md:right-2 md:top-2 md:block ${active ? 'bg-amber-300' : 'bg-[#D97706]'}`}
        />
      )}
    </button>
  );
}

/**
 * Recruiter portal sidebar styled to match StudentLayout/SidebarNavItem geometry
 * while preserving the Recruiter green palette and responsive desktop rail.
 */
export default function RecruiterSidebar({
  navItems,
  activeItemId,
  onNavigate,
  company,
  user,
  onLogout,
  open,
  onOpen,
  onClose,
  collapsed,
  onToggleCollapsed,
}) {
  const displayName = company?.name || user?.name || user?.email || 'Recruiter';

  return (
    <>
      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <div className="flex items-center">
          <img src="/a_g_logo.webp" alt="AlignGrad" className="h-9 w-auto object-contain" />
        </div>
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open menu"
          className="cursor-pointer p-2 text-slate-600 transition-colors hover:text-[#023836]"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={onClose} aria-hidden="true" />}

      <aside
        aria-label="Sidebar"
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-slate-200 bg-white px-3 py-6 transition-[transform,width] duration-300 ease-out md:translate-x-0 ${
          collapsed ? 'md:w-20' : 'md:w-64'
        } ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Header: expanded below md always, collapsible on md+ */}
        <div className={`mb-8 flex items-center justify-between px-1 ${whenCollapsed(collapsed, 'md:hidden')}`}>
          <div className="flex min-w-0 flex-col gap-1">
            <img src="/a_g_logo.webp" alt="AlignGrad" className="h-10 w-auto self-start object-contain pl-1" />
            <p className="px-1 font-headline text-[11px] font-medium text-slate-500">Recruiter Dashboard</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#023836] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse sidebar"
            aria-expanded={!collapsed}
            title="Collapse sidebar"
            className="hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 shadow-xs transition-colors hover:bg-slate-100 hover:text-[#023836] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F7A55] md:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {collapsed && (
          <div className="mb-8 hidden w-full flex-col items-center gap-3 md:flex">
            <img src="/a_g_l_Background_Removed.png" alt="AlignGrad" className="h-9 w-auto object-contain" />
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Expand sidebar"
              aria-expanded={false}
              title="Expand sidebar"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 shadow-xs transition-colors hover:bg-slate-100 hover:text-[#023836] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F7A55]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation list */}
        <nav aria-label="Recruiter hub" className="custom-scrollbar flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-1">
          {navItems.map((item) => {
            const active = activeItemId === item.id;
            const hasSubItems = Array.isArray(item.subItems) && item.subItems.length > 0;
            return (
              <div key={item.id} className="flex flex-col">
                <NavButton item={item} active={active} collapsed={collapsed} onClick={() => onNavigate(item.id)} />
                {active && hasSubItems && !item.locked && (
                  <div className={`mt-1 ml-3.5 flex flex-col space-y-1 border-l-2 border-[#0F7A55] py-1 pl-2.5 ${whenCollapsed(collapsed, 'md:hidden')}`}>
                    {item.subItems.map((sub) => {
                      const subActive = item.activeSubId === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => item.onSubItemClick?.(sub.id)}
                          aria-current={subActive ? 'page' : undefined}
                          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-none px-3 py-2 text-left font-headline text-xs transition-all duration-150 ${
                            subActive
                              ? 'bg-[#0F7A55] font-bold text-white shadow-xs'
                              : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-none ${subActive ? 'bg-white' : 'bg-slate-400'}`} />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Flush bottom company profile & logout footer */}
        <div className="mt-auto border-t border-slate-200 px-1 pt-4">
          <div
            title={collapsed ? displayName : undefined}
            className={`flex items-center gap-3 px-2.5 ${whenCollapsed(collapsed, 'md:justify-center md:px-0')}`}
          >
            <div
              className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${
                company?.logoUrl ? 'border border-slate-200 bg-white' : 'bg-[#E3F1EE] text-[#0F7A55]'
              }`}
            >
              {company?.logoUrl ? (
                <img src={company.logoUrl} alt="" className="size-full object-contain p-0.5" />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className={`min-w-0 flex-1 ${whenCollapsed(collapsed, 'md:hidden')}`}>
              <p className="truncate text-sm font-bold text-[#023836]">{displayName}</p>
              <p className="truncate text-xs uppercase tracking-wider text-slate-500">Recruiter</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className={`flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-red-500 transition-colors hover:bg-red-50 ${whenCollapsed(collapsed, 'md:hidden')}`}
            >
              <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          {collapsed && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="mt-3 hidden size-10 w-full cursor-pointer items-center justify-center rounded-xl text-red-500 transition-colors hover:bg-red-50 md:flex"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
