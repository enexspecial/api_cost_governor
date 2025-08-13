import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SafetyService } from './safety.service';
import { ContentFilterService } from './content-filter.service';
import { BudgetGuardService } from './budget-guard.service';

@Module({
  imports: [ConfigModule],
  providers: [SafetyService, ContentFilterService, BudgetGuardService],
  exports: [SafetyService, ContentFilterService, BudgetGuardService],
})
export class SafetyModule {}
