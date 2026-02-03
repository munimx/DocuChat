import { IpcMain, IpcMainInvokeEvent } from 'electron';
import Store from 'electron-store';
import { IPC_CHANNELS } from '../../shared/constants';
import type { AppSettings, LLMProvider, WindowState } from '../../shared/types';

export function registerSettingsHandlers(
  ipcMain: IpcMain,
  secureStore: Store,
  store: Store<{ windowState: WindowState; settings: AppSettings }>,
): void {
  // Get settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, async (): Promise<AppSettings> => {
    try {
      return store.get('settings');
    } catch (error) {
      console.error('Error getting settings:', error);
      throw error;
    }
  });

  // Set settings
  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_SET,
    async (
      _event: IpcMainInvokeEvent,
      settings: Partial<AppSettings>,
    ): Promise<void> => {
      try {
        const currentSettings = store.get('settings');
        store.set('settings', { ...currentSettings, ...settings });
      } catch (error) {
        console.error('Error setting settings:', error);
        throw error;
      }
    },
  );

  // Set API key (stored securely with encryption)
  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_SET_API_KEY,
    async (
      _event: IpcMainInvokeEvent,
      provider: LLMProvider,
      apiKey: string,
    ): Promise<void> => {
      try {
        secureStore.set(`apiKey.${provider}`, apiKey);
      } catch (error) {
        console.error('Error setting API key:', error);
        throw error;
      }
    },
  );

  // Get API key
  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_GET_API_KEY,
    async (
      _event: IpcMainInvokeEvent,
      provider: LLMProvider,
    ): Promise<string | null> => {
      try {
        const key = secureStore.get(`apiKey.${provider}`) as string | undefined;
        return key || null;
      } catch (error) {
        console.error('Error getting API key:', error);
        throw error;
      }
    },
  );
}
