import * as winston from 'winston';

export class Logger {
  private logger: winston.Logger;

  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message }) => {
          return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
        })
      ),
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        }),
        new winston.transports.File({ 
          filename: './logs/trading.log',
          format: winston.format.json()
        })
      ]
    });
  }

  public info(message: string): void {
    // Use English messages to avoid encoding issues
    this.logger.info(this.sanitizeMessage(message));
  }

  public warn(message: string): void {
    this.logger.warn(this.sanitizeMessage(message));
  }

  public error(message: string): void {
    this.logger.error(this.sanitizeMessage(message));
  }

  public success(message: string): void {
    this.logger.info(`✅ ${this.sanitizeMessage(message)}`);
  }

  private sanitizeMessage(message: string): string {
    // Convert common Chinese messages to English
    const translations: Record<string, string> = {
      'Starting': 'Starting',
      'Stopping': 'Stopping',
      'Connect': 'Connecting',
      'Disconnect': 'Disconnected',
      'Success': 'Success',
      'Failed': 'Failed',
      'Error': 'Error',
      'Warning': 'Warning',
      'Simulation Mode': 'Simulation Mode',
      'Live Trading': 'Live Trading',
      'Initializing': 'Initializing',
      'Configuration validation failed': 'Configuration validation failed',
      'System starting up': 'System starting up',
      'Simulated Trading': 'Simulated Trading',
      'Real Market Data': 'Real Market Data',
      'Simulated Market Data': 'Simulated Market Data'
    };

    let result = message;
    for (const [chinese, english] of Object.entries(translations)) {
      result = result.replace(new RegExp(chinese, 'g'), english);
    }

    return result;
  }
}

export const logger = new Logger();