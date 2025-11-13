import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
@Schema({ collection: 'chilled-events', timestamps: true })
export class ChillEvent {
  @Prop({ required: true })
  account: string;

  @Prop({ required: true })
  blockNumber: number;

  @Prop({ required: true })
  eraIndex: number;
}

export type ChillEventDocument = ChillEvent & Document;

export const ChillEventSchema = SchemaFactory.createForClass(ChillEvent);
