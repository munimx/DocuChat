import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ChatPage from './pages/ChatPage';
import DocumentsPage from './pages/DocumentsPage';
import SettingsPage from './pages/SettingsPage';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path='/' element={<Navigate to='/chat' replace />} />
        <Route path='/chat' element={<ChatPage />} />
        <Route path='/chat/:conversationId' element={<ChatPage />} />
        <Route path='/documents' element={<DocumentsPage />} />
        <Route path='/settings' element={<SettingsPage />} />
      </Routes>
    </Layout>
  );
}

export default App;
