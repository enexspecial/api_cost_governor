import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ContentFilterService {
  private readonly logger = new Logger(ContentFilterService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Filter content for safety
   */
  async filterContent(content: string): Promise<{ isSafe: boolean; reason?: string }> {
    // Basic content filtering implementation
    const blockedKeywords = this.configService.get<string[]>('BLOCKED_KEYWORDS', [
      'hack', 'exploit', 'malware', 'phishing', 'spam'
    ]);

    const lowerContent = content.toLowerCase();
    for (const keyword of blockedKeywords) {
      if (lowerContent.includes(keyword.toLowerCase())) {
        return { isSafe: false, reason: `Contains blocked keyword: ${keyword}` };
      }
    }

    return { isSafe: true };
  }
}
