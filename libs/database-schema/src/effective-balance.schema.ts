import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'effective-balances', timestamps: true })
export class EffectiveBalance {
  @Prop({ required: true })
  account: string;

  @Prop()
  rate: number;

  @Prop({ required: true })
  type: string;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;

  @Prop({ required: true })
  balance: string;

  @Prop()
  effectiveEras: number;

  @Prop()
  effectiveBlocks: number;

  @Prop()
  effectiveBalance: string;

  @Prop()
  reward: string;

  @Prop()
  percentage: number;
}

export type EffectiveBalanceDocument = EffectiveBalance & Document;

export const EffectiveBalanceSchema = SchemaFactory.createForClass(EffectiveBalance);

EffectiveBalanceSchema.index({
  account: 1,
  startBlock: 1,
  endBlock: 1,
  balance: 1,
  type: 1,
});
