import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SafetyService {
  private readonly logger = new Logger(SafetyService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Check if kill switch is active
   */
  isKillSwitchActive(): boolean {
    return this.configService.get<boolean>('ENABLE_KILL_SWITCH', false);
  }

  /**
   * Check if shadow mode is active
   */
  isShadowModeActive(): boolean {
    return this.configService.get<boolean>('ENABLE_SHADOW_MODE', false);
  }

  /**
   * Get safety configuration
   */
  getSafetyConfig(): any {
    return {
      killSwitch: this.isKillSwitchActive(),
      shadowMode: this.isShadowModeActive(),
      dailyBudgetLimit: this.configService.get<number>('DEFAULT_BUDGET_DAILY', 1000),
      monthlyBudgetLimit: this.configService.get<number>('DEFAULT_BUDGET_MONTHLY', 30000),
    };
  }
}
