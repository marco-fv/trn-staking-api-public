import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'nominator-payouts', timestamps: true })
export class NominatorPayout {
  @Prop({ required: true })
  eraIndex: number;

  @Prop({ required: true })
  validator: string;

  @Prop({ required: true })
  nominator: string;

  @Prop({ required: true })
  payout: string;

  @Prop()
  percentage?: number;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;
}

export type NominatorPayoutDocument = NominatorPayout & Document;

export const NominatorPayoutSchema = SchemaFactory.createForClass(NominatorPayout);

NominatorPayoutSchema.index({
  eraIndex: 1,
  nominator: 1,
  validator: 1,
  startBlock: 1,
  endBlock: 1,
});
