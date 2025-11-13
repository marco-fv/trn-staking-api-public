import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'validator-payouts', timestamps: true })
export class ValidatorPayout {
  @Prop({ required: true })
  eraIndex: number;

  @Prop({ required: true })
  validator: string;

  @Prop({ required: true })
  payout: string;

  @Prop()
  percentage?: number;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;
}

export type ValidatorPayoutDocument = ValidatorPayout & Document;

export const ValidatorPayoutSchema = SchemaFactory.createForClass(ValidatorPayout);

ValidatorPayoutSchema.index({
  eraIndex: 1,
  validator: 1,
  startBlock: 1,
  endBlock: 1,
});
