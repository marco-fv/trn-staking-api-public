import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'transactions', timestamps: true })
export class Transaction {
  @Prop({ required: true })
  account: string;

  @Prop({ required: true })
  blockNumber: number;

  @Prop({ required: true })
  amount: string;

  @Prop({ required: true })
  type: string;
}

export type TransactionDocument = Transaction & Document;

export const TransactionSchema = SchemaFactory.createForClass(Transaction);
