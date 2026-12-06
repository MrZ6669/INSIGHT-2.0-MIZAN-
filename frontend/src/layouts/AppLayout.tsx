import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { AICopilotDrawer } from '../components/layout/AICopilotDrawer';

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenCopilot={() => setCopilotOpen((prev) => !prev)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1480px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Compact contextual AI trigger button on small screens or when closed */}
      {!copilotOpen && (
        <button
          onClick={() => setCopilotOpen(true)}
          className="fixed bottom-20 end-4 z-30 md:hidden flex items-center gap-2 rounded-full bg-[#172554] px-4 py-2.5 text-xs font-semibold text-white shadow-elevated hover:bg-[#1E3A8A]"
        >
          <Sparkles className="h-4 w-4 text-[#93C5FD]" />
          <span>Agents IA</span>
        </button>
      )}

      <AICopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  );
};
