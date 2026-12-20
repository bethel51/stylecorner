import React from 'react';
import { AppHeader } from './AppHeader';
import { BottomNavigation } from './BottomNavigation';
import { DesktopFooter } from './DesktopFooter';
import { PwaInstallPrompt } from './PwaInstallPrompt';
import { useAuth } from '../../context/AuthContext';

export const PageContainer = ({
  title,
  showBack,
  onOpenAiMatcher,
  onOpenCart,
  children,
  desktopExpanded = true,
  hideHeader = false,
  hideNav = false,
  hideFooter = false,
  noPadding = false,
}) => {
  const { isAuthenticated } = useAuth();
  const showBottomNav = !hideNav && isAuthenticated;

  return (
    <div className={`app-viewport desktop-expanded${!showBottomNav ? ' no-bottom-nav' : ''}`}>
      {!hideHeader && (
        <AppHeader
          title={title}
          showBack={showBack}
          onOpenAiMatcher={onOpenAiMatcher}
          onOpenCart={onOpenCart}
        />
      )}
      <main
        className="page-scroll-container"
        style={{
          ...(hideHeader ? { paddingTop: 'env(safe-area-inset-top, 0px)' } : {}),
          ...(!showBottomNav ? { paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' } : {}),
        }}
      >
        <div
          className="page-content page-enter"
          style={{
            ...(noPadding ? { padding: 0 } : {}),
            ...(!showBottomNav && !noPadding ? { paddingBottom: '1.5rem' } : {}),
          }}
        >
          {children}
        </div>
      </main>
      {!hideFooter && <DesktopFooter />}
      {showBottomNav && <BottomNavigation />}
      <PwaInstallPrompt />
    </div>
  );
};

