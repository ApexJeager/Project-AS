/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AppProvider, useAppContext } from './AppContext';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MobileNavBar from './components/MobileNavBar';
import DevView from './components/views/DevView';
import AdminView from './components/views/AdminView';
import TeamView from './components/views/TeamView';
import LeaderboardView from './components/views/LeaderboardView';
import ToastContainer from './components/ToastContainer';
import AiAssistantDrawer from './components/AiAssistantDrawer';
import PinLockScreen from './components/PinLockScreen';
import MobileDrawer from './components/MobileDrawer';

function AppContent() {
  const { currentUser, activeTab, isLocked, isMobileDrawerOpen, setIsMobileDrawerOpen } = useAppContext();

  if (isLocked) {
    return (
      <>
        <PinLockScreen />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-slate-900 font-sans selection:bg-rose-100 selection:text-rose-900 pb-24 md:pb-0">
      <div className="flex">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0 md:ml-4 md:my-4 md:mr-4">
          <Header />
          <main className="flex-1 overflow-y-auto bg-white md:rounded-2xl card-shadow p-4 sm:p-5 md:p-6">
            {activeTab === 'Leaderboard' ? (
              <LeaderboardView />
            ) : (
              <>
                {currentUser.role === 'Dev' && <DevView />}
                {currentUser.role === 'Admin' && <AdminView />}
                {['Pilote', 'Co-Pilote', 'Helper'].includes(currentUser.role) && <TeamView />}
              </>
            )}
          </main>
        </div>
      </div>
      <MobileNavBar />
      {/* Single mobile menu, opened from the header or the bottom bar */}
      <MobileDrawer isOpen={isMobileDrawerOpen} onClose={() => setIsMobileDrawerOpen(false)} />
      <AiAssistantDrawer />
      <ToastContainer />
    </div>
  );
}


export default function App() {
  return (
    <AppProvider>
      <AppContent />
      <Analytics />
      <SpeedInsights />
    </AppProvider>
  );
}
