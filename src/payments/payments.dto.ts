import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

const SIMULATED_OUTCOMES = ['captured', 'declined', 'pending'] as const;

export class SimulatePaymentDto {
  @ApiPropertyOptional({ enum: SIMULATED_OUTCOMES, default: 'captured' })
  @IsOptional()
  @IsIn(SIMULATED_OUTCOMES)
  outcome?: (typeof SIMULATED_OUTCOMES)[number];
}
