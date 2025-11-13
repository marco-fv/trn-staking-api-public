import { Controller, Get, Param, Query, Render } from '@nestjs/common';
import { BreakdownService } from './breakdown.service';

@Controller('breakdown')
export class BreakdownController {
  constructor(private breakdownService: BreakdownService) {}

  @Get()
  @Render('index')
  async getReport(@Query() query: any) {
    const { address } = query;

    const account = address?.toString();
    if (account === undefined || account === null || account?.trim() === '') {
      return { errorMessage: 'Please provide an valide address' };
    }
    try {
      return await this.breakdownService.generateReport(address);
    } catch (e) {
      console.log('Error while generating report', e);
      return { errorMessage: 'Cannot find the address. Error while generating report' };
    }
  }
}
