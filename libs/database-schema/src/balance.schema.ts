import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
@Schema({ collection: 'balances', timestamps: true })
export class Balance {
  @Prop({ required: true })
  account: string;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;

  @Prop({ required: true })
  blocks: number;

  @Prop({ required: true })
  balance: string;
}

export type BalanceDocument = Balance & Document;

export const BalanceSchema = SchemaFactory.createForClass(Balance);
