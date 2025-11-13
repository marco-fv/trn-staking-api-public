import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'ledgers', timestamps: true })
export class Ledger {
  @Prop({ required: true })
  account: string;

  @Prop({ required: true })
  bonded: string;

  @Prop({ required: true })
  unbonded: string;

  @Prop({ required: true })
  total: string;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;

  @Prop()
  percentage?: number;
}

export type LedgerDocument = Ledger & Document;

export const LedgerSchema = SchemaFactory.createForClass(Ledger);

LedgerSchema.index({
  account: 1,
  startBlock: 1,
  endBlock: 1,
});
