import React, { useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import Sidebar from './Sidebar';
import logo from '../assets/logo.png';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { resolvedTheme } = useTheme();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className='h-full flex flex-col bg-gray-50 dark:bg-dark-900'>
      {/* Title bar (draggable area for macOS) */}
      <div className='h-9 flex items-center px-20 bg-white dark:bg-dark-800 border-b border-gray-200 dark:border-dark-700 titlebar-drag'>
        <div className='flex items-center gap-2 titlebar-no-drag'>
          <img src={logo} alt='DocuChat' className='w-5 h-5' />
          <span className='text-xs font-medium text-dark-600 dark:text-dark-300'>
            DocuChat
          </span>
        </div>
      </div>

      {/* Main content */}
      <div className='flex-1 flex overflow-hidden'>
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
        <main className='flex-1 overflow-hidden'>{children}</main>
      </div>
    </div>
  );
}
