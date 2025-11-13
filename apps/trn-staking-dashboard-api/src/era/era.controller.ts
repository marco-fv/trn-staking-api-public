import { Controller, Get } from "@nestjs/common";
import { EraService } from "./era.service";

@Controller('eras')
export class EraController {
  constructor(private earService: EraService) {}

  @Get('reward-circle/current')
  async getCurrentRewardCircle() {
    return await this.earService.getCurrentRewardCircle();
  }
}