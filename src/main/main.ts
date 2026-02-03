import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  nativeTheme,
} from 'electron';
import { autoUpdater, UpdateInfo } from 'electron-updater';
import Store from 'electron-store';
import path from 'path';
import { IPC_CHANNELS } from '../shared/constants';
import { WindowState, AppSettings } from '../shared/types';
import { registerDocumentHandlers } from './handlers/documentHandlers';
import { registerChatHandlers } from './handlers/chatHandlers';
import { registerSettingsHandlers } from './handlers/settingsHandlers';
import { registerVectorDBHandlers } from './handlers/vectordbHandlers';
import { initDatabase } from './database/sqlite';
import { initVectorStore } from './services/vectorStore';
import { logger } from './services/logger';

// Initialize logger as early as possible
app.whenReady().then(() => {
  logger.init();
  logger.info('Application starting...');
});

// Secure store for sensitive data (API keys)
const secureStore = new Store({
  name: 'secure-config',
  encryptionKey: 'docuchat-secure-key-v1',
});

// Regular store for app settings
const store = new Store<{ windowState: WindowState; settings: AppSettings }>({
  name: 'config',
  defaults: {
    windowState: {
      width: 1200,
      height: 800,
      isMaximized: false,
    },
    settings: {
      theme: 'system',
      llm: {
        provider: 'openai',
        model: 'gpt-4-turbo-preview',
        temperature: 0.4,
        maxTokens: 4096,
      },
      vectorDB: {
        provider: 'chromadb',
        chromadb: {
          persistDirectory: path.join(app.getPath('userData'), 'chromadb'),
        },
      },
      embedding: {
        provider: 'openai',
        model: 'text-embedding-3-small',
        dimensions: 1536,
      },
      chunking: {
        chunkSize: 1000,
        chunkOverlap: 200,
      },
      retrieval: {
        topK: 5,
        scoreThreshold: 0.3, // Lowered from 0.7 - L2 distance normalized with 1/(1+d) gives lower scores
      },
    },
  },
});

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  const windowState = store.get('windowState');

  mainWindow = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    minWidth: 800,
    minHeight: 600,
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 15, y: 15 },
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: false,
    },
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f172a' : '#ffffff',
  });

  if (windowState.isMaximized) {
    mainWindow.maximize();
  }

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Save window state on close
  mainWindow.on('close', () => {
    if (mainWindow) {
      const bounds = mainWindow.getBounds();
      store.set('windowState', {
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
        isMaximized: mainWindow.isMaximized(),
      });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App lifecycle
app.whenReady().then(async () => {
  // Initialize database
  await initDatabase();

  // Initialize embedding stores
  const { initEmbeddingStores } = await import('./services/embeddingProvider');
  initEmbeddingStores(secureStore, store);

  // Initialize vector store
  const settings = store.get('settings');
  await initVectorStore(settings.vectorDB);

  // Register IPC handlers
  registerDocumentHandlers(ipcMain, secureStore, store);
  registerChatHandlers(ipcMain, secureStore, store);
  registerSettingsHandlers(ipcMain, secureStore, store);
  registerVectorDBHandlers(ipcMain, store);

  // Register app handlers
  registerAppHandlers();

  // Create window
  createWindow();

  // Setup auto-updater
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  logger.info('All windows closed');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', () => {
  logger.info('Application quitting...');
  logger.close();
});

function registerAppHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, () => {
    return app.getVersion();
  });

  ipcMain.handle('app:get-log-path', () => {
    return logger.getLogFilePath();
  });

  ipcMain.handle('app:get-recent-logs', async (_, lines: number = 100) => {
    return logger.getRecentLogs(lines);
  });

  ipcMain.handle(IPC_CHANNELS.APP_CHECK_UPDATE, async () => {
    try {
      const result = await autoUpdater.checkForUpdates();
      if (result?.updateInfo) {
        return {
          version: result.updateInfo.version,
          releaseNotes: result.updateInfo.releaseNotes,
          releaseDate: result.updateInfo.releaseDate,
        };
      }
      return null;
    } catch (error) {
      console.error('Update check failed:', error);
      return null;
    }
  });

  ipcMain.handle(IPC_CHANNELS.APP_INSTALL_UPDATE, async () => {
    autoUpdater.quitAndInstall();
  });

  ipcMain.handle(
    IPC_CHANNELS.APP_OPEN_EXTERNAL,
    async (_event: Electron.IpcMainInvokeEvent, url: string) => {
      await shell.openExternal(url);
    },
  );

  ipcMain.handle(IPC_CHANNELS.APP_SELECT_FILE, async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile'],
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC_CHANNELS.APP_SELECT_DIRECTORY, async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory', 'createDirectory'],
    });
    return result.canceled ? null : result.filePaths[0];
  });
}

function setupAutoUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    mainWindow?.webContents.send('update-available', info);
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    mainWindow?.webContents.send('update-downloaded', info);
  });

  autoUpdater.on('error', (error: Error) => {
    console.error('Auto-updater error:', error);
  });

  // Check for updates every 4 hours
  setInterval(
    () => {
      autoUpdater.checkForUpdates().catch(console.error);
    },
    4 * 60 * 60 * 1000,
  );
}

export { mainWindow, secureStore, store };
