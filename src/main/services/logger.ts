import fs from 'fs';
import path from 'path';
import { app } from 'electron';

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: unknown;
}

class Logger {
  private logFilePath: string;
  private logStream: fs.WriteStream | null = null;
  private initialized = false;

  constructor() {
    // Will be set properly when init() is called
    this.logFilePath = '';
  }

  init(): void {
    if (this.initialized) return;

    try {
      const logsDir = path.join(app.getPath('userData'), 'logs');

      // Create logs directory if it doesn't exist
      if (!fs.existsSync(logsDir)) {
        fs.mkdirSync(logsDir, { recursive: true });
      }

      // Create log file with date
      const date = new Date().toISOString().split('T')[0];
      this.logFilePath = path.join(logsDir, `docuchat-${date}.log`);

      // Open write stream in append mode
      this.logStream = fs.createWriteStream(this.logFilePath, { flags: 'a' });

      this.initialized = true;
      this.info('Logger initialized', { logFilePath: this.logFilePath });

      // Override console methods to also write to file
      this.overrideConsole();
    } catch (error) {
      console.error('Failed to initialize logger:', error);
    }
  }

  private overrideConsole(): void {
    const originalConsoleLog = console.log;
    const originalConsoleError = console.error;
    const originalConsoleWarn = console.warn;
    const originalConsoleDebug = console.debug;

    console.log = (...args: unknown[]) => {
      originalConsoleLog.apply(console, args);
      this.info(this.formatArgs(args));
    };

    console.error = (...args: unknown[]) => {
      originalConsoleError.apply(console, args);
      this.error(this.formatArgs(args));
    };

    console.warn = (...args: unknown[]) => {
      originalConsoleWarn.apply(console, args);
      this.warn(this.formatArgs(args));
    };

    console.debug = (...args: unknown[]) => {
      originalConsoleDebug.apply(console, args);
      this.debug(this.formatArgs(args));
    };
  }

  private formatArgs(args: unknown[]): string {
    return args
      .map((arg) => {
        if (typeof arg === 'object') {
          try {
            return JSON.stringify(arg, null, 2);
          } catch {
            return String(arg);
          }
        }
        return String(arg);
      })
      .join(' ');
  }

  private write(entry: LogEntry): void {
    if (!this.logStream) return;

    const logLine = `[${entry.timestamp}] [${entry.level.toUpperCase()}] ${entry.message}${
      entry.data ? ` | Data: ${JSON.stringify(entry.data)}` : ''
    }\n`;

    this.logStream.write(logLine);
  }

  private createEntry(
    level: LogLevel,
    message: string,
    data?: unknown,
  ): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
    };
  }

  info(message: string, data?: unknown): void {
    this.write(this.createEntry('info', message, data));
  }

  warn(message: string, data?: unknown): void {
    this.write(this.createEntry('warn', message, data));
  }

  error(message: string, data?: unknown): void {
    this.write(this.createEntry('error', message, data));
  }

  debug(message: string, data?: unknown): void {
    this.write(this.createEntry('debug', message, data));
  }

  getLogFilePath(): string {
    return this.logFilePath;
  }

  async getRecentLogs(lines: number = 100): Promise<string> {
    try {
      const content = fs.readFileSync(this.logFilePath, 'utf-8');
      const allLines = content.split('\n');
      return allLines.slice(-lines).join('\n');
    } catch {
      return '';
    }
  }

  close(): void {
    if (this.logStream) {
      this.logStream.end();
      this.logStream = null;
    }
  }
}

// Singleton instance
export const logger = new Logger();

export default logger;
