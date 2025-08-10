import { Injectable } from '@nestjs/common';

@Injectable()
export class TokenBlocklistService {
  private blocklist = new Set<string>();

  addToBlocklist(token: string): void {
    this.blocklist.add(token);
  }

  isBlocklisted(token: string): boolean {
    return this.blocklist.has(token);
  }
}
