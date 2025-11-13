import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
@Schema({ collection: 'quota', timestamps: true })
export class Quota {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  total: string;
}

export type QuotaDocument = Quota & Document;

export const QuotaSchema = SchemaFactory.createForClass(Quota);
