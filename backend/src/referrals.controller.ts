import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ReferralsService } from './referrals.service.js';

@Controller()
export class ReferralsController {
  constructor(private readonly referrals: ReferralsService) {}

  @Post('referrals')
  createReferral() {
    return this.referrals.createReferral();
  }

  @Get('referrals')
  listReferrals() {
    return this.referrals.listReferrals();
  }

  @Get('referrals/:id')
  getReferral(@Param('id') id: string) {
    return this.referrals.getReferral(id);
  }

  @Post('referrals/:id/deliver')
  deliver(
    @Param('id') id: string,
    @Body() body: { simulateLostResponse?: boolean },
  ) {
    return this.referrals.deliver(id, body.simulateLostResponse === true);
  }

  @Get('partners/demo/receipts')
  getReceipts() {
    return this.referrals.getPartnerReceipts();
  }
}
